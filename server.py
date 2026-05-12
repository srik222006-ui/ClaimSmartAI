import base64
import fitz  # PyMuPDF
from fastapi import FastAPI, HTTPException, Body, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import asyncio

from gemini_integration import get_gemini_response
from rag_engine import RAGEngine
from claim_analyzer import analyze_eligibility, analyze_fraud, generate_report

app = FastAPI()

# Enable CORS for Live Server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

rag = RAGEngine()

class PromptRequest(BaseModel):
    prompt: str

class ClaimRequest(BaseModel):
    claim: dict
    policy_text: Optional[str] = None

class FraudRequest(BaseModel):
    claim: dict
    image_b64: Optional[str] = None

class ReportRequest(BaseModel):
    claim: dict
    eligibility: dict
    fraud: dict
    policy: Optional[str] = None

class ParsePolicyRequest(BaseModel):
    pdf_b64: str

@app.get("/health")
async def health_check():
    return {"status": "ok", "model": "gemini-2.5-flash"}

@app.post("/generate/")
async def generate_chat(req: PromptRequest):
    try:
        response = get_gemini_response(req.prompt)
        return {"response": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/parse-policy/")
async def parse_policy(req: ParsePolicyRequest):
    try:
        pdf_data = base64.b64decode(req.pdf_b64)
        doc = fitz.open(stream=pdf_data, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
            
        rag.clear()
        rag.ingest(text)
        return {"message": "Policy parsed and indexed successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze-claim/")
async def analyze_claim_endpoint(req: ClaimRequest):
    try:
        # Construct a search query from claim details
        query = " ".join(str(v) for v in req.claim.values() if isinstance(v, str))
        retrieved_chunks = rag.retrieve(query, top_k=3)
        result = analyze_eligibility(req.claim, retrieved_chunks)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/fraud-check/")
async def fraud_check_endpoint(req: FraudRequest):
    try:
        result = analyze_fraud(req.claim, req.image_b64)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/generate-report/")
async def generate_report_endpoint(req: ReportRequest):
    try:
        query = " ".join(str(v) for v in req.claim.values() if isinstance(v, str))
        retrieved_chunks = rag.retrieve(query, top_k=3)
        html_report = generate_report(req.claim, req.eligibility, req.fraud, retrieved_chunks)
        return {"html_report": html_report}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
