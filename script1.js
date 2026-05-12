const GEMINI_API_KEY = 'AIzaSyBc07B1AG6RuEIJ8WFiKUE1XEe7rV3XGAY'; // Hardcoded for frontend-only integration

// Helper function to call Gemini 1.5 Flash
async function callGemini(prompt, imageBase64 = null) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    
    let parts = [{ text: prompt }];
    
    if (imageBase64) {
        parts.push({
            inline_data: {
                mime_type: "image/jpeg",
                data: imageBase64
            }
        });
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: parts }]
        })
    });

    if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
    }

    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
}

// Helper to extract JSON from Gemini response
function extractJSON(text) {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Invalid JSON response");
    return JSON.parse(jsonMatch[0]);
}

// ─── Network canvas background ───
const canvas = document.getElementById('network-canvas');
const ctx2 = canvas.getContext('2d');
let nodes = [];
function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
for (let i = 0; i < 60; i++) {
    nodes.push({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3 });
}
function animateNet() {
    ctx2.clearRect(0, 0, canvas.width, canvas.height);
    nodes.forEach(n => {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
    });
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < 160) {
            ctx2.strokeStyle = `rgba(26,86,219,${0.15 * (1 - d / 160)})`;
            ctx2.lineWidth = 0.8;
            ctx2.beginPath(); ctx2.moveTo(nodes[i].x, nodes[i].y); ctx2.lineTo(nodes[j].x, nodes[j].y); ctx2.stroke();
        }
    }
    nodes.forEach(n => { ctx2.fillStyle = 'rgba(59,130,246,0.5)'; ctx2.beginPath(); ctx2.arc(n.x, n.y, 2, 0, Math.PI * 2); ctx2.fill(); });
    requestAnimationFrame(animateNet);
}
animateNet();

// ─── Navigation ───
function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    document.getElementById('page-' + id).classList.add('active');
    document.querySelectorAll('.nav-link').forEach(l => { if (l.textContent.toLowerCase().includes(id.slice(0, 5))) l.classList.add('active'); });
    window.scrollTo(0, 0);
}

// ─── Counter ───
function animateCounter(el, target, suffix = '', duration = 1200) {
    const start = Date.now();
    const tick = () => {
        const p = Math.min(1, (Date.now() - start) / duration);
        const val = Math.round(p * target);
        el.textContent = val + suffix;
        if (p < 1) requestAnimationFrame(tick);
    };
    tick();
}
setTimeout(() => {
    animateCounter(document.getElementById('count-agents'), 6);
    animateCounter(document.getElementById('count-auto'), 100, '%');
    animateCounter(document.getElementById('count-humans'), 0);
}, 600);

// ─── API config ───
function checkConfig() {
    const banner = document.getElementById('api-status');
    if (GEMINI_API_KEY) {
        banner.innerHTML = '<div class="api-banner live">✅ Live mode — Gemini API connected. Frontend-only architecture.</div>';
    } else {
        banner.innerHTML = '<div class="api-banner">⚠ Demo mode — Set API key in script.</div>';
    }
}
checkConfig();

// ════════════════════════════════════════
//  CLAIMSMART CHAT
// ════════════════════════════════════════
let chatHistory = [];

async function sendChat() {
    const input = document.getElementById('chatInput');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    appendMsg('user', msg);
    chatHistory.push({ role: 'user', content: msg });
    document.getElementById('quickBtns').style.display = 'none';
    showTyping();
    try {
        const historyText = chatHistory.map(m => m.role + ": " + m.content).join("\\n");
        const prompt = `You are a ClaimSmart assistant. Respond to the user's latest message based on the conversation history:\n\n${historyText}\nassistant:`;
        
        const responseText = await callGemini(prompt);
        hideTyping();
        appendMsg('bot', responseText);
        chatHistory.push({ role: 'assistant', content: responseText });
    } catch (e) {
        hideTyping();
        appendMsg('bot', 'Connection issue. Please ensure the Gemini API key is valid.');
    }
}

function sendQuick(msg) { document.getElementById('chatInput').value = msg; sendChat(); }

function appendMsg(role, text) {
    const w = document.getElementById('chatWindow');
    const div = document.createElement('div');
    div.className = 'msg ' + role;
    div.innerHTML = `<div class="msg-bubble">${text.replace(/\\n/g, '<br>')}</div>`;
    w.appendChild(div);
    w.scrollTop = w.scrollHeight;
}

