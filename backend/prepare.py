"""Prepare local UCI examples and optionally reproduce the complete test evaluation."""
import argparse
import csv
import hashlib
import io
import json
import urllib.request
import zipfile

import numpy as np
import pandas as pd
import torch

from backend.app.config import CHANNELS, RESULTS, ML, SAMPLES, STEPS
from ml.src.predict import DEFAULT_CLASS_NAMES, load_model

URL = "https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip"
SHA = "c00b803081a5c797cd5e4b83700a9810b38d53d9d84e01917e090e1fdbc81031"
PREFIX = "UCI HAR Dataset/"


def prepare(verify):
    path = ML / "data/uci.zip"
    if not path.exists():
        with urllib.request.urlopen(URL, timeout=90) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != SHA:
            raise ValueError("Unexpected UCI download. Check the source before proceeding.")
        path.write_bytes(data)
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError("Unexpected ml/data/uci.zip checksum.")
    with zipfile.ZipFile(path) as outer:
        archive = io.BytesIO(outer.read("UCI HAR Dataset.zip"))
    with zipfile.ZipFile(archive) as z:
        assert z.read(PREFIX + "activity_labels.txt").decode().splitlines() == [
            f"{i} {name}" for i, name in enumerate(DEFAULT_CLASS_NAMES, 1)
        ]
        labels = np.loadtxt(z.open(PREFIX + "test/y_test.txt"), dtype=int) - 1
        assert len(labels) == 2947 and len(z.read(PREFIX + "train/y_train.txt").splitlines()) == 7352
        subjects = np.loadtxt(z.open(PREFIX + "test/subject_test.txt"), dtype=int)
        # Select before running inference, independent of the model outcome.
        indices = []
        for i in range(len(DEFAULT_CLASS_NAMES)):
            rows = np.flatnonzero(labels == i)
            indices.extend([int(rows[0]), int(rows[len(rows) // 2]), int(rows[-1])])
        windows = {i: [] for i in indices}
        arrays = []
        for channel in CHANNELS:
            with z.open(PREFIX + f"test/Inertial Signals/{channel}_test.txt") as f:
                for i, line in enumerate(f):
                    if i in windows:
                        windows[i].append(line.decode().split())
                if verify:
                    f.seek(0)
                    arrays.append(np.loadtxt(f, dtype=np.float32))
    SAMPLES.mkdir(exist_ok=True)
    manifest = []
    for i, window in windows.items():
        assert len(window) == len(CHANNELS) and all(len(row) == STEPS for row in window)
        with (SAMPLES / f"{i+1}.csv").open("w", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(CHANNELS)
            writer.writerows(zip(*window))
        manifest.append(dict(id=i+1, activity=DEFAULT_CLASS_NAMES[labels[i]], subject=int(subjects[i])))
    (SAMPLES / "index.json").write_text(json.dumps(manifest, indent=2))
    print("Prepared", len(manifest), "test windows")
    if verify:
        evaluate(np.stack(arrays, axis=1), labels, indices)


@torch.inference_mode()
def evaluate(x, y, indices):
    from sklearn.metrics import classification_report, confusion_matrix
    torch.set_num_threads(1)
    model, names = load_model(device=torch.device("cpu"))
    assert names == DEFAULT_CLASS_NAMES
    print("Parameters:", sum(p.numel() for p in model.parameters()))
    pred = torch.cat([model(b).argmax(1) for b in torch.from_numpy(x).split(64)]).numpy()
    print("Test accuracy:", (pred == y).mean(), "sample mismatches:", [i+1 for i in indices if pred[i] != y[i]])
    report = classification_report(y, pred, target_names=names, output_dict=True)
    matrix = pd.read_csv(RESULTS / "confusion_matrix.csv", index_col=0)
    np.testing.assert_array_equal(confusion_matrix(y, pred), matrix.loc[names, names])
    saved = pd.read_csv(RESULTS / "classification_report.csv", index_col=0)
    np.testing.assert_allclose(pd.DataFrame(report).T.loc[saved.index, saved.columns], saved)
    metrics = json.loads((RESULTS / "metrics.json").read_text())
    np.testing.assert_allclose([report["accuracy"], report["macro avg"]["f1-score"], report["weighted avg"]["f1-score"]],
                               [metrics["test_accuracy"], metrics["macro_f1"], metrics["weighted_f1"]])
    print("All three saved evaluation artifacts match.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    prepare(parser.parse_args().verify)
