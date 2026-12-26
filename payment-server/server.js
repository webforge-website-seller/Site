/**
 * CODIV OS — Official PayQ (https://payq.cc/api) Backend Payment Server
 * Zero external dependencies (pure Node.js built-ins).
 *
 * Implements exact PayQ merchant API documentation:
 *   - POST https://payq.cc/api/create-order        (application/x-www-form-urlencoded)
 *   - POST https://payq.cc/api/check-order-status  (application/x-www-form-urlencoded)
 *   - Webhook POST receiver (application/x-www-form-urlencoded) on BOTH / and /api/v1/payq/webhook
 *   - HMAC-SHA256 signature verification (PAYQ_WEBHOOK_SECRET) + /check-order-status verification fallback
 *
 * Secrets stay STRICTLY in Render Environment Variables — NEVER in frontend JS or git!
 */

const http = require('http');
const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 7000);
const BIND_HOST = process.env.BIND_HOST || '0.0.0.0';
const PAYQ_USER_TOKEN = (process.env.PAYQ_USER_TOKEN || process.env.PAYQ_API_KEY || '').trim();
const PAYQ_WEBHOOK_SECRET = (process.env.PAYQ_WEBHOOK_SECRET || '').trim();
const PAYQ_API_BASE = (process.env.PAYQ_API_BASE || 'https://payq.cc/api').replace(/\/+$/, '');
const DEFAULT_CUSTOMER_MOBILE = (process.env.DEFAULT_CUSTOMER_MOBILE || '9798642195').replace(/\D/g, '').slice(-10) || '9798642195';
const MERCHANT_NAME = process.env.MERCHANT_NAME || 'CODIV OS';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
const SITE_RETURN_URL = (process.env.SITE_RETURN_URL || 'https://codiv.codiv.workers.dev/').trim();
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const SESSION_TTL_MS = 30 * 60 * 1000; // PayQ 30-minute order timeout

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'payments.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
let store = { payments: {}, byOrderId: {}, webhooks: [], compliance: [] };
try {
    if (fs.existsSync(DATA_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        if (raw && typeof raw === 'object') {
            store.payments = raw.payments || {};
            store.byOrderId = raw.byOrderId || {};
            store.webhooks = Array.isArray(raw.webhooks) ? raw.webhooks.slice(-50) : [];
            store.compliance = Array.isArray(raw.compliance) ? raw.compliance.slice(-500) : [];
        }
    }
} catch (err) {
    console.warn('[payq-server] Starting with empty store:', err.message);
}

function saveStore() {
    try {
        if (store.webhooks.length > 50) store.webhooks = store.webhooks.slice(-50);
        if (store.compliance.length > 500) store.compliance = store.compliance.slice(-500);
        fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch (err) {
        console.error('[payq-server] Failed to save store:', err.message);
    }
}

/* ── 18+ AGE VERIFICATION & RATE LIMITING ── */
const TERMS_VERSION = '1.0';
const UNDERAGE_MESSAGE = 'Sorry, you must be at least 18 years old to create a CODIV account. Registration is currently unavailable for users under 18.';
const _authRateBuckets = new Map();

function checkAuthRateLimit(ip) {
    const now = Date.now();
    const windowMs = 10 * 60 * 1000;
    const maxReq = 20;
    const entry = _authRateBuckets.get(ip) || { count: 0, resetAt: now + windowMs };
    if (now > entry.resetAt) {
        entry.count = 0;
        entry.resetAt = now + windowMs;
    }
    entry.count += 1;
    _authRateBuckets.set(ip, entry);
    return entry.count <= maxReq;
}

function validateDobServer(dobStr) {
    if (typeof dobStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr.trim())) {
        return { ok: false, code: 'INVALID_DOB', status: 400, error: 'Please enter a valid date of birth (YYYY-MM-DD).' };
    }
    const clean = dobStr.trim();
    const [y, m, d] = clean.split('-').map(Number);
    if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) {
        return { ok: false, code: 'INVALID_DOB', status: 400, error: 'Please enter a valid date of birth.' };
    }
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== (m - 1) || dt.getUTCDate() !== d) {
        return { ok: false, code: 'INVALID_DOB', status: 400, error: 'Please enter a valid calendar date of birth.' };
    }
    const now = new Date();
    const ny = now.getUTCFullYear();
    const nm = now.getUTCMonth() + 1;
    const nd = now.getUTCDate();
    if (y > ny || (y === ny && m > nm) || (y === ny && m === nm && d > nd)) {
        return { ok: false, code: 'FUTURE_DOB', status: 400, error: 'Date of birth cannot be in the future.' };
    }
    let age = ny - y;
    if (nm < m || (nm === m && nd < d)) age -= 1;
    if (age < 18) {
        return { ok: false, code: 'UNDERAGE', status: 403, error: UNDERAGE_MESSAGE };
    }
    return { ok: true, dob: clean, age };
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

function readRawBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 1024 * 256) {
                reject(new Error('Payload too large'));
                req.destroy();
            }
        });
        req.on('end', () => resolve(body));
        req.on('error', reject);
    });
}

function parseFormOrJson(raw, contentType) {
    const ct = String(contentType || '').toLowerCase();
    if (!raw || !raw.trim()) return {};
    if (ct.includes('application/json') || raw.trim().startsWith('{')) {
        try { return JSON.parse(raw); } catch { /* fall through */ }
    }
    const params = new URLSearchParams(raw);
    const obj = {};
    for (const [k, v] of params.entries()) obj[k] = v;
    return obj;
}

function phpHttpBuildQuery(obj) {
    // Match PHP's http_build_query encoding for HMAC-SHA256 verification
    return Object.keys(obj)
        .map(k => encodeURIComponent(k).replace(/%20/g, '+') + '=' + encodeURIComponent(obj[k]).replace(/%20/g, '+'))
        .join('&');
}

function callPayqForm(endpointPath, paramsObj) {
    return new Promise((resolve, reject) => {
        const target = new URL(PAYQ_API_BASE + endpointPath);
        const bodyStr = new URLSearchParams(paramsObj).toString();
        const options = {
            method: 'POST',
            hostname: target.hostname,
            port: target.port || (target.protocol === 'https:' ? 443 : 80),
            path: target.pathname + target.search,
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': Buffer.byteLength(bodyStr),
                'User-Agent': 'CODIV-PayQ-Server/2.0'
            },
            timeout: 15000
        };
        const transport = target.protocol === 'https:' ? https : http;
        const req = transport.request(options, res => {
            let raw = '';
            res.on('data', c => { raw += c; });
            res.on('end', () => {
                let parsed = {};
                try { parsed = JSON.parse(raw || '{}'); } catch { parsed = { raw }; }
                resolve({ status: res.statusCode || 500, data: parsed });
            });
        });
        req.on('timeout', () => req.destroy(new Error('PayQ API timed out')));
        req.on('error', reject);
        req.write(bodyStr);
        req.end();
    });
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

async function verifyStatusWithPayq(p) {
    if (!PAYQ_USER_TOKEN || !p || !p.payqOrderId) return p;
    // Throttle status checks to max once every 6 seconds per order (respects 60 req/min limit)
    if (p.lastCheckedAt && (Date.now() - Date.parse(p.lastCheckedAt)) < 6000) return p;
    p.lastCheckedAt = new Date().toISOString();
    try {
        const resp = await callPayqForm('/check-order-status', {
            user_token: PAYQ_USER_TOKEN,
            order_id: p.payqOrderId
        });
        const d = resp.data || {};
        const topStatus = String(d.status || '').toUpperCase();
        const inner = d.result || {};
        const txnStatus = String(inner.txnStatus || inner.status || '').toUpperCase();
        if (inner.utr) p.utr = String(inner.utr);
        p.payqRawStatus = topStatus || txnStatus;
        if (topStatus === 'COMPLETED' || txnStatus === 'COMPLETED' || txnStatus === 'SUCCESS') {
            p.status = 'RECONCILED';
            p.completedAt = p.completedAt || new Date().toISOString();
        } else if (topStatus === 'FAILURE' || txnStatus === 'FAILED') {
            p.status = 'FAILED';
        }
        p.updatedAt = new Date().toISOString();
        saveStore();
    } catch (err) {
        console.warn('[payq-status-check] Failed:', err.message);
    }
    return p;
}