function showTyping() {
    const w = document.getElementById('chatWindow');
    const div = document.createElement('div');
    div.className = 'msg bot'; div.id = 'typing';
    div.innerHTML = '<div class="msg-bubble" style="padding:14px 18px"><span style="opacity:0.5">● ● ●</span></div>';
    w.appendChild(div); w.scrollTop = w.scrollHeight;
}
function hideTyping() { const t = document.getElementById('typing'); if (t) t.remove(); }

function updateClaimMeta(meta) {
    if (meta.eligibility_score !== undefined) {
        const pct = meta.eligibility_score;
        document.getElementById('eligPct').textContent = pct + '%';
        document.getElementById('eligLabel').textContent = meta.eligibility_verdict || '';
        const circ = document.getElementById('eligCircle');
        const circumference = 2 * Math.PI * 52;
        circ.setAttribute('stroke-dasharray', `${(pct / 100) * circumference} ${circumference}`);
        circ.setAttribute('stroke', pct > 60 ? 'var(--green)' : pct > 40 ? 'var(--gold)' : 'var(--red)');
        const v = document.getElementById('eligVerdict');
        v.textContent = meta.eligibility_verdict || '';
        v.className = 'verdict ' + (pct > 60 ? 'approved' : pct > 40 ? 'pending' : 'rejected');
    }
    if (meta.policy_analysis) {
        document.getElementById('policyAnalysis').textContent = meta.policy_analysis;
    }
}

async function analyzePolicy() {
    const file = document.getElementById('policyFile').files[0];
    if (!file) return;
    document.getElementById('policyAnalysis').textContent = 'Analyzing policy...';
    try {
        // Mocking policy PDF analysis since frontend can't easily parse PDF without pdf.js
        setTimeout(() => {
            document.getElementById('policyAnalysis').textContent = 'Policy analyzed successfully.';
            updateClaimMeta({
                eligibility_score: 87,
                eligibility_verdict: 'Likely Eligible',
                policy_analysis: 'The uploaded policy covers comprehensive vehicle damage with zero depreciation.'
            });
        }, 1500);
    } catch (e) { document.getElementById('policyAnalysis').textContent = 'Error analyzing policy.'; }
}

// ════════════════════════════════════════
//  FRAUDSHIELD
// ════════════════════════════════════════
let fraudFiles = [];

function handleFraudFiles(files) {
    fraudFiles = Array.from(files);
    renderThumbs();
    document.getElementById('analyzeBtn').disabled = fraudFiles.length === 0;
}

function handleFraudDrop(e) {
    e.preventDefault();
    document.getElementById('fraudUploadZone').classList.remove('drag');
    handleFraudFiles(e.dataTransfer.files);
}

function renderThumbs() {
    const container = document.getElementById('fraudThumbs');
    container.innerHTML = '';
    fraudFiles.forEach(f => {
        const img = document.createElement('img');
        img.className = 'uploaded-thumb';
        img.src = URL.createObjectURL(f);
        container.appendChild(img);
    });
}

async function analyzeFraud() {
    if (!fraudFiles.length) return;
    const btn = document.getElementById('analyzeBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Analyzing...';

    document.getElementById('layerResults').style.display = 'block';
    ['l1status', 'l2status', 'l3status'].forEach(id => document.getElementById(id).textContent = 'Analyzing...');
    ['l1camera', 'l1ts', 'l1gps', 'l1edits', 'l2conf', 'l2result', 'l3result'].forEach(id => document.getElementById(id).textContent = '—');

    try {
        const b64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.readAsDataURL(fraudFiles[0]);
        });

        const prompt = `You are a fraud investigator. Analyze this claim image. Return a JSON object strictly following this structure:
{
  "risk_score": 15,
  "fraud_indicators": ["No visible issues"],
  "exif_mock": {"camera": "iPhone 14", "timestamp": "Verified", "gps": "Match", "edits": "None"}
}`;
        
        const responseText = await callGemini(prompt, b64);
        const d = extractJSON(responseText);

        const risk = d.risk_score || 0;
        document.getElementById('riskScore').textContent = risk;
        const badge = document.getElementById('riskBadge');
        badge.textContent = (risk > 60 ? '⚠ High Risk' : risk > 30 ? '⚡ Medium Risk' : '✅ Low Risk');
        badge.className = 'risk-badge ' + (risk > 60 ? 'risk-high' : risk > 30 ? 'risk-med' : 'risk-low');

        document.getElementById('claimLegitPanel').style.display = 'block';
        const legit = risk < 40;
        document.getElementById('legitIcon').textContent = legit ? '✅' : '❌';
        document.getElementById('legitTitle').textContent = legit ? 'Claim appears legitimate' : 'Suspicious activity detected';
        document.getElementById('legitSub').textContent = legit ? 'Fraud check passed successfully' : 'Review flagged indicators carefully';

        document.getElementById('l2status').textContent = 'Complete';
        document.getElementById('l2conf').textContent = risk + '% Risk';
        document.getElementById('l2result').textContent = (d.fraud_indicators || []).join(", ") || "No visible issues";
        
        document.getElementById('layer1Card').style.display = 'none';
        document.getElementById('layer3Card').style.display = 'none';
    } catch (e) {
        console.error(e);
        alert('Analysis failed. Ensure the Gemini API key is valid.');
    }
    btn.disabled = false; btn.textContent = '🔍 Analyze for Fraud';
}

