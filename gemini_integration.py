import os
import google.generativeai as genai
from dotenv import load_dotenv
from tenacity import retry, stop_after_attempt, wait_fixed

load_dotenv()

# Configure GenAI with GEMINI_API_KEY from .env
gemini_api_key = os.getenv("GEMINI_API_KEY")
if gemini_api_key:
    genai.configure(api_key=gemini_api_key)
else:
    print("[WARNING] GEMINI_API_KEY not found in .env")

# Always use "gemini-2.5-flash"
model = genai.GenerativeModel("gemini-2.5-flash")

@retry(stop=stop_after_attempt(3), wait=wait_fixed(2))
def get_gemini_response(prompt: str, system: str = "") -> str:
    try:
        if system:
            # Pass system instructions to the model if available
            sys_model = genai.GenerativeModel("gemini-2.5-flash", system_instruction=system)
            response = sys_model.generate_content(prompt)
        else:
            response = model.generate_content(prompt)
        return response.text
    except Exception as e:
        print(f"[ERROR] Failed to get response from Gemini: {e}")
        raise e

@retry(stop=stop_after_attempt(3), wait=wait_fixed(2))
def get_gemini_with_image(prompt: str, image_b64: str, mime: str) -> str:
    import base64
    try:
        image_data = base64.b64decode(image_b64)
        image_parts = [
            {
                "mime_type": mime,
                "data": image_data
            }
        ]
        response = model.generate_content([prompt, image_parts[0]])
        return response.text
    except Exception as e:
        print(f"[ERROR] Failed to get response with image from Gemini: {e}")
        raise e
