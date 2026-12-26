/**
 * CODIV OS — Self-Hosted YouPI-PG Compatible Payment Server
 * Zero external dependencies (pure Node.js built-ins).
 *
 * Implements:
 *   GET  /health
 *   POST /api/v1/payments
 *   GET  /api/v1/payments/:id
 *   GET  /checkout/:id
 *   POST /api/v1/checkout/:id/utr
 *   POST /api/v1/checkout/:id/cancel
 *   GET  /admin
 *   GET  /api/v1/admin/payments           (Bearer ADMIN_TOKEN)
 *   POST /api/v1/admin/payments/:id/verify (Bearer ADMIN_TOKEN)
 */

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 7000);
const BIND_HOST = process.env.BIND_HOST || '0.0.0.0';
const UPI_ID = process.env.UPI_ID || '9798642195@fam';
const MERCHANT_NAME = process.env.MERCHANT_NAME || 'CODIV OS';
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
const SESSION_TTL_MINUTES = Number(process.env.SESSION_TTL_MINUTES || 30);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'payments.json');

// Ensure data directory exists & load persisted payments
fs.mkdirSync(DATA_DIR, { recursive: true });
let store = { payments: {}, idempotency: {} };
try {
    if (fs.existsSync(DATA_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        if (raw && typeof raw === 'object') {
            store.payments = raw.payments || {};
            store.idempotency = raw.idempotency || {};
        }
    }
} catch (err) {
    console.warn('[payment-server] Starting with empty store:', err.message);
}

function saveStore() {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch (err) {
        console.error('[payment-server] Failed to save store:', err.message);
    }
}

function escHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function setCors(req, res) {
    const origin = req.headers.origin || '';
    if (ALLOWED_ORIGINS.includes('*')) {
        res.setHeader('Access-Control-Allow-Origin', origin || '*');
    } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Merchant-Id, Idempotency-Key');
}

function sendJson(req, res, statusCode, payload) {
    setCors(req, res);
    res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 1024 * 64) {
                reject(new Error('Payload too large'));
                req.destroy();
            }
        });
        req.on('end', () => {
            if (!body.trim()) return resolve({});
            try {
                resolve(JSON.parse(body));
            } catch {
                reject(new Error('Invalid JSON body'));
            }
        });
        req.on('error', reject);
    });
}

function getBaseUrl(req) {
    if (PUBLIC_BASE_URL) return PUBLIC_BASE_URL;
    const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const host = req.headers['x-forwarded-host'] || req.headers.host || ('localhost:' + PORT);
    return `${proto}://${host}`;
}