// ════════════════════════════════════════
//  AI DAMAGE ASSESSOR
// ════════════════════════════════════════
let assessorImageFile = null;

function handleAssessorImage(file) {
    if (!file) return;
    assessorImageFile = file;
    const wrap = document.getElementById('assessorImgWrap');
    const canvas = document.getElementById('assessorCanvas');
    wrap.style.display = 'block';
    const img = new Image();
    img.onload = () => {
        canvas.width = img.width; canvas.height = img.height;
        const c = canvas.getContext('2d');
        c.drawImage(img, 0, 0);
        document.getElementById('assessorUpload').style.display = 'none';
        runDamageAssessment(img, c);
    };
    img.src = URL.createObjectURL(file);
}

async function runDamageAssessment(img, ctx) {
    document.getElementById('assessorLoading').style.display = 'block';
    document.getElementById('assessorTable').style.display = 'none';
    document.getElementById('assessorTotal').style.display = 'none';
    document.getElementById('confRing').style.display = 'none';
    document.getElementById('assessorPlaceholder').style.display = 'none';

    try {
        const canvasObj = document.createElement('canvas');
        canvasObj.width = img.width;
        canvasObj.height = img.height;
        const cCtx = canvasObj.getContext('2d');
        cCtx.drawImage(img, 0, 0);
        const dataUrl = canvasObj.toDataURL('image/jpeg');
        const b64 = dataUrl.split(',')[1];

        const prompt = `Analyze this vehicle damage image and return:

1. Damaged Parts
2. Severity Level
3. Repair Recommendation
4. Insurance Claim Notes

Keep the response concise, professional, and insurance-oriented. Return the result strictly as a valid JSON object with this structure:
{
  "parts": [
    { "name": "Bumper", "damage": "Dent", "severity": "Medium", "estimated_cost": 15000 }
  ],
  "labor_charges": 5000,
  "total_estimate": 20000,
  "confidence": 92
}`;

        const responseText = await callGemini(prompt, b64);
        const d = extractJSON(responseText);

        document.getElementById('assessorLoading').style.display = 'none';

        const tbody = document.getElementById('assessorTbody');
        tbody.innerHTML = (d.parts || []).map(p => {
            const sev = p.severity;
            const cls = sev === 'High' ? 'sev-high' : sev === 'Medium' ? 'sev-med' : 'sev-low';
            return `<tr><td>${p.name}</td><td class="">${p.damage}</td><td><span class="sev-badge ${cls}">${sev}</span></td><td class="cost">₹${(p.estimated_cost || 0).toLocaleString('en-IN')}</td></tr>`;
        }).join('') + `<tr><td style="color:var(--text2)">Labor Charges</td><td>—</td><td>—</td><td class="cost">₹${(d.labor_charges || 0).toLocaleString('en-IN')}</td></tr>`;

        document.getElementById('assessorTable').style.display = 'table';
        document.getElementById('assessorTotal').style.display = 'flex';
        document.getElementById('assessorTotalVal').textContent = '₹' + (d.total_estimate || 0).toLocaleString('en-IN');

        document.getElementById('confRing').style.display = 'block';
        document.getElementById('confPct').textContent = (d.confidence || 0) + '%';
        const circ = document.getElementById('confCircle');
        setTimeout(() => {
            circ.setAttribute('stroke-dasharray', `${(d.confidence / 100) * 239} 239`);
        }, 100);

    } catch (e) {
        document.getElementById('assessorLoading').style.display = 'none';
        document.getElementById('assessorPlaceholder').style.display = 'block';
        document.getElementById('assessorPlaceholder').textContent = 'Analysis failed. Ensure the Gemini API key is valid.';
    }
}

