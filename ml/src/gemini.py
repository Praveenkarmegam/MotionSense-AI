"""Optional score-only Gemini integration shared by the API and legacy UI."""
import json
import os


def generate_explanation(probabilities: dict[str, float]) -> str:
    from google import genai
    from google.genai import types

    options = types.HttpOptions(timeout=6000, retry_options=types.HttpRetryOptions(attempts=1))
    prompt = (
        "In two short plain-text sentences compare the two highest activity softmax scores. "
        "Treat LAYING as lying down. Do not speculate about sensor readings, internal reasoning, "
        "accuracy, causes or health. Do not use Markdown. Scores: " + json.dumps(probabilities)
    )
    with genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options=options) as client:
        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL") or "gemini-flash-latest",
            contents=prompt,
            config=types.GenerateContentConfig(max_output_tokens=350, temperature=0.1),
        )
        return (response.text or "").strip()
