import json
import statistics
import tempfile
from pathlib import Path

import numpy as np
import pytest
import torch
from fastapi.testclient import TestClient

from backend.app import main, insights
from backend.app.config import CHANNELS, CHECKPOINT, SAMPLES, STEPS
from ml.src.predict import DEFAULT_CLASS_NAMES, load_model, predict_activity


@pytest.fixture
def client():
    with TestClient(main.app) as api:
        yield api


def test_ready(client):
    assert client.get("/api/health").json()["ready"]
    model = client.app.state.predictor.model
    assert not model.training and next(model.parameters()).device.type == "cpu"
    info = client.get("/api/model/info").json()
    assert info["parameters"] == 12742
    assert info["channels"] == CHANNELS and info["steps"] == 128
    assert info["activities"] == client.get("/api/activities").json() == DEFAULT_CLASS_NAMES
    assert client.get("/docs").is_success
    assert len(client.get("/openapi.json").json()["paths"]) == 10


def test_examples_and_parity(client):
    rows = client.get("/api/samples").json()
    assert len(rows) == 18, "Run python -m backend.prepare"
    assert {s["activity"] for s in rows} == set(DEFAULT_CLASS_NAMES)
    model, names = load_model(device=torch.device("cpu"))
    times, wrong = [], []
    for row in rows:
        sample = client.get(f"/api/samples/{row['id']}").json()
        x = np.loadtxt(SAMPLES / f"{row['id']}.csv", skiprows=1, delimiter=",", dtype=np.float32).T
        assert x.shape == (9, STEPS)
        np.testing.assert_array_equal(np.array(sample["window"], dtype=np.float32), x)
        original = predict_activity(x, model, names)
        result = client.post("/api/predict", json={"sample_id": row["id"]}).json()
        assert result["sample"] == row
        assert result["activity"] == original["predicted_activity"]
        assert result["probabilities"] == original["class_probabilities"]
        assert sum(result["probabilities"].values()) == pytest.approx(1)
        assert result["confidence"] == max(result["probabilities"].values())
        assert result["window"] == sample["window"]
        times.append(result["inference_ms"])
        if result["activity"] != row["activity"]:
            wrong.append(row["id"])
    assert wrong == [32, 1414]
    print("18 sample inference times (ms): median", statistics.median(times), "max", max(times))


def test_template_and_upload(client):
    template = client.get("/api/samples/template")
    assert template.content == (SAMPLES / "80.csv").read_bytes()
    result = upload(client, template.content).json()
    assert result["sample"] is None
    sample = client.get("/api/samples/80").json()
    assert result["window"] == sample["window"]
    manual = client.post("/api/predict", json={"window": sample["window"]}).json()
    assert manual["probabilities"] == result["probabilities"]


def upload(client, content, name="test.csv"):
    return client.post("/api/predict/upload", files={"file": (name, content, "text/csv")})


@pytest.mark.parametrize("header,rows,first", [
    (CHANNELS[:-1], 128, "1"), (CHANNELS[::-1], 128, "1"),
    (CHANNELS + CHANNELS[:1], 128, "1"), (CHANNELS, 127, "1"), (CHANNELS, 129, "1"),
    *[(CHANNELS, 128, value) for value in ["", "NaN", "inf", "-Infinity", "1e999", "1e39", "a", "1,2", "=1+2"]],
])
def test_csv_errors(client, header, rows, first):
    content = ",".join(header) + "\n" + (first + ",0" * 8 + "\n") * rows
    response = upload(client, content)
    assert response.status_code == 422 and response.json()["detail"]


def test_file_limits(client):
    assert upload(client, b"bad", "a.txt").status_code == 415
    assert upload(client, b"\xff").status_code == 422
    assert upload(client, bytes(65537)).status_code == 413
    assert upload(client, bytes(80000)).status_code == 413
    assert client.post("/api/predict", content=iter([bytes(40000)]*2)).status_code == 413


@pytest.mark.parametrize("value", [True, "1", None, float("nan"), float("inf"), 1e40])
def test_json_numbers(client, value):
    window = [[value] * 128] * 9
    response = client.post("/api/predict", content=json.dumps({"window": window}),
                           headers={"Content-Type": "application/json"})
    assert response.status_code == 422 and "detail" in response.json()