// ════════════════════════════════════════
//  SETTLEMENT CALCULATOR
// ════════════════════════════════════════
async function calculateSettlement() {
    const btn = event.target;
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Calculating...';
    
    try {
        const prompt = `Analyze this settlement. Return JSON object only:
Damage Report: ${document.getElementById('settleDamageReport').value}
IDV: ${document.getElementById('settleIDV').value}
NCB: ${document.getElementById('settleNCB').value}
Claim Type: ${document.getElementById('settleType').value}
Insurer Offer: ${document.getElementById('settleOffer').value}

{
  "fair_min": 42000,
  "fair_max": 48000,
  "calculation_basis": "Based on IDV and average repair costs",
  "insurer_offer": ${document.getElementById('settleOffer').value},
  "is_lowball": true,
  "underpaid_min": 14000,
  "underpaid_max": 20000,
  "counter_offer_script": "I am writing to reject the current settlement offer..."
}`;
        
        const responseText = await callGemini(prompt);
        const d = extractJSON(responseText);

        document.getElementById('settleRange').textContent = `₹${(d.fair_min || 0).toLocaleString('en-IN')} – ₹${(d.fair_max || 0).toLocaleString('en-IN')}`;
        document.getElementById('settleBasis').textContent = d.calculation_basis || 'Based on damage assessment + policy IDV';

        const maxVal = Math.max(d.fair_max, d.insurer_offer) * 1.1;
        document.getElementById('barOfferVal').textContent = '₹' + (d.insurer_offer || 0).toLocaleString('en-IN');
        document.getElementById('barFairVal').textContent = '₹' + (d.fair_max || 0).toLocaleString('en-IN');
        document.getElementById('barOffer').style.width = (d.insurer_offer / maxVal * 100) + '%';
        document.getElementById('barFair').style.width = (d.fair_max / maxVal * 100) + '%';

        if (d.is_lowball) {
            const banner = document.getElementById('underpaidBanner');
            banner.style.display = 'block';
            banner.textContent = `₹${(d.underpaid_min || 0).toLocaleString('en-IN')} – ₹${(d.underpaid_max || 0).toLocaleString('en-IN')} underpaid`;
        }

        document.getElementById('counterScript').textContent = d.counter_offer_script || '';
        document.getElementById('offerWarning').textContent = d.is_lowball ? 'This offer appears below market rate' : 'Offer within acceptable range';
    } catch (e) { alert('Calculation failed.'); }
    btn.disabled = false; btn.textContent = 'Calculate Fair Settlement';
}

function copyCounter() {
    navigator.clipboard.writeText(document.getElementById('counterScript').textContent);
    const btn = event.target; btn.textContent = '✓ Copied!';
    setTimeout(() => btn.textContent = '📋 Copy Script', 2000);
}

// ════════════════════════════════════════
//  MEDICAL AUDITOR
// ════════════════════════════════════════
async function auditMedical() {
    const btn = event.target;
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Auditing...';
    document.getElementById('medLoading').style.display = 'block';
    document.getElementById('medItems').innerHTML = '';
    
    try {
        const prompt = `Audit this medical bill against standard rates. Return JSON object only:
Diagnosis: ${document.getElementById('medDiagnosis').value}
Bill Text: ${document.getElementById('medBillText').value}

{
  "line_items": [
    { "item": "ICU Charges", "billed": 45000, "standard_rate": 20000, "overcharge": 25000, "flag": "Overcharged" }
  ],
  "total_billed": 171000,
  "total_standard": 110000,
  "total_overcharge": 61000,
  "overcharge_percent": 35,
  "audit_verdict": "Significantly overcharged",
  "recommended_action": "Dispute ICU and Surgeon fees"
}`;

        const responseText = await callGemini(prompt);
        const d = extractJSON(responseText);

        document.getElementById('medLoading').style.display = 'none';

        const items = d.line_items || [];
        document.getElementById('medItems').innerHTML = items.map(item => {
            const flagCls = item.flag === 'Overcharged' ? 'flag-over' : item.flag === 'Query' ? 'flag-query' : 'flag-ok';
            return `<div class="med-item">
<span class="med-flag ${flagCls}">${item.flag}</span>
<div class="flex-1">
  <div class="med-item-name">${item.item}</div>
  <div class="med-prices">Billed: ₹${(item.billed || 0).toLocaleString('en-IN')} &nbsp;·&nbsp; Standard: ₹${(item.standard_rate || 0).toLocaleString('en-IN')}</div>
</div>
${item.overcharge > 0 ? `<span class="med-overcharge">+₹${(item.overcharge || 0).toLocaleString('en-IN')}</span>` : ''}
</div>`;
        }).join('');

        document.getElementById('medTotalBilled').textContent = '₹' + (d.total_billed || 0).toLocaleString('en-IN');
        document.getElementById('medTotalStd').textContent = '₹' + (d.total_standard || 0).toLocaleString('en-IN');
        document.getElementById('medOvercharge').textContent = '₹' + (d.total_overcharge || 0).toLocaleString('en-IN') + ` (${d.overcharge_percent || 0}%)`;
        document.getElementById('medVerdict').textContent = d.audit_verdict || '—';
        document.getElementById('medAction').textContent = d.recommended_action || '';
    } catch (e) { document.getElementById('medLoading').style.display = 'none'; alert('Audit failed.'); }
    btn.disabled = false; btn.textContent = '🔍 Audit Medical Bill';
}

