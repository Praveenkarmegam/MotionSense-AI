from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from ml.src.predict import DEFAULT_CLASS_NAMES
from .config import CHANNELS, STEPS

Value = Annotated[float, Field(strict=True, allow_inf_nan=False, ge=-3.4028234663852886e38, le=3.4028234663852886e38)]
Channel = Annotated[list[Value], Field(min_length=STEPS, max_length=STEPS)]
Window = Annotated[list[Channel], Field(min_length=len(CHANNELS), max_length=len(CHANNELS))]
Probability = Annotated[float, Field(strict=True, ge=0, le=1, allow_inf_nan=False)]


class Health(BaseModel):
    ready: bool
    gemini_configured: bool


class Info(BaseModel):
    activities: list[str]
    channels: list[str]
    steps: int
    hz: int
    parameters: int | None
    accuracy: float


class Sample(BaseModel):
    id: int
    activity: str
    subject: int


class Recording(Sample):
    window: Window


class PredictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sample_id: Annotated[int, Field(strict=True, gt=0)] | None = None
    window: Window | None = None

    @model_validator(mode="after")
    def exactly_one(self):
        if (self.sample_id is None) == (self.window is None):
            raise ValueError("Provide a sample_id or a 9 x 128 window, not both.")
        return self


class Distribution(BaseModel):
    model_config = ConfigDict(extra="forbid")
    probabilities: dict[str, Probability]

    @model_validator(mode="after")
    def distribution(self):
        if set(self.probabilities) != set(DEFAULT_CLASS_NAMES) or abs(sum(self.probabilities.values()) - 1) > 1e-5:
            raise ValueError("Expected six class probabilities summing to one.")
        return self


class Prediction(Distribution):
    activity: str
    confidence: Probability
    inference_ms: float
    sample: Sample | None
    window: Window
    explanation: str


class Insight(BaseModel):
    source: Literal["model summary", "Gemini"]
    text: str


class Score(BaseModel):
    precision: float
    recall: float
    f1: float
    support: int


class Epoch(BaseModel):
    epoch: int
    train_accuracy: float
    train_loss: float
    val_accuracy: float
    val_loss: float


class Metrics(BaseModel):
    test_accuracy: float
    macro_f1: float
    weighted_f1: float
    macro: Score
    classes: dict[str, Score]
    matrix: list[list[int]]
    history: list[Epoch]
