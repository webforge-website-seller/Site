/**
 * CODIV OS — PayQ (payq.cc) Backend Payment Server
 * Zero external dependencies (pure Node.js built-ins).
 *
 * Keeps PAYQ_API_KEY securely server-side on Render (NEVER in frontend JS).
 *
 * Endpoints:
 *   GET  /health
 *   POST /api/v1/payments                  -> Creates order via https://api.payq.cc/v1/orders
 *   GET  /api/v1/payments/:id              -> Returns live payment status (auto-updated by PayQ webhook)
 *   GET  /checkout/:id                     -> Hosted PayQ UPI QR checkout with live auto-polling
 *   POST /api/v1/checkout/:id/cancel       -> Cancels session
 *   POST /api/v1/payq/webhook              -> PayQ webhook receiver (auto-verifies payment!)
 *   POST /                                 -> Also accepts PayQ webhook if root URL was configured
 *   GET  /admin                            -> Admin dashboard (protected by ADMIN_TOKEN)
 *   GET  /api/v1/admin/payments            -> List all payments & recent webhook logs
 *   POST /api/v1/admin/payments/:id/verify -> Manual override if needed
 */

const http = require('http');
const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 7000);
const BIND_HOST = process.env.BIND_HOST || '0.0.0.0';
const PAYQ_API_KEY = (process.env.PAYQ_API_KEY || '').trim();
const PAYQ_API_BASE = (process.env.PAYQ_API_BASE || 'https://api.payq.cc').replace(/\/+$/, '');
const MERCHANT_NAME = process.env.MERCHANT_NAME || 'CODIV OS';
const FALLBACK_UPI_ID = process.env.UPI_ID || '9798642195@fam';
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
const SESSION_TTL_SEC = Number(process.env.SESSION_TTL_SEC || 600);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'payments.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
let store = { payments: {}, byOrderId: {}, idempotency: {}, webhooks: [] };
try {
    if (fs.existsSync(DATA_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        if (raw && typeof raw === 'object') {
            store.payments = raw.payments || {};
            store.byOrderId = raw.byOrderId || {};
            store.idempotency = raw.idempotency || {};
            store.webhooks = Array.isArray(raw.webhooks) ? raw.webhooks.slice(-50) : [];
        }
    }
} catch (err) {
    console.warn('[payq-server] Starting with empty store:', err.message);
}

function saveStore() {
    try {
        if (store.webhooks.length > 50) store.webhooks = store.webhooks.slice(-50);
        fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch (err) {
        console.error('[payq-server] Failed to save store:', err.message);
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
            if (body.length > 1024 * 128) {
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

function callPayqCreateOrder(payload) {
    return new Promise((resolve, reject) => {
        const target = new URL(PAYQ_API_BASE + '/v1/orders');
        const bodyStr = JSON.stringify(payload);
        const options = {
            method: 'POST',
            hostname: target.hostname,
            port: target.port || (target.protocol === 'https:' ? 443 : 80),
            path: target.pathname + target.search,
            headers: {
                'Authorization': `Bearer ${PAYQ_API_KEY}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(bodyStr),
                'User-Agent': 'CODIV-PayQ-Server/1.0'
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
        req.on('timeout', () => { req.destroy(new Error('PayQ API request timed out')); });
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

function handlePayqWebhook(req, res, body) {
    // Support common PayQ webhook shapes
    const inner = (body && typeof body.data === 'object' && body.data) ? body.data : body;
    const rawOrderId = String(inner.order_id || inner.orderId || body.order_id || body.orderId || '').trim();
    const rawStatus = String(inner.status || body.status || body.event || '').trim().toLowerCase();
    const utr = String(inner.utr || inner.txn_id || inner.transaction_id || inner.rrn || body.utr || body.txn_id || '').trim();

    store.webhooks.push({
        receivedAt: new Date().toISOString(),
        path: req.url,
        orderId: rawOrderId || null,
        status: rawStatus || null,
        utr: utr || null
    });

    if (!rawOrderId) {
        saveStore();
        return sendJson(req, res, 200, { ok: true, note: 'Webhook logged (no order_id found)' });
    }

    const paymentId = store.byOrderId[rawOrderId];
    const p = paymentId ? store.payments[paymentId] : null;
    if (!p) {
        saveStore();
        return sendJson(req, res, 200, { ok: true, note: 'Order not in local store', orderId: rawOrderId });
    }

    if (utr) p.utr = utr;
    p.payqStatus = rawStatus || p.payqStatus;
    p.webhookReceivedAt = new Date().toISOString();
    p.updatedAt = p.webhookReceivedAt;

    if (['paid', 'success', 'succeeded', 'completed', 'confirmed', 'settled', 'payment.success', 'payment.completed', 'order.paid'].includes(rawStatus)) {
        p.status = 'RECONCILED';
        p.completedAt = p.updatedAt;
    } else if (['failed', 'payment.failed', 'order.failed'].includes(rawStatus)) {
        p.status = 'FAILED';
    } else if (['expired', 'order.expired'].includes(rawStatus)) {
        p.status = 'EXPIRED';
    } else if (['cancelled', 'canceled'].includes(rawStatus)) {
        p.status = 'CANCELLED';
    }

    saveStore();
    console.log(`[payq-webhook] Order ${rawOrderId} -> ${p.status} (raw: ${rawStatus}, utr: ${utr || 'n/a'})`);
    return sendJson(req, res, 200, { ok: true, orderId: rawOrderId, status: p.status });
}

function renderCheckoutHtml(p, baseUrl) {
    const upiUri = p.qrString || `upi://pay?pa=${encodeURIComponent(FALLBACK_UPI_ID)}&pn=${encodeURIComponent(MERCHANT_NAME)}&am=${encodeURIComponent(Number(p.amount).toFixed(2))}&cu=INR&tn=${encodeURIComponent(p.orderId)}`;
    const upiBase = upiUri.replace(/^upi:\/\/pay\?/, '');
    const gpayUri = 'tez://upi/pay?' + upiBase;
    const phonepeUri = 'phonepe://pay?' + upiBase;
    const paytmUri = 'paytmmp://pay?' + upiBase;
    const qrApiUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=' + encodeURIComponent(upiUri);
    const paid = ['RECONCILED', 'SUCCESS'].includes(p.status);
    const closed = ['CANCELLED', 'EXPIRED', 'FAILED'].includes(p.status);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PayQ UPI Checkout — ${escHtml(p.orderId)}</title>
<style>
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
  body{margin:0;padding:16px;background:#f4f1ea;color:#18181b;min-height:100vh;display:flex;align-items:center;justify-content:center}
  .card{width:100%;max-width:440px;background:#fff;border-radius:20px;padding:22px;border:1px solid #e5e7eb;box-shadow:0 16px 40px -12px rgba(0,0,0,.1)}
  .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
  .brand{font-weight:800;font-size:15px}
  .meta{font-size:12px;color:#6b7280;font-family:monospace}
  .amt{font-size:30px;font-weight:800;color:#4c1d95;margin:4px 0}
  .pill{font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:#ede9fe;color:#6d28d9;font-family:monospace}
  .pill.ok{background:#d1fae5;color:#047857}
  .pill.err{background:#fee2e2;color:#b91c1c}
  .qrbox{background:#f9fafb;border:1px solid #e5e7eb;border-radius:16px;padding:16px;text-align:center;margin:14px 0}
  .qrbox img{width:200px;height:200px;border-radius:12px;background:#fff;padding:6px}
  .timer{font-family:monospace;font-size:12px;color:#6b7280;margin-top:8px}
  .apps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}
  .app{display:block;text-align:center;padding:10px 8px;border-radius:10px;border:1px solid #e5e7eb;text-decoration:none;color:#18181b;font-size:13px;font-weight:700;background:#fff}
  .app:hover{border-color:#7c3aed;color:#7c3aed}
  .live{display:flex;align-items:center;justify-content:center;gap:8px;padding:11px 14px;border-radius:12px;background:#f5f3ff;border:1px solid #ddd6fe;color:#5b21b6;font-size:12px;font-weight:700;margin-top:12px}
  .dot{width:8px;height:8px;border-radius:50%;background:#7c3aed;animation:pulse 1.4s infinite}
  @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.85)}}
  .okbox{background:#d1fae5;color:#065f46;border-radius:14px;padding:18px;text-align:center;font-size:14px;line-height:1.5;margin-top:12px}
  .errbox{background:#fee2e2;color:#991b1b;border-radius:14px;padding:16px;text-align:center;font-size:13px;margin-top:12px}
  .note{font-size:11px;color:#6b7280;text-align:center;margin-top:12px;line-height:1.45}
</style>
</head>
<body>
<div class="card">
  <div class="top">
    <div>
      <div class="brand">${escHtml(MERCHANT_NAME)} &bull; PayQ UPI</div>
      <div class="meta">${escHtml(p.orderId)}</div>
    </div>
    <span class="pill ${paid ? 'ok' : closed ? 'err' : ''}" id="statusPill">${escHtml(p.status)}</span>
  </div>
  <div class="amt">&#8377;${escHtml(Number(p.amount).toLocaleString('en-IN'))}</div>
  <div id="content">
  ${paid ? `
    <div class="okbox"><strong>Payment Verified Automatically!</strong><br>UTR: <code>${escHtml(p.utr || 'Verified by PayQ')}</code><br>Completing your order...</div>
  ` : closed ? `
    <div class="errbox">This payment session is <strong>${escHtml(p.status)}</strong>. Close and retry to generate a new QR.</div>
  ` : `
    <div class="qrbox">
      <img src="${escHtml(qrApiUrl)}" alt="PayQ Dynamic UPI QR">
      <div class="timer" id="timer">Checking payment automatically...</div>
    </div>
    <div class="apps">
      <a class="app" href="${escHtml(gpayUri)}">Google Pay</a>
      <a class="app" href="${escHtml(phonepeUri)}">PhonePe</a>
      <a class="app" href="${escHtml(paytmUri)}">Paytm</a>
      <a class="app" href="${escHtml(upiUri)}">Any UPI App</a>
    </div>
    <div class="live"><span class="dot"></span> Auto-verifying payment via PayQ webhook</div>
    <div class="note">Pay the exact amount shown above. This screen confirms automatically within seconds after payment — no UTR needed!</div>
  `}
  </div>
</div>
<script>
const statusUrl = ${JSON.stringify(baseUrl + '/api/v1/payments/' + p.paymentId)};
const expiresAt = ${JSON.stringify(p.expiresAt || '')};
const alreadyDone = ${JSON.stringify(paid || closed)};
if (!alreadyDone) {
  function tickTimer() {
    if (!expiresAt) return;
    const left = Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
    const m = Math.floor(left / 60);
    const s = String(left % 60).padStart(2, '0');
    const tEl = document.getElementById('timer');
    if (tEl) tEl.textContent = left > 0 ? ('QR expires in ' + m + ':' + s) : 'QR expired — please retry';
  }
  tickTimer();
  setInterval(tickTimer, 1000);
  const poll = setInterval(async () => {
    try {
      const r = await fetch(statusUrl);
      if (!r.ok) return;
      const d = await r.json();
      const st = String(d.status || '').toUpperCase();
      const pill = document.getElementById('statusPill');
      if (pill) pill.textContent = st;
      if (st === 'RECONCILED' || st === 'SUCCESS') {
        clearInterval(poll);
        if (pill) pill.className = 'pill ok';
        document.getElementById('content').innerHTML = '<div class="okbox"><strong>Payment Verified Automatically!</strong><br>UTR: <code>' + (d.utr || 'Verified by PayQ') + '</code><br>Completing your order...</div>';
      } else if (['FAILED','EXPIRED','CANCELLED'].includes(st)) {
        clearInterval(poll);
        if (pill) pill.className = 'pill err';
        document.getElementById('content').innerHTML = '<div class="errbox">Session ended (' + st + '). Please close and retry.</div>';
      }
    } catch (_) {}
  }, 2500);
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
  <div class="sub">Gateway: <strong>PayQ (payq.cc)</strong> &bull; API Key configured: <strong>${PAYQ_API_KEY ? 'YES' : 'NO (set PAYQ_API_KEY env var)'}</strong></div>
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
    html+='<table><tr><th>Order</th><th>Amount</th><th>Status</th><th>UTR</th><th>Actions</th></tr>' +
      data.payments.map(p=>'<tr><td><code>'+p.orderId+'</code></td><td>&#8377;'+p.amount+'</td><td><strong>'+p.status+'</strong></td><td><code>'+(p.utr||'—')+'</code></td><td>'+
      '<button class="ok" onclick="act(\\''+p.paymentId+'\\',\\'RECONCILED\\')">Mark Paid</button> '+
      '<button class="bad" onclick="act(\\''+p.paymentId+'\\',\\'FAILED\\')">Reject</button></td></tr>').join('') + '</table>';
  }
  html += '<h3>Recent PayQ Webhooks</h3>';
  if(!data.webhooks || !data.webhooks.length){html+='<p>No webhooks received yet.</p>';}
  else {
    html+='<table><tr><th>Time</th><th>Order</th><th>Status</th><th>UTR</th></tr>' +
      data.webhooks.slice().reverse().map(w=>'<tr><td>'+w.receivedAt+'</td><td><code>'+(w.orderId||'—')+'</code></td><td>'+(w.status||'—')+'</td><td><code>'+(w.utr||'—')+'</code></td></tr>').join('') + '</table>';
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
            gateway: 'payq.cc',
            payqConfigured: Boolean(PAYQ_API_KEY),
            merchantName: MERCHANT_NAME,
            totalSessions: Object.keys(store.payments).length,
            webhooksReceived: store.webhooks.length,
            uptimeSec: Math.round(process.uptime())
        });
    }

    // PayQ Webhook Receiver (accepts both /api/v1/payq/webhook AND root POST /)
    if (req.method === 'POST' && (pathname === '/api/v1/payq/webhook' || pathname === '/payq/webhook' || pathname === '/webhook' || pathname === '/')) {
        try {
            const body = await readJsonBody(req);
            return handlePayqWebhook(req, res, body);
        } catch (err) {
            return sendJson(req, res, 400, { error: err.message });
        }
    }

    // Create PayQ order: POST /api/v1/payments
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

            if (!PAYQ_API_KEY) {
                return sendJson(req, res, 503, { error: 'PAYQ_API_KEY is not configured in Render Environment Variables.' });
            }

            const orderId = String(body.orderId || '').trim();
            const amountNum = Number(body.amount);
            if (!orderId || !Number.isFinite(amountNum) || amountNum <= 0) {
                return sendJson(req, res, 400, { error: 'orderId and positive amount are required.' });
            }

            const baseUrl = getBaseUrl(req);
            const payqPayload = {
                order_id: orderId,
                amount: Number(amountNum.toFixed(2)),
                currency: String(body.currency || 'INR').toUpperCase(),
                note: String(body.description || ('CODIV Order ' + orderId)).slice(0, 120),
                webhook_url: `${baseUrl}/api/v1/payq/webhook`,
                expires_in: SESSION_TTL_SEC
            };

            const payqResp = await callPayqCreateOrder(payqPayload);
            if (payqResp.status < 200 || payqResp.status >= 300) {
                console.error('[payq-server] PayQ API error:', payqResp.status, payqResp.data);
                return sendJson(req, res, 502, {
                    error: (payqResp.data && (payqResp.data.message || payqResp.data.error)) || ('PayQ API returned HTTP ' + payqResp.status)
                });
            }

            const pData = payqResp.data || {};
            const qrString = pData.qr_string || pData.qrString || (pData.data && pData.data.qr_string) || '';
            const expiresAt = pData.expires_at || (pData.data && pData.data.expires_at) || new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString();
            const payqOrderId = pData.order_id || (pData.data && pData.data.order_id) || orderId;
            const paymentId = crypto.randomUUID();
            const now = new Date().toISOString();

            const session = {
                paymentId,
                orderId: payqOrderId,
                amount: amountNum.toFixed(2),
                amountPaise: String(Math.round(amountNum * 100)),
                currency: payqPayload.currency,
                status: 'ACTIVE',
                gateway: 'PayQ',
                qrString,
                utr: null,
                customer: body.customer || {},
                description: payqPayload.note,
                metadata: body.metadata || {},
                checkoutUrl: `${baseUrl}/checkout/${paymentId}`,
                createdAt: now,
                updatedAt: now,
                expiresAt
            };

            store.payments[paymentId] = session;
            store.byOrderId[payqOrderId] = paymentId;
            store.byOrderId[orderId] = paymentId;
            if (idemKey) store.idempotency[idemKey] = paymentId;
            saveStore();

            return sendJson(req, res, 201, session);
        } catch (err) {
            return sendJson(req, res, 500, { error: err.message });
        }
    }

    // Get payment status: GET /api/v1/payments/:id
    const statusMatch = pathname.match(/^\/api\/v1\/payments\/([^/]+)$/);
    if (req.method === 'GET' && statusMatch) {
        const p = checkExpiry(store.payments[decodeURIComponent(statusMatch[1])]);
        if (!p) return sendJson(req, res, 404, { error: 'Payment session not found.' });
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

    // Hosted PayQ Checkout Page: GET /checkout/:id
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

    // Admin List Payments + Webhooks
    if (req.method === 'GET' && pathname === '/api/v1/admin/payments') {
        if (!isAdminAuthorized(req)) {
            return sendJson(req, res, 401, { error: ADMIN_TOKEN ? 'Invalid ADMIN_TOKEN' : 'ADMIN_TOKEN not configured on server' });
        }
        const list = Object.values(store.payments)
            .map(checkExpiry)
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        return sendJson(req, res, 200, { payments: list, webhooks: store.webhooks });
    }

    // Admin Manual Override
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
            service: 'CODIV PayQ Payment Server',
            gateway: 'payq.cc',
            payqConfigured: Boolean(PAYQ_API_KEY),
            webhookUrl: getBaseUrl(req) + '/api/v1/payq/webhook'
        });
    }

    return sendJson(req, res, 404, { error: 'Not found' });
});

server.listen(PORT, BIND_HOST, () => {
    console.log(`[codiv-payq-server] Running on http://${BIND_HOST}:${PORT} (PayQ configured: ${Boolean(PAYQ_API_KEY)})`);
});