function buildUpiUri(pa, pn, amount, orderId) {
    const am = Number(amount).toFixed(2);
    return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${encodeURIComponent(am)}&cu=INR&tn=${encodeURIComponent('CODIV-' + orderId)}`;
}

function checkExpiry(p) {
    if (!p) return null;
    if (['INITIATED', 'ACTIVE'].includes(p.status) && p.expiresAt && Date.now() > Date.parse(p.expiresAt)) {
        p.status = 'EXPIRED';
        p.updatedAt = new Date().toISOString();
        saveStore();
    }
    return p;
}

function isAdminAuthorized(req) {
    if (!ADMIN_TOKEN) return false;
    const auth = req.headers.authorization || '';
    const expected = 'Bearer ' + ADMIN_TOKEN;
    if (auth.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(expected));
}

function renderCheckoutHtml(p, baseUrl) {
    const upiUri = buildUpiUri(UPI_ID, MERCHANT_NAME, p.amount, p.orderId);
    const upiBase = upiUri.replace(/^upi:\/\/pay\?/, '');
    const gpayUri = 'tez://upi/pay?' + upiBase;
    const phonepeUri = 'phonepe://pay?' + upiBase;
    const paytmUri = 'paytmmp://pay?' + upiBase;
    const qrApiUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=' + encodeURIComponent(upiUri);
    const done = ['MANUAL_REVIEW', 'RECONCILED', 'SUCCESS'].includes(p.status);
    const closed = ['CANCELLED', 'EXPIRED', 'FAILED'].includes(p.status);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>UPI Checkout — ${escHtml(p.orderId)}</title>
<style>
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
  body{margin:0;padding:16px;background:#f4f1ea;color:#18181b;min-height:100vh;display:flex;align-items:center;justify-content:center}
  .card{width:100%;max-width:440px;background:#fff;border-radius:20px;padding:20px;border:1px solid #e5e7eb;box-shadow:0 16px 40px -12px rgba(0,0,0,.1)}
  .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
  .brand{font-weight:800;font-size:15px;letter-spacing:-.02em}
  .amt{font-size:28px;font-weight:800;color:#4c1d95;margin:2px 0}
  .meta{font-size:12px;color:#6b7280;font-family:monospace}
  .pill{font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:#ede9fe;color:#6d28d9;font-family:monospace}
  .pill.ok{background:#d1fae5;color:#047857}
  .pill.err{background:#fee2e2;color:#b91c1c}
  .qrbox{background:#f9fafb;border:1px solid #e5e7eb;border-radius:16px;padding:14px;text-align:center;margin:12px 0}
  .qrbox img{width:184px;height:184px;border-radius:10px;background:#fff;padding:6px}
  .upi-row{display:flex;justify-content:center;align-items:center;gap:8px;margin-top:8px;font-family:monospace;font-size:13px;font-weight:600}
  .copy{border:1px solid #d1d5db;background:#fff;border-radius:8px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600}
  .apps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}
  .app{display:block;text-align:center;padding:9px 8px;border-radius:10px;border:1px solid #e5e7eb;text-decoration:none;color:#18181b;font-size:12px;font-weight:700;background:#fff}
  .app:hover{border-color:#7c3aed;color:#7c3aed}
  .utr-box{margin-top:14px;padding-top:14px;border-top:1px dashed #e5e7eb}
  label{display:block;font-size:12px;font-weight:700;margin-bottom:6px}
  input{width:100%;padding:11px 12px;border-radius:10px;border:1.5px solid #d1d5db;font-size:14px;font-family:monospace}
  input:focus{outline:none;border-color:#7c3aed}
  .btn{width:100%;margin-top:10px;padding:12px;border-radius:999px;border:0;background:linear-gradient(135deg,#7c3aed,#4c1d95);color:#fff;font-size:14px;font-weight:700;cursor:pointer}
  .btn:disabled{opacity:.6;cursor:not-allowed}
  .msg{margin-top:10px;font-size:12px;padding:10px 12px;border-radius:10px;display:none}
  .msg.show{display:block}
  .msg.ok{background:#d1fae5;color:#065f46}
  .msg.err{background:#fee2e2;color:#991b1b}
  .note{font-size:11px;color:#6b7280;text-align:center;margin-top:10px;line-height:1.45}
</style>
</head>
<body>
<div class="card">
  <div class="top">
    <div>
      <div class="brand">${escHtml(MERCHANT_NAME)} &bull; UPI</div>
      <div class="meta">${escHtml(p.orderId)}</div>
    </div>
    <span class="pill ${done ? 'ok' : closed ? 'err' : ''}" id="statusPill">${escHtml(p.status)}</span>
  </div>
  <div class="amt">&#8377;${escHtml(Number(p.amount).toLocaleString('en-IN'))}</div>
  ${done ? `
    <div class="msg ok show" style="margin-top:14px;font-size:13px;line-height:1.5">
      <strong>UTR submitted!</strong><br>
      Reference: <code>${escHtml(p.utr || 'Recorded')}</code><br>
      Status: <strong>${escHtml(p.status)}</strong>. Our team verifies this against bank records before final approval.
    </div>
  ` : closed ? `
    <div class="msg err show" style="margin-top:14px;font-size:13px">
      This payment session is <strong>${escHtml(p.status)}</strong>. Please start a new session to pay.
    </div>
  ` : `
    <div class="qrbox">
      <img src="${escHtml(qrApiUrl)}" alt="UPI QR Code">
      <div class="upi-row">
        <span id="upiVal">${escHtml(UPI_ID)}</span>
        <button type="button" class="copy" onclick="navigator.clipboard&&navigator.clipboard.writeText('${escHtml(UPI_ID)}');this.textContent='Copied!'">Copy</button>
      </div>
    </div>
    <div class="apps">
      <a class="app" href="${escHtml(gpayUri)}">Google Pay</a>
      <a class="app" href="${escHtml(phonepeUri)}">PhonePe</a>
      <a class="app" href="${escHtml(paytmUri)}">Paytm</a>
      <a class="app" href="${escHtml(upiUri)}">Any UPI App</a>
    </div>
    <form class="utr-box" id="utrForm">
      <label for="utrInput">Paid? Enter 12-digit UPI UTR / Ref No.</label>
      <input id="utrInput" type="text" placeholder="e.g. 423198765432" minlength="6" maxlength="32" required>
      <button type="submit" class="btn" id="submitBtn">Submit UTR for Verification</button>
      <div id="msgBox" class="msg"></div>
    </form>
    <div class="note">Do not close this window until you submit your UTR. Final order confirmation happens after bank verification.</div>
  `}
</div>
<script>
const form = document.getElementById('utrForm');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submitBtn');
    const msg = document.getElementById('msgBox');
    const utr = document.getElementById('utrInput').value.trim();
    btn.disabled = true; btn.textContent = 'Submitting...';
    msg.className = 'msg';
    try {
      const res = await fetch(${JSON.stringify(baseUrl + '/api/v1/checkout/' + p.paymentId + '/utr')}, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ utr })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit UTR');
      document.getElementById('statusPill').textContent = data.status;
      document.getElementById('statusPill').className = 'pill ok';
      msg.textContent = 'UTR recorded (' + utr + '). Awaiting admin bank verification!';
      msg.className = 'msg ok show';
      btn.textContent = 'Submitted';
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'msg err show';
      btn.disabled = false; btn.textContent = 'Submit UTR for Verification';
    }
  });
}
</script>
</body>
</html>`;
}

