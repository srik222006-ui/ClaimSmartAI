import json
from typing import Dict, List, Optional
from gemini_integration import get_gemini_response, get_gemini_with_image

def analyze_eligibility(claim: Dict, retrieved_chunks: List[str]) -> Dict:
    system_prompt = """You are a senior insurance adjuster. Analyze the claim details against the provided policy chunks.
Return your analysis strictly as a JSON object with the following keys:
- "eligibility" (string: "Eligible", "Not Eligible", or "Needs Review")
- "confidence" (number between 0 and 100)
- "covered_amount_estimate" (string or number)
- "reasons" (list of strings explaining the decision based on policy)
- "missing_info" (list of strings for missing details)
- "next_steps" (list of strings for actions to take)
Do not include markdown code block syntax (like ```json), just output raw JSON."""

    context_str = "\\n\\n".join(retrieved_chunks)
    prompt = f"Policy Context:\\n{context_str}\\n\\nClaim Details:\\n{json.dumps(claim)}\\n\\nProvide the JSON analysis."

    response = get_gemini_response(prompt, system=system_prompt)
    
    try:
        # Strip codeblocks if Gemini added them by mistake
        clean_res = response.strip()
        if clean_res.startswith("```json"):
            clean_res = clean_res[7:]
        if clean_res.startswith("```"):
            clean_res = clean_res[3:]
        if clean_res.endswith("```"):
            clean_res = clean_res[:-3]
        return json.loads(clean_res)
    except Exception as e:
        print(f"[ERROR] JSON parse failed for eligibility: {e}")
        return {"raw": response, "error": "Failed to parse JSON"}

def analyze_fraud(claim: Dict, image_b64: Optional[str]) -> Dict:
    system_prompt = """You are an expert fraud investigator. Analyze the claim and image for signs of fraud.
Return your analysis strictly as a JSON object with the following keys:
- "risk_score" (integer 0-100, 100 being highly fraudulent)
- "risk_level" (string: "Low", "Medium", "High")
- "fraud_indicators" (list of strings pointing out suspicious elements)
- "anomalies" (list of strings for oddities in text or image)
- "recommendation" (string what to do next)
- "explanation" (string explaining your conclusion)
Do not include markdown code block syntax."""

    prompt = f"Claim Details:\\n{json.dumps(claim)}\\n\\nAnalyze for fraud and output the required JSON."

    try:
        if image_b64:
            response = get_gemini_with_image(system_prompt + "\\n\\n" + prompt, image_b64, "image/jpeg") # Assuming jpeg, handle mime dynamically if needed
        else:
            response = get_gemini_response(prompt, system=system_prompt)

        clean_res = response.strip()
        if clean_res.startswith("```json"):
            clean_res = clean_res[7:]
        if clean_res.startswith("```"):
            clean_res = clean_res[3:]
        if clean_res.endswith("```"):
            clean_res = clean_res[:-3]
        return json.loads(clean_res)
    except Exception as e:
        print(f"[ERROR] JSON parse failed for fraud: {e}")
        return {"raw": response if 'response' in locals() else "", "error": "Failed to parse JSON"}

def generate_report(claim: Dict, eligibility: Dict, fraud: Dict, policy_chunks: List[str]) -> str:
    system_prompt = """You are an expert report generator. Combine the claim summary, policy insights, eligibility analysis, and fraud risk into a clean, well-formatted HTML report string.
The output MUST ONLY be valid HTML inside a <div> without any markdown, DO NOT wrap the output in ```html ... ``` tags.
Include sections: Claim Summary, Policy Insights, Eligibility Analysis, Fraud Risk, Recommendations. Use modern semantic HTML tags (h3, p, ul)."""
    
    prompt = f"""
Claim: {json.dumps(claim)}
Eligibility: {json.dumps(eligibility)}
Fraud Analysis: {json.dumps(fraud)}
Policy Snippets: {" ".join(policy_chunks)}

Output the raw HTML string for the final report.
"""
    response = get_gemini_response(prompt, system=system_prompt)
    
    clean_res = response.strip()
    if clean_res.startswith("```html"):
        clean_res = clean_res[7:]
    if clean_res.startswith("```"):
        clean_res = clean_res[3:]
    if clean_res.endswith("```"):
        clean_res = clean_res[:-3]
        
    return clean_res.strip()
