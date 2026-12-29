import csv
import io
import json
import math
import re

import pandas as pd
from fastapi import HTTPException

from ml.src.predict import DEFAULT_CLASS_NAMES
from .config import CHANNELS, MAX_FILE, RESULTS, SAMPLES, STEPS
from .schemas import Metrics, Sample, Score


def read_metrics():
    report = pd.read_csv(RESULTS / "classification_report.csv", index_col=0)
    matrix = pd.read_csv(RESULTS / "confusion_matrix.csv", index_col=0)

    def score(key):
        row = report.loc[key]
        return Score(precision=row["precision"], recall=row["recall"],
                     f1=row["f1-score"], support=int(row["support"]))

    return Metrics(
        **json.loads((RESULTS / "metrics.json").read_text()),
        macro=score("macro avg"),
        classes={name: score(name) for name in DEFAULT_CLASS_NAMES},
        matrix=matrix.loc[DEFAULT_CLASS_NAMES, DEFAULT_CLASS_NAMES].values.tolist(),
        history=json.loads((RESULTS / "history.json").read_text()),
    )


def samples():
    path = SAMPLES / "index.json"
    if not path.exists():
        return {}
    records = {}
    for row in json.loads(path.read_text()):
        sample = Sample(**row)
        if sample.activity in DEFAULT_CLASS_NAMES and (SAMPLES / f"{sample.id}.csv").is_file():
            records[sample.id] = sample
    return records


def sample_data(sample_id):
    sample = samples().get(sample_id)
    if not sample:
        raise HTTPException(404, "Sample not found. Run python -m backend.prepare locally.")
    return sample, (SAMPLES / f"{sample.id}.csv").read_bytes()


def parse_csv(data):
    if len(data) > MAX_FILE:
        raise HTTPException(413, "CSV exceeds 64 KiB.")
    try:
        reader = csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
        header = next(reader, [])
        if len(header) != len(set(header)):
            raise HTTPException(422, "Duplicate column names are not allowed.")
        if header != CHANNELS:
            raise HTTPException(422, "Required columns in order: " + ", ".join(CHANNELS))
        channels = [[] for _ in CHANNELS]
        for i, row in enumerate(reader, 1):
            if i > STEPS:
                raise HTTPException(422, "Expected exactly 128 data rows.")
            if len(row) != len(header):
                raise HTTPException(422, f"Row {i}: expected nine values.")
            for name, column, raw in zip(header, channels, row):
                token = raw.strip()
                if not token:
                    raise HTTPException(422, f"Row {i}, {name}: missing value.")
                if not re.fullmatch(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?", token):
                    raise HTTPException(422, f"Row {i}, {name}: expected a finite number.")
                value = float(token)
                if not math.isfinite(value) or abs(value) > 3.4028234663852886e38:
                    raise HTTPException(422, f"Row {i}, {name}: outside the float32 range.")
                column.append(value)
        if len(channels[0]) != STEPS:
            raise HTTPException(422, "Expected exactly 128 data rows.")
        return channels
    except (UnicodeError, csv.Error) as exc:
        raise HTTPException(422, "Expected a valid UTF-8 CSV file.") from exc
