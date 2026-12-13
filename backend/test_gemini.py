from google import genai
from google.genai import types
from app.config import GEMINI_API_KEY, GEMINI_MODEL

client = genai.Client(
    api_key=GEMINI_API_KEY,
    http_options=types.HttpOptions(
        api_version="v1beta"
    )
)

print("Testing model:", GEMINI_MODEL)

response = client.models.generate_content(
    model=GEMINI_MODEL,
    contents="Reply with: Mahalli AI is working."
)

print(response.text)