function renderAdminHtml() {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>CODIV Payment Server — Admin</title>
<style>
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
  body{margin:0;padding:24px;background:#f4f1ea;color:#18181b}
  .wrap{max-width:960px;margin:0 auto}
  h1{margin:0 0 6px;font-size:24px}
  .sub{color:#6b7280;font-size:13px;margin-bottom:18px}
  .bar{display:flex;gap:8px;margin-bottom:16px}
  input{flex:1;padding:10px 12px;border-radius:10px;border:1px solid #d1d5db;font-size:14px}
  button{padding:10px 16px;border-radius:10px;border:0;background:#18181b;color:#fff;font-weight:700;cursor:pointer}
  button.ok{background:#059669}
  button.bad{background:#dc2626}
  table{width:100%;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb}
  th,td{padding:12px;text-align:left;border-bottom:1px solid #f3f4f6;font-size:13px}
  th{background:#f9fafb;font-size:11px;text-transform:uppercase;color:#6b7280}
  code{font-family:monospace;font-size:12px}
</style>
</head>
<body>
<div class="wrap">
  <h1>CODIV Payment Server — Admin</h1>
  <div class="sub">Receiving UPI: <code>${escHtml(UPI_ID)}</code> &bull; Enter your <code>ADMIN_TOKEN</code> to review UTRs and reconcile payments.</div>
  <div class="bar">
    <input id="tok" type="password" placeholder="ADMIN_TOKEN">
    <button onclick="load()">Load Payments</button>
  </div>
  <div id="out"></div>
</div>
<script>
async function load(){
  const t = document.getElementById('tok').value.trim();
  const out = document.getElementById('out');
  const res = await fetch('/api/v1/admin/payments',{headers:{Authorization:'Bearer '+t}});
  const data = await res.json();
  if(!res.ok){out.innerHTML='<p style="color:#b91c1c">'+(data.error||'Unauthorized')+'</p>';return;}
  if(!data.payments.length){out.innerHTML='<p>No payment sessions yet.</p>';return;}
  out.innerHTML='<table><tr><th>Order</th><th>Amount</th><th>Status</th><th>UTR</th><th>Actions</th></tr>' +
    data.payments.map(p=>'<tr><td><code>'+p.orderId+'</code><br><small>'+p.paymentId.slice(0,8)+'</small></td><td>&#8377;'+p.amount+'</td><td><strong>'+p.status+'</strong></td><td><code>'+(p.utr||'—')+'</code></td><td>'+
    '<button class="ok" onclick="act(\\''+p.paymentId+'\\',\\'RECONCILED\\')">Reconcile</button> '+
    '<button class="bad" onclick="act(\\''+p.paymentId+'\\',\\'FAILED\\')">Reject</button></td></tr>').join('') + '</table>';
}
async function act(id,status){
  const t = document.getElementById('tok').value.trim();
  await fetch('/api/v1/admin/payments/'+encodeURIComponent(id)+'/verify',{
    method:'POST',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},
    body:JSON.stringify({status})
  });
  load();
}
</script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';

    if (req.method === 'OPTIONS') {
        setCors(req, res);
        res.writeHead(204);
        return res.end();
    }

    // Health check
    if (req.method === 'GET' && pathname === '/health') {
        return sendJson(req, res, 200, {
            ok: true,
            service: 'codiv-payment-server',
            upiId: UPI_ID,
            merchantName: MERCHANT_NAME,
            totalSessions: Object.keys(store.payments).length,
            uptimeSec: Math.round(process.uptime())
        });
    }

    // Create payment session: POST /api/v1/payments
    if (req.method === 'POST' && pathname === '/api/v1/payments') {
        try {
            const body = await readJsonBody(req);
            const idemKey = req.headers['idempotency-key'] ? String(req.headers['idempotency-key']).trim() : '';
            if (idemKey && store.idempotency[idemKey]) {
                const existing = checkExpiry(store.payments[store.idempotency[idemKey]]);
                if (existing && !['EXPIRED', 'CANCELLED', 'FAILED'].includes(existing.status)) {
                    return sendJson(req, res, 200, existing);
                }
            }

            const orderId = String(body.orderId || '').trim();
            const amountNum = Number(body.amount);
            if (!orderId || !Number.isFinite(amountNum) || amountNum <= 0) {
                return sendJson(req, res, 400, { error: 'orderId and positive amount are required.' });
            }

            const paymentId = crypto.randomUUID();
            const amount = amountNum.toFixed(2);
            const amountPaise = String(Math.round(amountNum * 100));
            const baseUrl = getBaseUrl(req);
            const now = new Date().toISOString();
            const expiresAt = new Date(Date.now() + SESSION_TTL_MINUTES * 60 * 1000).toISOString();

            const session = {
                paymentId,
                orderId,
                amount,
                amountPaise,
                currency: String(body.currency || 'INR').toUpperCase(),
                status: 'ACTIVE',
                method: 'MANUAL_UPI',
                upiId: UPI_ID,
                utr: null,
                customer: body.customer || {},
                description: body.description || ('Payment for ' + orderId),
                returnUrl: body.returnUrl || '',
                metadata: body.metadata || {},
                queuePosition: 0,
                checkoutUrl: `${baseUrl}/checkout/${paymentId}`,
                createdAt: now,
                updatedAt: now,
                expiresAt
            };

            store.payments[paymentId] = session;
            if (idemKey) store.idempotency[idemKey] = paymentId;
            saveStore();

            return sendJson(req, res, 201, session);
        } catch (err) {
            return sendJson(req, res, 400, { error: err.message });
        }
    }

    // Get payment status: GET /api/v1/payments/:id
    const statusMatch = pathname.match(/^\/api\/v1\/payments\/([^/]+)$/);
    if (req.method === 'GET' && statusMatch) {
        const p = checkExpiry(store.payments[decodeURIComponent(statusMatch[1])]);
        if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
        return sendJson(req, res, 200, p);
    }

    // Submit UTR: POST /api/v1/checkout/:id/utr
    const utrMatch = pathname.match(/^\/api\/v1\/checkout\/([^/]+)\/utr$/);
    if (req.method === 'POST' && utrMatch) {
        try {
            const p = checkExpiry(store.payments[decodeURIComponent(utrMatch[1])]);
            if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
            if (['CANCELLED', 'EXPIRED', 'FAILED'].includes(p.status)) {
                return sendJson(req, res, 409, { error: 'Session is closed (' + p.status + ').' });
            }
            const body = await readJsonBody(req);
            const utr = String(body.utr || '').trim().replace(/\s+/g, '');
            if (!/^[A-Za-z0-9]{6,32}$/.test(utr)) {
                return sendJson(req, res, 400, { error: 'Enter a valid alphanumeric UTR (6–32 chars).' });
            }
            p.utr = utr;
            p.status = 'MANUAL_REVIEW';
            p.utrSubmittedAt = new Date().toISOString();
            p.updatedAt = p.utrSubmittedAt;
            saveStore();
            return sendJson(req, res, 200, { success: true, paymentId: p.paymentId, status: p.status, utr: p.utr });
        } catch (err) {
            return sendJson(req, res, 400, { error: err.message });
        }
    }

    // Cancel session: POST /api/v1/checkout/:id/cancel
    const cancelMatch = pathname.match(/^\/api\/v1\/checkout\/([^/]+)\/cancel$/);
    if (req.method === 'POST' && cancelMatch) {
        const p = checkExpiry(store.payments[decodeURIComponent(cancelMatch[1])]);
        if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
        if (!['RECONCILED', 'SUCCESS'].includes(p.status)) {
            p.status = 'CANCELLED';
            p.updatedAt = new Date().toISOString();
            saveStore();
        }
        return sendJson(req, res, 200, { success: true, status: p.status });
    }

    // Hosted Checkout Page: GET /checkout/:id
    const checkoutMatch = pathname.match(/^\/checkout\/([^/]+)$/);
    if (req.method === 'GET' && checkoutMatch) {
        const p = checkExpiry(store.payments[decodeURIComponent(checkoutMatch[1])]);
        if (!p) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Payment session not found.');
        }
        const frameAncestors = ALLOWED_ORIGINS.includes('*') ? '*' : "'self' " + ALLOWED_ORIGINS.join(' ');
        res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': `frame-ancestors ${frameAncestors};`
        });
        return res.end(renderCheckoutHtml(p, getBaseUrl(req)));
    }

    // Admin UI: GET /admin
    if (req.method === 'GET' && pathname === '/admin') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(renderAdminHtml());
    }

    // Admin List Payments: GET /api/v1/admin/payments
    if (req.method === 'GET' && pathname === '/api/v1/admin/payments') {
        if (!isAdminAuthorized(req)) {
            return sendJson(req, res, 401, { error: ADMIN_TOKEN ? 'Invalid ADMIN_TOKEN' : 'ADMIN_TOKEN not configured on server' });
        }
        const list = Object.values(store.payments)
            .map(checkExpiry)
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        return sendJson(req, res, 200, { payments: list });
    }

    // Admin Verify/Reject Payment: POST /api/v1/admin/payments/:id/verify
    const verifyMatch = pathname.match(/^\/api\/v1\/admin\/payments\/([^/]+)\/verify$/);
    if (req.method === 'POST' && verifyMatch) {
        if (!isAdminAuthorized(req)) {
            return sendJson(req, res, 401, { error: ADMIN_TOKEN ? 'Invalid ADMIN_TOKEN' : 'ADMIN_TOKEN not configured on server' });
        }
        try {
            const p = checkExpiry(store.payments[decodeURIComponent(verifyMatch[1])]);
            if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
            const body = await readJsonBody(req);
            const nextStatus = String(body.status || '').toUpperCase();
            if (!['RECONCILED', 'FAILED', 'UNDER_INVESTIGATION'].includes(nextStatus)) {
                return sendJson(req, res, 400, { error: 'Status must be RECONCILED, FAILED, or UNDER_INVESTIGATION.' });
            }
            p.status = nextStatus;
            if (nextStatus === 'RECONCILED') p.completedAt = new Date().toISOString();
            p.updatedAt = new Date().toISOString();
            saveStore();
            return sendJson(req, res, 200, { success: true, payment: p });
        } catch (err) {
            return sendJson(req, res, 400, { error: err.message });
        }
    }

    // Root info
    if (req.method === 'GET' && pathname === '/') {
        return sendJson(req, res, 200, {
            service: 'CODIV YouPI-PG Compatible Payment Server',
            upiId: UPI_ID,
            endpoints: ['/health', '/api/v1/payments', '/api/v1/payments/:id', '/checkout/:id', '/admin']
        });
    }

    return sendJson(req, res, 404, { error: 'Not found' });
});

server.listen(PORT, BIND_HOST, () => {
    console.log(`[codiv-payment-server] Running on http://${BIND_HOST}:${PORT} (UPI: ${UPI_ID})`);
});
