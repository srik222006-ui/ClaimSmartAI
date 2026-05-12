const API_BASE = "http://127.0.0.1:8000";

async function chatWithAI(message) {
    try {
        const response = await fetch(`${API_BASE}/generate/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ prompt: message })
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        return data;
    } catch (error) {
        console.error("Error in chatWithAI:", error);
        return { error: error.message };
    }
}

async function uploadPolicy(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async () => {
            try {
                // remove 'data:application/pdf;base64,' prefix
                const base64Data = reader.result.split(",")[1];
                const response = await fetch(`${API_BASE}/parse-policy/`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ pdf_b64: base64Data })
                });
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                const data = await response.json();
                resolve(data);
            } catch (error) {
                console.error("Error in uploadPolicy:", error);
                resolve({ error: error.message });
            }
        };
        reader.onerror = error => {
            console.error("Error reading file:", error);
            resolve({ error: "Failed to read file" });
        };
        reader.readAsDataURL(file);
    });
}

async function analyzeClaimFull(claim, evidenceImageFile = null) {
    try {
        let imageB64 = null;
        if (evidenceImageFile) {
            imageB64 = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(",")[1]);
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(evidenceImageFile);
            });
        }

        // Run in parallel
        const [eligibilityResponse, fraudResponse] = await Promise.all([
            fetch(`${API_BASE}/analyze-claim/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ claim: claim })
            }),
            fetch(`${API_BASE}/fraud-check/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ claim: claim, image_b64: imageB64 })
            })
        ]);

        const eligibilityData = await eligibilityResponse.json();
        const fraudData = await fraudResponse.json();

        return { eligibility: eligibilityData, fraud: fraudData };
    } catch (error) {
        console.error("Error in analyzeClaimFull:", error);
        return { error: error.message };
    }
}

async function generateReport(claim, eligibility, fraud) {
    try {
        const response = await fetch(`${API_BASE}/generate-report/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                claim: claim,
                eligibility: eligibility,
                fraud: fraud,
                policy: null // Will be handled by backend RAG
            })
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        return data;
    } catch (error) {
        console.error("Error in generateReport:", error);
        return { error: error.message };
    }
}