function renderAdminHtml() {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>CODIV PayQ Server — Admin</title>
<style>
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
  body{margin:0;padding:24px;background:#f4f1ea;color:#18181b}
  .wrap{max-width:980px;margin:0 auto}
  h1{margin:0 0 6px;font-size:24px}
  .sub{color:#6b7280;font-size:13px;margin-bottom:18px}
  .bar{display:flex;gap:8px;margin-bottom:16px}
  input{flex:1;padding:10px 12px;border-radius:10px;border:1px solid #d1d5db;font-size:14px}
  button{padding:10px 16px;border-radius:10px;border:0;background:#18181b;color:#fff;font-weight:700;cursor:pointer}
  button.ok{background:#059669}
  button.bad{background:#dc2626}
  table{width:100%;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;margin-bottom:20px}
  th,td{padding:12px;text-align:left;border-bottom:1px solid #f3f4f6;font-size:13px}
  th{background:#f9fafb;font-size:11px;text-transform:uppercase;color:#6b7280}
  code{font-family:monospace;font-size:12px}
</style>
</head>
<body>
<div class="wrap">
  <h1>CODIV PayQ Server — Admin</h1>
  <div class="sub">
    API Token (<code>PAYQ_USER_TOKEN</code>): <strong>${PAYQ_USER_TOKEN ? 'CONFIGURED' : 'MISSING'}</strong> &bull;
    Webhook Secret (<code>PAYQ_WEBHOOK_SECRET</code>): <strong>${PAYQ_WEBHOOK_SECRET ? 'CONFIGURED' : 'FALLBACK TO /check-order-status'}</strong>
  </div>
  <div class="bar">
    <input id="tok" type="password" placeholder="ADMIN_TOKEN">
    <button onclick="load()">Load Payments &amp; Webhooks</button>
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
  let html = '<h3>Payments</h3>';
  if(!data.payments.length){html+='<p>No payment sessions yet.</p>';}
  else {
    html+='<table><tr><th>Order ID</th><th>Amount</th><th>Status</th><th>UTR</th><th>Actions</th></tr>' +
      data.payments.map(p=>'<tr><td><code>'+p.payqOrderId+'</code><br><small>'+p.orderId+'</small></td><td>&#8377;'+p.amount+'</td><td><strong>'+p.status+'</strong></td><td><code>'+(p.utr||'—')+'</code></td><td>'+
      '<button class="ok" onclick="act(\\''+p.paymentId+'\\',\\'RECONCILED\\')">Mark Paid</button> '+
      '<button class="bad" onclick="act(\\''+p.paymentId+'\\',\\'FAILED\\')">Reject</button></td></tr>').join('') + '</table>';
  }
  html += '<h3>Recent PayQ Webhooks</h3>';
  if(!data.webhooks || !data.webhooks.length){html+='<p>No webhooks received yet.</p>';}
  else {
    html+='<table><tr><th>Time</th><th>Order</th><th>Status</th><th>UTR</th><th>Verified</th></tr>' +
      data.webhooks.slice().reverse().map(w=>'<tr><td>'+w.receivedAt+'</td><td><code>'+(w.orderId||'—')+'</code></td><td>'+(w.status||'—')+'</td><td><code>'+(w.utr||'—')+'</code></td><td>'+(w.verified?'YES':'NO')+'</td></tr>').join('') + '</table>';
  }
  out.innerHTML = html;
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
            service: 'codiv-payq-server',
            apiBase: PAYQ_API_BASE,
            payqConfigured: Boolean(PAYQ_USER_TOKEN),
            webhookSecretConfigured: Boolean(PAYQ_WEBHOOK_SECRET),
            merchantName: MERCHANT_NAME,
            totalSessions: Object.keys(store.payments).length,
            webhooksReceived: store.webhooks.length,
            uptimeSec: Math.round(process.uptime())
        });
    }

    // Mandatory 18+ Age Verification & Terms Acceptance Gate
    if (req.method === 'POST' && pathname === '/api/v1/auth/verify-registration') {
        const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
        if (!checkAuthRateLimit(clientIp)) {
            return sendJson(req, res, 429, { ok: false, code: 'RATE_LIMITED', error: 'Too many verification attempts. Please try again in a few minutes.' });
        }
        try {
            const rawBody = await readRawBody(req);
            const body = parseFormOrJson(rawBody, req.headers['content-type']);
            const email = String(body.email || '').trim().toLowerCase();

            // Strictly ignore any client-supplied age field — compute solely from DOB using UTC server clock
            if (!body.dob) {
                return sendJson(req, res, 400, { ok: false, code: 'MISSING_DOB', error: 'Date of Birth is required to create a CODIV account.' });
            }
            const dobCheck = validateDobServer(String(body.dob));
            if (!dobCheck.ok) {
                return sendJson(req, res, dobCheck.status, { ok: false, code: dobCheck.code, error: dobCheck.error });
            }

            if (body.acceptedTerms !== true && body.acceptedTerms !== 'true') {
                return sendJson(req, res, 400, { ok: false, code: 'TERMS_REQUIRED', error: "You must read and agree to CODIV's Terms & Conditions to register." });
            }
            if (body.confirmedAge18 !== true && body.confirmedAge18 !== 'true') {
                return sendJson(req, res, 400, { ok: false, code: 'AGE_CONFIRM_REQUIRED', error: 'You must confirm that you are at least 18 years old to register.' });
            }

            const acceptedAt = new Date().toISOString();
            const verificationToken = crypto
                .createHash('sha256')
                .update(`${email}|${dobCheck.dob}|${TERMS_VERSION}|${acceptedAt}`)
                .digest('hex')
                .slice(0, 32);

            // Data minimization: store only hashed references server-side (never raw DOB exposed)
            store.compliance.push({
                emailHash: email ? crypto.createHash('sha256').update(email).digest('hex').slice(0, 16) : null,
                dobHash: crypto.createHash('sha256').update(dobCheck.dob).digest('hex').slice(0, 16),
                ageVerified18: true,
                termsVersion: TERMS_VERSION,
                acceptedAt,
                verificationToken
            });
            saveStore();

            return sendJson(req, res, 200, {
                ok: true,
                ageVerified: true,
                termsVersion: TERMS_VERSION,
                acceptedAt,
                verificationToken
            });
        } catch (err) {
            return sendJson(req, res, 400, { ok: false, code: 'BAD_REQUEST', error: err.message });
        }
    }

    // PayQ Webhook Receiver: accepts POST / AND POST /api/v1/payq/webhook
    if (req.method === 'POST' && (pathname === '/api/v1/payq/webhook' || pathname === '/payq/webhook' || pathname === '/webhook' || pathname === '/')) {
        try {
            const rawBody = await readRawBody(req);
            const data = parseFormOrJson(rawBody, req.headers['content-type']);
            const receivedHash = String(data.hash || '').trim();
            const unsigned = Object.assign({}, data);
            delete unsigned.hash;

            let verified = false;
            if (PAYQ_WEBHOOK_SECRET && receivedHash) {
                const expectedHash = crypto
                    .createHmac('sha256', PAYQ_WEBHOOK_SECRET)
                    .update(phpHttpBuildQuery(unsigned))
                    .digest('hex');
                if (expectedHash.length === receivedHash.length &&
                    crypto.timingSafeEqual(Buffer.from(expectedHash, 'utf8'), Buffer.from(receivedHash, 'utf8'))) {
                    verified = true;
                } else {
                    store.webhooks.push({
                        receivedAt: new Date().toISOString(),
                        orderId: data.order_id || null,
                        status: 'INVALID_SIGNATURE',
                        utr: data.utr || null,
                        verified: false
                    });
                    saveStore();
                    return sendJson(req, res, 401, { status: 'invalid_signature' });
                }
            }

            const orderId = String(data.order_id || data.orderId || '').trim();
            const status = String(data.status || '').trim().toUpperCase();
            const utr = String(data.utr || '').trim();

            store.webhooks.push({
                receivedAt: new Date().toISOString(),
                orderId: orderId || null,
                status: status || null,
                utr: utr || null,
                verified
            });

            const paymentId = orderId ? store.byOrderId[orderId] : null;
            const p = paymentId ? store.payments[paymentId] : null;
            if (p) {
                if (verified) {
                    if (utr) p.utr = utr;
                    if (status === 'SUCCESS' || status === 'COMPLETED') {
                        p.status = 'RECONCILED';
                        p.completedAt = new Date().toISOString();
                    } else if (status === 'FAILURE' || status === 'FAILED') {
                        p.status = 'FAILED';
                    }
                    p.updatedAt = new Date().toISOString();
                } else {
                    // No PAYQ_WEBHOOK_SECRET set yet: never trust raw webhook alone — confirm directly via PayQ API!
                    p.lastCheckedAt = null;
                    await verifyStatusWithPayq(p);
                }
            }

            saveStore();
            return sendJson(req, res, 200, { status: 'success' });
        } catch (err) {
            return sendJson(req, res, 400, { status: 'error', error: err.message });
        }
    }

    // Create PayQ Order: POST /api/v1/payments
    if (req.method === 'POST' && pathname === '/api/v1/payments') {
        try {
            const rawBody = await readRawBody(req);
            const body = parseFormOrJson(rawBody, req.headers['content-type']);

            if (!PAYQ_USER_TOKEN) {
                return sendJson(req, res, 503, { error: 'PAYQ_USER_TOKEN is not set in Render Environment Variables.' });
            }

            const refOrderId = String(body.orderId || ('ORD_' + Date.now())).trim();
            const amountNum = Number(body.amount);
            if (!Number.isFinite(amountNum) || amountNum < 1) {
                return sendJson(req, res, 400, { error: 'Amount must be at least ₹1.00.' });
            }

            // Always generate unique PayQ order_id to avoid "Order_id Already Exist"
            const safeSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
            const payqOrderId = `ORD_${Date.now()}_${safeSuffix}`;

            const rawMobile = String((body.customer && body.customer.phoneNumber) || body.customer_mobile || DEFAULT_CUSTOMER_MOBILE).replace(/\D/g, '');
            const customerMobile = rawMobile.length >= 10 ? rawMobile.slice(-10) : DEFAULT_CUSTOMER_MOBILE;
            const redirectUrl = String(body.returnUrl || SITE_RETURN_URL).trim();

            const payqResp = await callPayqForm('/create-order', {
                customer_mobile: customerMobile,
                user_token: PAYQ_USER_TOKEN,
                amount: amountNum.toFixed(2),
                order_id: payqOrderId,
                redirect_url: redirectUrl,
                remark1: String(body.description || refOrderId).slice(0, 80),
                remark2: String((body.customer && body.customer.email) || '').slice(0, 80)
            });

            const pData = payqResp.data || {};
            const paymentUrl = pData.result && pData.result.payment_url;
            if (!pData.status || !paymentUrl) {
                console.error('[payq-create-order] Error:', payqResp.status, pData);
                return sendJson(req, res, payqResp.status === 429 ? 429 : 502, {
                    error: pData.message || 'PayQ failed to create order.'
                });
            }

            const paymentId = crypto.randomUUID();
            const now = new Date().toISOString();
            const session = {
                paymentId,
                orderId: refOrderId,
                payqOrderId: pData.result.orderId || payqOrderId,
                amount: amountNum.toFixed(2),
                amountPaise: String(Math.round(amountNum * 100)),
                currency: 'INR',
                status: 'ACTIVE',
                gateway: 'PayQ',
                utr: null,
                checkoutUrl: paymentUrl,
                customer: body.customer || {},
                description: body.description || refOrderId,
                metadata: body.metadata || {},
                createdAt: now,
                updatedAt: now,
                expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString()
            };

            store.payments[paymentId] = session;
            store.byOrderId[session.payqOrderId] = paymentId;
            store.byOrderId[refOrderId] = paymentId;
            saveStore();

            return sendJson(req, res, 201, session);
        } catch (err) {
            return sendJson(req, res, 500, { error: err.message });
        }
    }

    // Check payment status: GET /api/v1/payments/:id (auto-polls PayQ /check-order-status as fallback!)
    const statusMatch = pathname.match(/^\/api\/v1\/payments\/([^/]+)$/);
    if (req.method === 'GET' && statusMatch) {
        let p = checkExpiry(store.payments[decodeURIComponent(statusMatch[1])]);
        if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
        if (['INITIATED', 'ACTIVE'].includes(p.status)) {
            p = await verifyStatusWithPayq(p);
        }
        return sendJson(req, res, 200, p);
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

    // Admin UI
    if (req.method === 'GET' && pathname === '/admin') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(renderAdminHtml());
    }

    // Public Legal Center Document Registry (drafts remain published: false until owner approval)
    if (req.method === 'GET' && pathname === '/api/v1/legal/documents') {
        return sendJson(req, res, 200, {
            documents: [
                { id: 'terms', type: 'terms_and_conditions', version: TERMS_VERSION, path: '/terms.html', effectiveDate: null, published: false },
                { id: 'privacy', type: 'privacy_policy', version: TERMS_VERSION, path: '/privacy.html', effectiveDate: null, published: false },
                { id: 'refund', type: 'refund_and_cancellation', version: TERMS_VERSION, path: '/refund-policy.html', effectiveDate: null, published: false },
                { id: 'cookie', type: 'cookie_policy', version: TERMS_VERSION, path: '/cookie-policy.html', effectiveDate: null, published: false }
            ]
        });
    }

    // Admin Legal Acceptance & Age Verification Stats (never exposes raw DOB)
    if (req.method === 'GET' && pathname === '/api/v1/admin/legal-stats') {
        if (!isAdminAuthorized(req)) {
            return sendJson(req, res, 401, { error: ADMIN_TOKEN ? 'Invalid ADMIN_TOKEN' : 'ADMIN_TOKEN not configured' });
        }
        return sendJson(req, res, 200, {
            termsVersion: TERMS_VERSION,
            totalVerifiedRegistrations: store.compliance.length,
            recentAcceptances: store.compliance.slice(-20).map(r => ({
                ageVerified18: r.ageVerified18,
                termsVersion: r.termsVersion,
                acceptedAt: r.acceptedAt
            }))
        });
    }

    // Admin List
    if (req.method === 'GET' && pathname === '/api/v1/admin/payments') {
        if (!isAdminAuthorized(req)) {
            return sendJson(req, res, 401, { error: ADMIN_TOKEN ? 'Invalid ADMIN_TOKEN' : 'ADMIN_TOKEN not configured' });
        }
        const list = Object.values(store.payments)
            .map(checkExpiry)
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        return sendJson(req, res, 200, { payments: list, webhooks: store.webhooks });
    }

    // Admin Override
    const verifyMatch = pathname.match(/^\/api\/v1\/admin\/payments\/([^/]+)\/verify$/);
    if (req.method === 'POST' && verifyMatch) {
        if (!isAdminAuthorized(req)) {
            return sendJson(req, res, 401, { error: ADMIN_TOKEN ? 'Invalid ADMIN_TOKEN' : 'ADMIN_TOKEN not configured' });
        }
        try {
            const rawBody = await readRawBody(req);
            const body = parseFormOrJson(rawBody, req.headers['content-type']);
            const p = checkExpiry(store.payments[decodeURIComponent(verifyMatch[1])]);
            if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
            const nextStatus = String(body.status || '').toUpperCase();
            if (!['RECONCILED', 'FAILED', 'UNDER_INVESTIGATION'].includes(nextStatus)) {
                return sendJson(req, res, 400, { error: 'Invalid status.' });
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
            service: 'CODIV PayQ Payment Server',
            apiBase: PAYQ_API_BASE,
            payqConfigured: Boolean(PAYQ_USER_TOKEN),
            webhookSecretConfigured: Boolean(PAYQ_WEBHOOK_SECRET)
        });
    }

    return sendJson(req, res, 404, { error: 'Not found' });
});

server.listen(PORT, BIND_HOST, () => {
    console.log(`[codiv-payq-server] Running on http://${BIND_HOST}:${PORT} (user_token: ${Boolean(PAYQ_USER_TOKEN)}, webhook_secret: ${Boolean(PAYQ_WEBHOOK_SECRET)})`);
});