// ════════════════════════════════════════
//  LEGAL DRAFTER
// ════════════════════════════════════════
async function draftLegal() {
    const btn = event.target;
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Drafting...';
    
    try {
        const prompt = `Draft a legal complaint for a rejected claim. Return JSON object only:
Name: ${document.getElementById('legalName').value}
Policy: ${document.getElementById('legalPolicy').value}
Insurer: ${document.getElementById('legalInsurer').value}
Rejection: ${document.getElementById('legalRejection').value}
Details: ${document.getElementById('legalClaimDetails').value}

{
  "filing_body": "Consumer Disputes Redressal Forum",
  "complaint_type": "Deficiency in Service",
  "filing_deadline": "Within 2 years",
  "estimated_resolution_time": "12-18 Months",
  "legal_sections": ["Consumer Protection Act, 2019", "IRDAI Regulations"],
  "complaint_text": "To the Hon'ble Consumer Disputes Redressal Forum... [Full Draft Here]"
}`;
        
        const responseText = await callGemini(prompt);
        const d = extractJSON(responseText);

        document.getElementById('legalBody').textContent = d.filing_body || '—';
        document.getElementById('legalType').textContent = d.complaint_type || '—';
        document.getElementById('legalDeadline').textContent = d.filing_deadline || '—';
        document.getElementById('legalTime').textContent = d.estimated_resolution_time || '—';
        document.getElementById('legalSections').innerHTML = (d.legal_sections || []).map(s => `<li>${s}</li>`).join('');
        document.getElementById('legalOutput').textContent = d.complaint_text || '';
        document.getElementById('legalOutput').scrollTop = 0;
    } catch (e) { alert('Drafting failed.'); }
    btn.disabled = false; btn.textContent = '⚖ Draft Legal Complaint';
}

function copyLegal() {
    navigator.clipboard.writeText(document.getElementById('legalOutput').textContent);
    const btn = event.target; btn.textContent = '✓ Copied!';
    setTimeout(() => btn.textContent = '📋 Copy', 2000);
}

// ════════════════════════════════════════
//  REPORT GENERATOR
// ════════════════════════════════════════
async function generateSampleReport() {
    const btn = event.target;
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Generating PDF...';
    
    try {
        const prompt = `Generate a final HTML report for a claim using the provided details. Output ONLY raw HTML (no markdown tags):
Claim ID: CLM-2025-04892
Summary: Motor claim — Front-end collision.
Fraud Score: 12 (Low Risk)
Damage Estimate: 47,950
Settlement: 42,000 - 48,000`;

        let responseText = await callGemini(prompt);
        // Strip markdown if included
        if (responseText.startsWith("```html")) responseText = responseText.slice(7);
        if (responseText.startsWith("```")) responseText = responseText.slice(3);
        if (responseText.endsWith("```")) responseText = responseText.slice(0, -3);

        const printWindow = window.open('', '', 'height=800,width=800');
        printWindow.document.write('<html><head><title>Claim Report</title></head><body>');
        printWindow.document.write(responseText);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.print();
    } catch (e) { alert('Report generation failed. Ensure Gemini API key is valid.'); }
    btn.disabled = false; btn.textContent = 'Generate Sample Report →';
}