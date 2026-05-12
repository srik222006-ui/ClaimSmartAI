# ClaimSmart AI

A complete full-stack AI insurance claims app built with FastAPI, Google Gemini 2.5 Flash, and vanilla JS.

## Features
- **ClaimSmart AI**: Chat with Gemini to file claims.
- **FraudShield**: AI-powered fraud detection.
- **AI Damage Assessor**: Image analysis for itemized repair estimates.
- **Lightweight Dynamic RAG**: In-memory chunking and embedding retrieval of policy PDFs.

## Setup Instructions

1. **Install Dependencies**
   Make sure you have Python 3.9+ installed.
   ```bash
   pip install -r requirements.txt
   ```

2. **Configure API Key**
   Get your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
   Copy `.env.example` to `.env` and paste your key:
   ```bash
   cp .env.example .env
   # Edit .env with your GEMINI_API_KEY
   ```

3. **Run the Backend**
   ```bash
   python server.py
   ```
   Alternatively, run with uvicorn:
   ```bash
   uvicorn server:app --reload
   ```

4. **Test the API via CLI**
   ```bash
   python client.py
   ```

5. **Run the Frontend**
   Open `index1.html` using a Live Server (like VS Code Live Server extension) on port 5500.

## API Routes

- `GET /health` : Returns API health and model version.
- `POST /generate/` : Simple chat completion.
  - Example: `curl -X POST http://127.0.0.1:8000/generate/ -H "Content-Type: application/json" -d '{"prompt":"Hello"}'`
- `POST /parse-policy/` : Upload and index policy PDF.
- `POST /analyze-claim/` : RAG-powered eligibility analysis.
- `POST /fraud-check/` : Multi-layered fraud check with image analysis.
- `POST /generate-report/` : Generate full HTML claim report.

See FastAPI docs at `http://127.0.0.1:8000/docs` for interactive API documentation.
