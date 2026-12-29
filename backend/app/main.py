import asyncio
import logging
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException

from ml.src.predict import DEFAULT_CLASS_NAMES
from . import data, schemas
from .config import CHANNELS, CHECKPOINT, MAX_FILE, ROOT, STEPS
from .inference import Predictor
from .insights import cached_summary, explain

load_dotenv(ROOT / "backend/.env")
log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app):
    app.state.predictor = Predictor(CHECKPOINT)
    app.state.metrics = data.read_metrics()
    yield
    cached_summary.cache_clear()


app = FastAPI(title="MotionSense AI", version="1.0.0", lifespan=lifespan)


def error(code, message):
    return JSONResponse({"detail": message}, status_code=code)


class LimitBody:
    """Bound the whole request, including multipart overhead and chunked uploads."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        body = bytearray()
        try:
            async with asyncio.timeout(15):
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    if len(body) + len(message["body"]) > MAX_FILE + 8192:
                        return await error(413, "Request exceeds 72 KiB.")(scope, receive, send)
                    body.extend(message["body"])
                    if not message.get("more_body"):
                        break
        except TimeoutError:
            return await error(408, "Request timed out.")(scope, receive, send)

        async def replay():
            nonlocal body
            if body is None:
                return await receive()
            payload, body = bytes(body), None
            return {"type": "http.request", "body": payload, "more_body": False}

        await self.app(scope, replay, send)


app.add_middleware(LimitBody)
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
app.add_middleware(CORSMiddleware, allow_origins=[s.strip() for s in origins.split(",") if s.strip() != "*"],
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    if request.url.path == "/api/predict":
        return error(422, "Supply one positive sample_id or a window of 9 channels × 128 finite numbers.")
    if request.url.path == "/api/explain":
        return error(422, "Provide six class probabilities summing to one.")
    return error(422, "Invalid request. Check the required fields and data types.")


@app.exception_handler(StarletteHTTPException)
async def http_error(request, exc):
    return error(exc.status_code, "Malformed request." if exc.status_code == 400 else exc.detail)


@app.exception_handler(Exception)
async def unexpected(request, exc):
    log.error("API failure: %s", type(exc).__name__)
    return error(500, "Unable to complete this request. Please retry.")


@app.get("/", include_in_schema=False)
def root():
    return {
        "name": "MotionSense AI API",
        "status": "ok",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health")
def health(request: Request) -> schemas.Health:
    return schemas.Health(ready=request.app.state.predictor.model is not None,
                          gemini_configured=bool(os.getenv("GEMINI_API_KEY")))


@app.get("/api/model/info")
def info(request: Request) -> schemas.Info:
    return schemas.Info(activities=DEFAULT_CLASS_NAMES, channels=CHANNELS, steps=STEPS, hz=50,
                        parameters=request.app.state.predictor.parameters,
                        accuracy=request.app.state.metrics.test_accuracy)


@app.get("/api/activities")
def activities() -> list[str]:
    return DEFAULT_CLASS_NAMES


@app.get("/api/samples")
def samples() -> list[schemas.Sample]:
    return list(data.samples().values())


@app.get("/api/samples/template", response_class=Response)
def template():
    choices = samples()
    if choices:
        _, content = data.sample_data(choices[0].id)
    else:
        content = (",".join(CHANNELS) + "\r\n" + ("," * 8 + "\r\n") * STEPS).encode()
    return Response(content, media_type="text/csv", headers={
        "Content-Disposition": 'attachment; filename="motionsense-template.csv"'})


@app.get("/api/samples/{sample_id}")
def sample(sample_id: int) -> schemas.Recording:
    meta, content = data.sample_data(sample_id)
    return schemas.Recording(**meta.model_dump(), window=data.parse_csv(content))


@app.post("/api/predict")
def predict(payload: schemas.PredictRequest, request: Request) -> schemas.Prediction:
    predictor = request.app.state.predictor
    if payload.sample_id is not None:
        item = sample(payload.sample_id)
        return predictor.predict(item.window, schemas.Sample(**item.model_dump()))
    return predictor.predict(payload.window)


@app.post("/api/predict/upload")
def upload(file: UploadFile, request: Request) -> schemas.Prediction:
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(415, "Select a .csv file.")
    return request.app.state.predictor.predict(data.parse_csv(file.file.read(MAX_FILE + 1)))


@app.get("/api/metrics")
def metrics(request: Request) -> schemas.Metrics:
    return request.app.state.metrics


@app.post("/api/explain")
def insights(payload: schemas.Distribution) -> schemas.Insight:
    return explain(tuple((key, payload.probabilities[key]) for key in DEFAULT_CLASS_NAMES))
