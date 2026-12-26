# CODIV Payment Server (YouPI-PG Compatible)

Zero-dependency Node.js UPI payment server built directly into this repo. Works seamlessly with `YOUPI_PG_CONFIG` in `js/app.js`.

## Run Locally
```bash
cd payment-server
node server.js
```
Server runs at `http://localhost:7000`.
To connect locally, set in `js/app.js`:
```js
const YOUPI_PG_CONFIG = {
    enabled: true,
    gatewayUrl: 'http://localhost:7000',
    merchantId: '',
    currency: 'INR',
    pollIntervalMs: 3500
};
```

## Deploy Free on Render
1. Push this repo to GitHub.
2. Go to [render.com](https://render.com) → **New → Web Service** (or **Blueprint** using `payment-server/render.yaml`).
3. Set Root Directory to `payment-server`, Start Command to `node server.js`.
4. Add environment variables:
   - `UPI_ID`: `9798642195@fam`
   - `MERCHANT_NAME`: `CODIV OS`
   - `ALLOWED_ORIGINS`: your HTTPS site URL (e.g. `https://codiv.codiv.workers.dev`)
   - `ADMIN_TOKEN`: a strong secret password (used to access `/admin`)
5. Copy the deployed HTTPS URL (e.g. `https://codiv-payment-server.onrender.com`) and paste it into `YOUPI_PG_CONFIG.gatewayUrl` in `js/app.js`.

## Endpoints
- `GET /health` — Health check
- `POST /api/v1/payments` — Create payment session (returns `checkoutUrl`)
- `GET /api/v1/payments/:id` — Poll live session status
- `GET /checkout/:id` — Hosted UPI QR + deep links + UTR submission page
- `POST /api/v1/checkout/:id/utr` — Submit customer UTR (`MANUAL_REVIEW`)
- `POST /api/v1/checkout/:id/cancel` — Cancel session
- `GET /admin` — Admin UTR verification dashboard (protected by `ADMIN_TOKEN`)
