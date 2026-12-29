import logging
from time import perf_counter

import numpy as np
import torch
from fastapi import HTTPException

from ml.src.predict import DEFAULT_CLASS_NAMES, load_model, predict_activity
from .insights import summary
from .schemas import Prediction

log = logging.getLogger("uvicorn.error")


class Predictor:
    def __init__(self, path):
        self.model = None
        self.parameters = None
        try:
            torch.set_num_threads(1)
            model, names = load_model(str(path), torch.device("cpu"), require_metadata=True)
            if names != DEFAULT_CLASS_NAMES or any(not torch.isfinite(p).all() for p in model.parameters()):
                raise ValueError("Invalid class mapping or non-finite weights")
            self.parameters = sum(p.numel() for p in model.parameters())
            self.model = model.eval()
            log.info("HAR checkpoint ready on CPU (%d parameters)", self.parameters)
        except Exception:
            log.exception("Unable to initialize HAR checkpoint")

    @torch.inference_mode()
    def predict(self, window, sample=None):
        if self.model is None:
            raise HTTPException(503, "Model unavailable. Check the local checkpoint and restart the API.")
        x = np.asarray(window, dtype=np.float32)
        start = perf_counter()
        result = predict_activity(x, self.model, DEFAULT_CLASS_NAMES)
        elapsed = (perf_counter() - start) * 1000
        probs = result["class_probabilities"]
        if not np.isfinite(list(probs.values())).all():
            raise HTTPException(422, "Sensor magnitudes produced an invalid output. Check recording units.")
        return Prediction(activity=result["predicted_activity"], confidence=result["confidence"],
                          inference_ms=elapsed, probabilities=probs, window=window,
                          sample=sample, explanation=summary(probs))