def test_invalid_requests(client):
    for payload in [{}, {"sample_id": 1, "window": [[0]*128]*9}, {"window": [[1]*128]*8},
                    {"window": [[1]*127]*9}, {"sample_id": "1"}]:
        assert client.post("/api/predict", json=payload).status_code == 422
    assert client.get("/api/samples/9999").status_code == 404
    assert client.post("/api/predict", json={"sample_id": 9999}).status_code == 404
    assert client.post("/api/explain", json={"probabilities": {"test": 1}}).status_code == 422


def test_metrics(client):
    m = client.get("/api/metrics").json()
    matrix = np.array(m["matrix"])
    assert matrix.sum() == m["macro"]["support"] == 2947
    assert matrix.trace()/matrix.sum() == pytest.approx(m["test_accuracy"])
    assert len(m["history"]) == 15
    assert m["history"][-1]["val_loss"] == 0.1091
    assert len(m["classes"]) == 6


@pytest.fixture
def checkpoint_path(pytestconfig):
    with tempfile.TemporaryDirectory(dir=pytestconfig.cache.mkdir("checkpoints")) as folder:
        yield Path(folder) / "bad.pth"


@pytest.mark.parametrize("kind", ["missing", "corrupt", "mapping", "dimensions", "weights", "metadata"])
def test_checkpoint_failure(monkeypatch, checkpoint_path, kind):
    path = checkpoint_path
    if kind == "corrupt":
        path.write_bytes(b"corrupt")
    elif kind != "missing":
        state = torch.load(CHECKPOINT, weights_only=True, map_location="cpu")
        if kind == "metadata":
            del state["class_names"]
        elif kind == "mapping":
            state["class_names"].reverse()
        elif kind == "dimensions":
            state["input_channels"] = 8
        else:
            state["model_state_dict"]["fc.bias"][0] = float("nan")
        torch.save(state, path)
    monkeypatch.setattr(main, "CHECKPOINT", path)
    with TestClient(main.app) as api:
        assert not api.get("/api/health").json()["ready"]
        response = api.post("/api/predict", json={"window": [[0]*128]*9})
        assert response.status_code == 503 and str(path) not in response.text


def test_insights(client, monkeypatch):
    from google import genai
    payload = {"probabilities": dict.fromkeys(DEFAULT_CLASS_NAMES, 1/6)}
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    insights.cached_summary.cache_clear()
    fallback = client.post("/api/explain", json=payload).json()
    assert fallback["source"] == "model summary"
    calls = []
    def failing(**kwargs):
        calls.append(kwargs["http_options"].timeout)
        raise TimeoutError("secret")
    monkeypatch.setenv("GEMINI_API_KEY", "not-a-key")
    monkeypatch.setattr(genai, "Client", failing)
    insights.cached_summary.cache_clear()
    assert client.post("/api/explain", json=payload).json() == fallback
    assert calls == [6000]


def test_optional_explanation_is_score_only(client, monkeypatch):
    from google import genai
    from unittest.mock import MagicMock
    sdk = MagicMock()
    monkeypatch.setenv("GEMINI_API_KEY", "not-a-key")
    monkeypatch.setattr(genai, "Client", sdk)
    generate = sdk.return_value.__enter__.return_value.models.generate_content
    generate.return_value.text = "Generated summary"
    prediction = client.post("/api/predict", json={"sample_id": 80}).json()
    payload = {"probabilities": prediction["probabilities"]}
    assert client.post("/api/explain", json=prediction).status_code == 422
    for _ in range(2):
        result = client.post("/api/explain", json=payload)
        assert result.json() == {"source": "Gemini", "text": "Generated summary"}
    generate.assert_called_once()
    prompt = generate.call_args.kwargs["contents"]
    assert json.loads(prompt.split("Scores: ")[1]) == payload["probabilities"]


def test_missing_samples_do_not_disable_upload(client, monkeypatch, checkpoint_path):
    monkeypatch.setattr(main.data, "SAMPLES", checkpoint_path.parent)
    assert client.get("/api/samples").json() == []
    assert client.get("/api/samples/80").status_code == 404
    assert len(client.get("/api/samples/template").text.splitlines()) == 129
    assert upload(client, (SAMPLES / "80.csv").read_bytes()).is_success


def test_cors(client):
    headers = {"Origin": "https://example.org", "Access-Control-Request-Method": "POST"}
    assert "access-control-allow-origin" not in client.options("/api/predict", headers=headers).headers
