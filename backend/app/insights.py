import logging
import os
from functools import lru_cache

from ml.src.gemini import generate_explanation
from .schemas import Insight


def label(name):
    return name.replace("LAYING", "LYING DOWN").replace("_", " ").lower()


def summary(probabilities):
    first, second = sorted(probabilities, key=probabilities.get, reverse=True)[:2]
    return (f"The model ranked {label(first)} first ({probabilities[first]:.2%}), "
            f"followed by {label(second)} ({probabilities[second]:.2%}). "
            "These scores compare the six possible activities, not the chance of a correct prediction.")


@lru_cache(maxsize=64)
def cached_summary(values):
    return generate_explanation(dict(values))


def explain(values):
    probabilities = dict(values)
    fallback = Insight(source="model summary", text=summary(probabilities))
    if not os.getenv("GEMINI_API_KEY"):
        return fallback
    try:
        text = cached_summary(values)
        if text:
            return Insight(source="Gemini", text=text)
    except Exception:
        logging.getLogger("uvicorn.error").warning("Gemini unavailable; using local summary")
    return fallback
