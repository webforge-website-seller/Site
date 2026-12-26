/**
 * CODIV OS — Core Application Engine
 * Separated JavaScript Module
 * Handles Firebase Auth, Orders, Tracker, UPI Payments, Reviews, Modals
 */

        /* ── SPA NAVIGATION ── */
        function switchView(viewId) {
            document.querySelectorAll('.page-view').forEach(el => el.classList.remove('active'));
            const target = document.getElementById(viewId);
            if (target) target.classList.add('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
            }, 60);
        }

        function openOrderPage(packageName) {
            switchView('orderPageView');
            if (packageName) {
                const pkgEl = document.getElementById('packageSelect');
                if (pkgEl) pkgEl.value = packageName;
                calculatePrice();
            }
        }

        function selectCategoryForOrder(category) {
            switchView('orderPageView');
            const catEl = document.getElementById('category');
            if (catEl) {
                catEl.value = category;
            }
            // Auto-suggest appropriate tier for AI / Automation categories
            const pkgEl = document.getElementById('packageSelect');
            if (pkgEl) {
                if (category === 'AI Agents & Copilots' || category === 'Digital Products & SaaS') {
                    pkgEl.value = 'Mid';
                } else if (category === 'Custom Multi-Agent System') {
                    pkgEl.value = 'Premium';
                }
            }
            calculatePrice();
            setTimeout(() => {
                const target = document.getElementById('orderFormSection') || document.getElementById('orderForm') || document.getElementById('authRequired');
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 120);
        }

        function orderAutomationPreset(title, category, pkg, estPrice, summary) {
            switchView('orderPageView');
            const catEl = document.getElementById('category');
            const pkgEl = document.getElementById('packageSelect');
            const descEl = document.getElementById('description');
            if (catEl && category) catEl.value = category;
            if (pkgEl && pkg) pkgEl.value = pkg;
            if (descEl) {
                descEl.value = `[AI Automation Order: ${title}]\nEstimated Starting Price: ${estPrice}\n\nIncluded Scope:\n${summary}\n\nMy Business / Use Case Details:\n`;
            }
            calculatePrice();
            setTimeout(() => {
                const target = document.getElementById('orderFormSection') || document.getElementById('orderForm') || document.getElementById('authRequired');
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                if (currentUser && descEl) {
                    descEl.focus();
                    descEl.setSelectionRange(descEl.value.length, descEl.value.length);
                }
            }, 120);
            showToast('Selected: ' + title);
        }

        function filterAiCatalog(filter, btn) {
            document.querySelectorAll('.ai-filter-btn').forEach(b => b.classList.remove('active'));
            if (btn) btn.classList.add('active');
            document.querySelectorAll('.ai-agent-card').forEach(card => {
                const tags = (card.getAttribute('data-ai-cat') || '').split(' ');
                if (filter === 'all' || tags.includes(filter)) {
                    card.classList.remove('ai-hidden');
                } else {
                    card.classList.add('ai-hidden');
                }
            });
        }

        /* ── FIREBASE INIT ── */
        const firebaseConfig = {
            apiKey: "AIzaSyBhFr5Iyf7ta7kYAsFyvh6GKhv3fVWkp9E",
            authDomain: "chat-bot-f4f63.firebaseapp.com",
            databaseURL: "https://chat-bot-f4f63-default-rtdb.firebaseio.com",
            projectId: "chat-bot-f4f63",
            storageBucket: "chat-bot-f4f63.firebasestorage.app",
            messagingSenderId: "1022141991241",
            appId: "1:1022141991241:web:c5ada82b21e5227d01f298"
        };
        firebase.initializeApp(firebaseConfig);
        const auth = firebase.auth();
        const db = firebase.database();

        /* ── CONSTANTS ── */
        const UPI_ID_DEFAULT = '9798642195@fam';
        const UPI_NAME_DEFAULT = 'Mohit';
        const ADMIN_EMAILS = ['nivaaroma@gmail.com', 'admin@codivra.com'];

        /* ── YOUPI-PG PAYMENT GATEWAY CONFIG ──
         * Deploy https://github.com/youpi-pg/YouPI-PG (e.g., Render free tier via render.yaml)
         * Configure your receiving UPI ID (9798642195@fam) inside YouPI-PG Admin.
         * Then paste your deployed HTTPS gateway URL below (no trailing slash).
         * Keep merchant secrets / API keys SERVER-SIDE ONLY — never in frontend JS!
         */
        const YOUPI_PG_CONFIG = {
            enabled: true,
            gatewayUrl: 'https://site-l05d.onrender.com',
            merchantId: '',            // Optional public X-Merchant-Id / publishable key
            currency: 'INR',
            pollIntervalMs: 3500
        };

        let _youpiSession = { paymentId: null, orderId: null, mode: null, pollTimer: null, amount: 0 };

        function _setYoupiStatus(status, message) {
            const pill = document.getElementById('youpiStatusPill');
            const msgEl = document.getElementById('youpiStatusMsg');
            const upper = String(status || 'INITIATED').toUpperCase();
            if (pill) {
                pill.textContent = upper;
                pill.className = 'youpi-status-pill';
                if (['RECONCILED', 'SUCCESS', 'OBSERVED_SUCCESS'].includes(upper)) pill.classList.add('ok');
                else if (['MANUAL_REVIEW', 'PROCESSING', 'QUEUED', 'ACTIVE'].includes(upper)) pill.classList.add('warn');
                else if (['FAILED', 'EXPIRED', 'CANCELLED'].includes(upper)) pill.classList.add('err');
            }
            if (msgEl && message) msgEl.textContent = message;
        }

        function _stopYoupiPolling() {
            if (_youpiSession.pollTimer) {
                clearInterval(_youpiSession.pollTimer);
                _youpiSession.pollTimer = null;
            }
        }

        async function startYoupiCheckout({ orderId, amount, description, mode }) {
            const baseUrl = (YOUPI_PG_CONFIG.gatewayUrl || '').trim().replace(/\/+$/, '');
            const activeUpi = _liveSellerUpi || UPI_ID_DEFAULT;

            if (!YOUPI_PG_CONFIG.enabled || !baseUrl) {
                showToast('YouPI-PG gateway URL not set yet — use the instant UPI QR above!');
                alert(
                    'YouPI-PG is integrated and ready!\n\n' +
                    'To activate the hosted YouPI-PG checkout:\n' +
                    '1. Deploy YouPI-PG (e.g. Render using render.yaml).\n' +
                    '2. Add your UPI ID (' + activeUpi + ') inside YouPI-PG.\n' +
                    '3. Paste the deployed URL into YOUPI_PG_CONFIG.gatewayUrl in js/app.js.\n\n' +
                    'Until then, customers can pay directly using the built-in UPI QR code & app buttons.'
                );
                return;
            }

            // If universal youpi.js embed is loaded, use it directly
            if (window.Youpi && typeof window.Youpi.pay === 'function') {
                window.Youpi.pay({
                    order_id: orderId,
                    amount: Number(amount),
                    currency: YOUPI_PG_CONFIG.currency,
                    name: _liveSellerName || 'CODIV OS',
                    description: description || ('Order Payment ' + orderId),
                    handler: function (resp) {
                        _handleYoupiOutcome({ status: resp.status || 'MANUAL_REVIEW', utr: resp.utr || '', paymentId: resp.paymentId || '' }, mode, amount, orderId);
                    },
                    onClose: function () { _stopYoupiPolling(); }
                });
                return;
            }

            // Otherwise use YouPI-PG public REST API: POST /api/v1/payments
            const modal = document.getElementById('youpiCheckoutModal');
            const frame = document.getElementById('youpiCheckoutFrame');
            const amtEl = document.getElementById('youpiModalAmount');
            const oidEl = document.getElementById('youpiModalOrderId');
            const upiEl = document.getElementById('youpiReceiverUpi');
            const tabLink = document.getElementById('youpiOpenTabLink');

            if (amtEl) amtEl.textContent = '₹' + Number(amount).toLocaleString('en-IN');
            if (oidEl) oidEl.textContent = orderId;
            if (upiEl) upiEl.textContent = activeUpi;
            if (frame) frame.src = 'about:blank';
            if (modal) { modal.classList.add('active'); modal.style.display = 'flex'; document.body.style.overflow = 'hidden'; }
            _setYoupiStatus('INITIATED', 'Creating secure YouPI-PG payment session...');

            try {
                const headers = {
                    'Content-Type': 'application/json',
                    'Idempotency-Key': 'codiv_' + orderId + '_' + Number(amount)
                };
                if (YOUPI_PG_CONFIG.merchantId) {
                    headers['X-Merchant-Id'] = YOUPI_PG_CONFIG.merchantId;
                }
                const payload = {
                    orderId: orderId,
                    amount: Number(amount).toFixed(2),
                    currency: YOUPI_PG_CONFIG.currency,
                    customer: {
                        name: (currentUser && currentUser.displayName) || (_pendingOrderData && _pendingOrderData.name) || 'CODIV Customer',
                        email: (currentUser && currentUser.email) || (_pendingOrderData && _pendingOrderData.email) || ''
                    },
                    description: description || ('CODIV Order ' + orderId),
                    returnUrl: window.location.origin + window.location.pathname + '?youpi_order=' + encodeURIComponent(orderId),
                    metadata: { source: 'codiv-site', mode: mode || 'order', upiId: activeUpi }
                };

                const res = await fetch(baseUrl + '/api/v1/payments', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(payload)
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.checkoutUrl) {
                    throw new Error(data.error || data.message || ('Gateway returned HTTP ' + res.status));
                }

                _youpiSession = { paymentId: data.paymentId, orderId, mode, amount, pollTimer: null };
                if (frame) frame.src = data.checkoutUrl;
                if (tabLink) tabLink.href = data.checkoutUrl;
                _setYoupiStatus(data.status || 'ACTIVE', 'Complete your UPI payment in the checkout window above. Status updates automatically.');

                // Poll GET /api/v1/payments/:id for live status updates
                _stopYoupiPolling();
                _youpiSession.pollTimer = setInterval(async () => {
                    if (!_youpiSession.paymentId) return;
                    try {
                        const sRes = await fetch(baseUrl + '/api/v1/payments/' + encodeURIComponent(_youpiSession.paymentId));
                        if (!sRes.ok) return;
                        const sData = await sRes.json();
                        const st = String(sData.status || '').toUpperCase();
                        _setYoupiStatus(st,
                            st === 'MANUAL_REVIEW' ? 'UTR submitted! Awaiting admin bank verification.' :
                            st === 'OBSERVED_SUCCESS' ? 'Payment alert observed! Admin will reconcile with bank statement.' :
                            st === 'RECONCILED' ? 'Payment reconciled! Recording confirmation...' :
                            st === 'SUCCESS' ? 'Payment session completed!' :
                            ['FAILED', 'EXPIRED', 'CANCELLED'].includes(st) ? 'Session ended (' + st + '). You can retry or use the direct UPI QR.' :
                            'Awaiting UPI payment confirmation...'
                        );
                        if (['MANUAL_REVIEW', 'OBSERVED_SUCCESS', 'RECONCILED', 'SUCCESS'].includes(st)) {
                            _stopYoupiPolling();
                            _handleYoupiOutcome(sData, mode, amount, orderId);
                        } else if (['FAILED', 'EXPIRED', 'CANCELLED'].includes(st)) {
                            _stopYoupiPolling();
                        }
                    } catch (_) { /* keep polling */ }
                }, YOUPI_PG_CONFIG.pollIntervalMs || 3500);
            } catch (err) {
                console.error('[YouPI-PG] Session error:', err);
                _setYoupiStatus('FAILED', 'Could not connect to YouPI-PG (' + err.message + '). Please use the instant UPI QR & app buttons.');
            }
        }

        async function _handleYoupiOutcome(info, mode, amount, orderId) {
            const st = String(info.status || 'MANUAL_REVIEW').toUpperCase();
            if (mode === 'token' && _pendingOrderData) {
                _pendingOrderData.paymentGateway = 'PayQ';
                _pendingOrderData.payqOrderId = info.orderId || orderId;
                _pendingOrderData.payqStatus = st;
                _pendingOrderData.payqUtr = info.utr || '';
                _selectedTokenAmount = _selectedTokenAmount || Number(amount) || 99;
                closeYoupiCheckoutModal(false);
                await confirmTokenPayment();
                return;
            }
            if (mode === 'balance' && currentOrderRefPath) {
                try {
                    await db.ref(currentOrderRefPath).update({
                        paymentGateway: 'PayQ',
                        payqOrderId: info.orderId || orderId,
                        payqStatus: st,
                        payqUtr: info.utr || '',
                        paymentStatus: ['RECONCILED', 'SUCCESS'].includes(st) ? 'Paid' : 'PendingVerification',
                        paidAt: new Date().toISOString()
                    });
                } catch (err) {
                    console.error('[PayQ] Firebase update failed:', err);
                }
                closeYoupiCheckoutModal(false);
                showToast(['RECONCILED', 'SUCCESS'].includes(st) ? 'Payment verified automatically via PayQ!' : 'Payment submitted via PayQ (' + st + ').');
            }
        }

        async function closeYoupiCheckoutModal(cancelSession) {
            _stopYoupiPolling();
            const baseUrl = (YOUPI_PG_CONFIG.gatewayUrl || '').trim().replace(/\/+$/, '');
            if (cancelSession && _youpiSession.paymentId && baseUrl) {
                try {
                    await fetch(baseUrl + '/api/v1/checkout/' + encodeURIComponent(_youpiSession.paymentId) + '/cancel', { method: 'POST' });
                } catch (_) { /* ignore */ }
            }
            _youpiSession = { paymentId: null, orderId: null, mode: null, pollTimer: null, amount: 0 };
            const modal = document.getElementById('youpiCheckoutModal');
            const frame = document.getElementById('youpiCheckoutFrame');
            if (frame) frame.src = 'about:blank';
            if (modal) { modal.classList.remove('active'); modal.style.display = ''; document.body.style.overflow = ''; }
        }

        function openYoupiTokenCheckout() {
            if (!_pendingOrderData) { alert('Order data missing. Please submit the order form first.'); return; }
            const amt = _selectedTokenAmount || 99;
            startYoupiCheckout({
                orderId: 'TOKEN-' + (_pendingOrderData.tempId || Date.now().toString(36).toUpperCase()),
                amount: amt,
                description: 'CODIV Priority Token Deposit — ' + (_pendingOrderData.category || 'Order'),
                mode: 'token'
            });
        }

        function openYoupiBalanceCheckout() {
            const oid = window._activeOrderId || 'ORDER';
            const amt = window._activeAmount || 5000;
            startYoupiCheckout({
                orderId: oid,
                amount: amt,
                description: 'CODIV Project Balance — ' + oid,
                mode: 'balance'
            });
        }

        window.openYoupiTokenCheckout = openYoupiTokenCheckout;
        window.openYoupiBalanceCheckout = openYoupiBalanceCheckout;
        window.closeYoupiCheckoutModal = closeYoupiCheckoutModal;

        /* ── EMAILJS & FREE CLIENT EMAIL WEBHOOK CONFIG ── */
        const EMAILJS_PUBLIC_KEY = 'HP8dfOBl89dK0zcV0';
        const EMAILJS_SERVICE_ID = 'service_pciokik';
        const EMAILJS_ADMIN_TEMPLATE_ID = 'template_khhov7b';
        const EMAILJS_CLIENT_TEMPLATE_ID = 'YOUR_CLIENT_TEMPLATE_ID'; // Optional if you free up an EmailJS slot
        // Free unlimited client HTML emails via Google Apps Script (see email-templates/google-apps-script.gs)
        const CLIENT_EMAIL_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbwnANq_OXpLDpumdcklfKxInJog6hGOGKQeMvWj5Iwm-f_bTFWWN0ut48-LqEHqQ8n1jQ/exec';
        const ADMIN_ALERT_EMAIL = 'nivaaroma@gmail.com';
        const SITE_URL = 'https://codiv.codiv.workers.dev/';

        if (typeof emailjs !== 'undefined' && EMAILJS_PUBLIC_KEY && !EMAILJS_PUBLIC_KEY.startsWith('YOUR_')) {
            emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
        }

        async function sendOrderNotifications(order, options) {
            const opts = Object.assign({ sendAdmin: true, sendClient: true }, options || {});
            if (typeof emailjs === 'undefined') return;
            if (opts.sendAdmin && (!EMAILJS_PUBLIC_KEY || EMAILJS_PUBLIC_KEY.startsWith('YOUR_'))) {
                console.warn('[EmailJS] Public key not set yet. Update EMAILJS_PUBLIC_KEY in js/app.js.');
                return;
            }
            const addonsText = (Array.isArray(order.addons) && order.addons.length)
                ? order.addons.join(', ')
                : 'None';
            const submittedFormatted = order.submittedAt
                ? new Date(order.submittedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
                : new Date().toLocaleString('en-IN');

            const tokenLabel = order.tokenAmount
                ? '₹' + Number(order.tokenAmount).toLocaleString('en-IN') + ' (Pending Verification)'
                : 'Pending (Order Submitted)';

            const commonParams = {
                order_id: order.orderId || ('DRAFT-' + (order.tempId || Date.now().toString(36).toUpperCase())),
                client_name: order.name || 'Customer',
                client_email: order.email || '',
                to_email: ADMIN_ALERT_EMAIL,
                category: order.category || 'Custom',
                package_tier: order.package || 'Starter',
                addons: addonsText,
                estimated_budget: '₹' + Number(order.budget || 0).toLocaleString('en-IN'),
                token_amount: tokenLabel,
                discount_amount: '₹' + Number(order.discountAmount || 0).toLocaleString('en-IN'),
                coupon_code: order.couponApplied || 'None',
                description: order.description || 'No details provided.',
                submitted_at: submittedFormatted,
                tracker_url: SITE_URL + '#tracker',
                admin_url: SITE_URL + 'admin.html'
            };

            // 1. Send Admin Alert Email (runs on Submit AND when token is confirmed)
            if (opts.sendAdmin && EMAILJS_ADMIN_TEMPLATE_ID && !EMAILJS_ADMIN_TEMPLATE_ID.startsWith('YOUR_')) {
                try {
                    const res = await emailjs.send(
                        EMAILJS_SERVICE_ID,
                        EMAILJS_ADMIN_TEMPLATE_ID,
                        commonParams,
                        { publicKey: EMAILJS_PUBLIC_KEY }
                    );
                    console.log('[EmailJS] Admin alert sent:', res.status, res.text);
                } catch (err) {
                    console.error('[EmailJS] Admin alert failed:', err && (err.text || err.message || err));
                    showToast('Admin alert email failed: ' + (err && (err.text || err.message) || 'check console'));
                }
            }

            // 2. Send Client Confirmation Email (Google Apps Script free webhook first, EmailJS fallback)
            if (opts.sendClient && order.email) {
                const clientParams = Object.assign({}, commonParams, {
                    to_email: order.email,
                    to_name: order.name || 'Valued Client'
                });
                if (CLIENT_EMAIL_WEBHOOK_URL && !CLIENT_EMAIL_WEBHOOK_URL.startsWith('YOUR_')) {
                    try {
                        await fetch(CLIENT_EMAIL_WEBHOOK_URL, {
                            method: 'POST',
                            mode: 'no-cors',
                            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                            body: JSON.stringify(clientParams)
                        });
                    } catch (err) {
                        console.error('[ClientEmailWebhook] Client confirmation failed:', err);
                    }
                } else if (EMAILJS_CLIENT_TEMPLATE_ID && !EMAILJS_CLIENT_TEMPLATE_ID.startsWith('YOUR_')) {
                    try {
                        await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_CLIENT_TEMPLATE_ID, clientParams);
                    } catch (err) {
                        console.error('[EmailJS] Client confirmation failed:', err);
                    }
                }
            }
        }

        let currentUser = null;
        let currentOrderRefPath = null;
        let _liveSellerUpi = null;
        let _liveSellerName = null;

        /* ── REALTIME UPI LISTENER ── */
        db.ref('settings/sellerUpi').on('value', (snap) => {
            if (snap.exists()) {
                const d = snap.val();
                _liveSellerUpi = d.upiId || UPI_ID_DEFAULT;
                _liveSellerName = d.upiName || UPI_NAME_DEFAULT;
            } else {
                _liveSellerUpi = UPI_ID_DEFAULT;
                _liveSellerName = UPI_NAME_DEFAULT;
            }
            if (document.getElementById('paymentSection') && document.getElementById('paymentSection').style.display === 'block' && window._activeAmount) {
                _renderPaymentUI(_liveSellerUpi, _liveSellerName, window._activeAmount, window._activeOrderId);
            }
            const el = document.getElementById('sellerCurrentUpi');
            if (el) {
                el.textContent = _liveSellerUpi;
                const dot = document.getElementById('sellerStatusDot');
                if (dot) { dot.style.background = 'var(--success)'; dot.style.boxShadow = '0 0 6px var(--success)'; }
            }
        });

        /* ── AUTH LISTENER ── */
        auth.onAuthStateChanged((user) => {
            const loginBtn = document.getElementById('loginBtn');
            const userInfo = document.getElementById('userInfo');
            const userEmailEl = document.getElementById('userEmail');
            const sellerPanelBtn = document.getElementById('sellerPanelBtn');
            const authRequired = document.getElementById('authRequired');
            const orderForm = document.getElementById('orderForm');
            const myOrders = document.getElementById('myOrders');

            if (user) {
                currentUser = user;
                if (loginBtn) {
                    loginBtn.classList.add('hidden');
                    loginBtn.style.display = 'none';
                }
                if (userInfo) {
                    userInfo.classList.remove('hidden');
                    userInfo.style.display = 'inline-flex';
                }

                // Format friendly user name instead of raw email
                let userName = user.displayName;
                if (!userName && user.email) {
                    const handle = user.email.split('@')[0];
                    userName = handle.replace(/[._-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                }
                if (!userName) userName = 'User';
                if (userEmailEl) userEmailEl.textContent = userName;

                if (authRequired) authRequired.style.display = 'none';
                if (orderForm) orderForm.style.display = 'block';
                if (myOrders) myOrders.style.display = 'block';

                const nameInput = document.getElementById('name');
                if (nameInput && !nameInput.value) {
                    nameInput.value = userName;
                }
                const emailInput = document.getElementById('email');
                if (emailInput) emailInput.value = user.email;

                loadOrders();
                if (sellerPanelBtn) {
                    sellerPanelBtn.style.display = (ADMIN_EMAILS.includes(user.email)) ? 'inline-flex' : 'none';
                }
                syncMobileAuth(user);
            } else {
                currentUser = null;
                if (loginBtn) {
                    loginBtn.classList.remove('hidden');
                    loginBtn.style.display = 'inline-flex';
                }
                if (userInfo) {
                    userInfo.classList.add('hidden');
                    userInfo.style.display = 'none';
                }
                if (sellerPanelBtn) sellerPanelBtn.style.display = 'none';
                if (authRequired) authRequired.style.display = 'block';
                if (orderForm) orderForm.style.display = 'none';
                if (myOrders) myOrders.style.display = 'none';

                syncMobileAuth(null);
            }
        });


        /* ── SELLER PANEL ── */
        function openSellerPanel() {
            document.getElementById('sellerModal').classList.add('active');
            document.getElementById('sellerCurrentUpi').textContent = _liveSellerUpi || 'Not set yet';
            document.getElementById('sellerUpiInput').value = _liveSellerUpi || '';
            document.getElementById('sellerSaveMsg').className = 'seller-save-msg';
            const dot = document.getElementById('sellerStatusDot');
            if (_liveSellerUpi) { dot.style.background = 'var(--success)'; dot.style.boxShadow = '0 0 6px var(--success)'; }
        }
        function closeSellerPanel() { document.getElementById('sellerModal').classList.remove('active'); }
        async function saveSellerUpi() {
            const val = document.getElementById('sellerUpiInput').value.trim();
            const msgEl = document.getElementById('sellerSaveMsg');
            const btn = document.getElementById('sellerSaveBtn');
            msgEl.className = 'seller-save-msg';
            if (!val) { msgEl.textContent = 'Please enter a UPI ID.'; msgEl.className = 'seller-save-msg err'; return; }
            if (!val.includes('@')) { msgEl.textContent = 'Invalid UPI ID — must contain "@"'; msgEl.className = 'seller-save-msg err'; return; }
            if (!currentUser || !ADMIN_EMAILS.includes(currentUser.email)) {
                msgEl.textContent = 'Access denied. Admin only.';
                msgEl.className = 'seller-save-msg err'; return;
            }
            btn.disabled = true; btn.textContent = 'Saving...';
            try {
                await db.ref('settings/sellerUpi').set({
                    upiId: val, upiName: val.split('@')[0],
                    updatedAt: new Date().toISOString(), updatedBy: currentUser.email
                });
                msgEl.textContent = 'UPI ID saved! Payments now go to: ' + val;
                msgEl.className = 'seller-save-msg ok';
                document.getElementById('sellerCurrentUpi').textContent = val;
            } catch (err) {
                msgEl.textContent = 'Failed to save.'; msgEl.className = 'seller-save-msg err';
            } finally { btn.disabled = false; btn.textContent = 'Save'; }
        }

        /* ── PRICING & COUPON ── */
        let appliedDiscountValue = 0;
        let finalEstPrice = 5000;

        function getBasePrice(pkg) {
            if (pkg === 'Starter') return 5000;
            if (pkg === 'Mid') return 10000;
            if (pkg === 'Premium') return 20000;
            return 5000;
        }

        function getSelectedAddons() {
            const selected = [];
            let total = 0;
            document.querySelectorAll('input[name="orderAddon"]:checked').forEach(cb => {
                const price = parseInt(cb.getAttribute('data-price') || '0', 10) || 0;
                selected.push({ name: cb.value, price });
                total += price;
            });
            return { selected, total };
        }

        function calculatePrice() {
            const pkgEl = document.getElementById('packageSelect');
            if (!pkgEl) return;
            const base = getBasePrice(pkgEl.value);
            const { total: addonsTotal } = getSelectedAddons();
            const addonsRow = document.getElementById('addonsRow');
            const summaryAddons = document.getElementById('summaryAddons');
            if (addonsRow && summaryAddons) {
                if (addonsTotal > 0) {
                    addonsRow.style.display = 'flex';
                    summaryAddons.innerText = '+₹' + addonsTotal.toLocaleString('en-IN');
                } else {
                    addonsRow.style.display = 'none';
                    summaryAddons.innerText = '+₹0';
                }
            }
            finalEstPrice = base + addonsTotal - appliedDiscountValue;
            if (finalEstPrice < 1000) finalEstPrice = 1000;
            const baseEl = document.getElementById('summaryBasePrice');
            const totalEl = document.getElementById('summaryTotal');
            if (baseEl) baseEl.innerText = '₹' + base.toLocaleString('en-IN');
            if (totalEl) totalEl.innerText = '₹' + finalEstPrice.toLocaleString('en-IN');
        }

        async function applyCoupon() {
            const code = document.getElementById('couponCode').value.trim();
            const msgEl = document.getElementById('couponMsg');
            if (!code) return;
            try {
                const snap = await db.ref('coupons/' + code).once('value');
                if (snap.exists() && snap.val().active !== false) {
                    appliedDiscountValue = parseInt(snap.val().value || 0);
                    msgEl.innerText = "Coupon Applied! Discount: ₹" + appliedDiscountValue;
                    msgEl.style.color = "var(--success)";
                    document.getElementById('discountRow').style.display = "flex";
                    document.getElementById('summaryDiscount').innerText = "-₹" + appliedDiscountValue.toLocaleString('en-IN');
                } else {
                    msgEl.innerText = "Invalid or expired coupon code.";
                    msgEl.style.color = "var(--danger)";
                    appliedDiscountValue = 0;
                    document.getElementById('discountRow').style.display = "none";
                }
            } catch (e) {
                msgEl.innerText = "Error verifying coupon.";
                msgEl.style.color = "var(--danger)";
            }
            calculatePrice();
        }

        /* ── SUBMIT ORDER ── */
        document.getElementById('orderForm').addEventListener('submit', async function (e) {
            e.preventDefault();
            if (!currentUser) { showMsg('formMsg', 'Please sign in first', 'error'); openLoginModal(); return; }
            const btn = this.querySelector('button[type="submit"]');
            btn.disabled = true; btn.innerHTML = 'Processing...';
            const { selected: selectedAddons, total: addonsTotal } = getSelectedAddons();
            const data = {
                name: document.getElementById('name').value.trim(),
                email: document.getElementById('email').value.trim(),
                category: document.getElementById('category').value,
                package: document.getElementById('packageSelect').value,
                addons: selectedAddons.map(a => `${a.name} (+₹${a.price})`),
                addonsTotal: addonsTotal,
                description: document.getElementById('description').value.trim(),
                budget: finalEstPrice,
                couponApplied: document.getElementById('couponCode').value.trim(),
                discountAmount: appliedDiscountValue,
                submittedAt: new Date().toISOString(),
                status: 'Order Received',
                paymentStatus: 'Pending',
                tokenStatus: 'Pending',
                tokenAmount: null, websiteUrl: null, previewUrl: null,
                tempId: Date.now().toString(36)
            };
            // Immediately alert admin as soon as client hits Submit Order
            sendOrderNotifications(data, { sendAdmin: true, sendClient: false });
            btn.disabled = false; btn.innerHTML = 'Submit Order & Lock Queue';
            openTokenModal(data);
        });

        /* ── TOKEN SYSTEM (AUTO-INITIALIZING & ZERO-LATENCY QR) ── */
        let _pendingOrderData = null;
        let _selectedTokenAmount = null;

        function openTokenModal(orderData) {
            _pendingOrderData = orderData;
            _selectedTokenAmount = null;
            document.getElementById('tokenModal').classList.add('active');
            // Auto-select standard 99 tier so QR code generates immediately with no blank or broken state
            selectToken(99);
        }
        function closeTokenModal() {
            document.getElementById('tokenModal').classList.remove('active');
            _pendingOrderData = null; _selectedTokenAmount = null;
        }
        function selectToken(amount) {
            _selectedTokenAmount = amount;
            const card99 = document.getElementById('tokenCard99');
            const card199 = document.getElementById('tokenCard199');
            if (card99) card99.classList.toggle('selected', amount === 99);
            if (card199) card199.classList.toggle('selected', amount === 199);
            const pa = _liveSellerUpi || UPI_ID_DEFAULT;
            const pn = _liveSellerName || UPI_NAME_DEFAULT;
            const refId = _pendingOrderData ? _pendingOrderData.tempId : 'TOKEN';
            const upiStr = buildUpiString(pa, pn, amount, 'Token-' + refId);
            
            const amtLabel = document.getElementById('tokenAmountLabel');
            if (amtLabel) amtLabel.textContent = '₹' + amount;
            
            renderQrCode('tokenQrBox', 'tokenQrImg', upiStr, 170);
            
            const upiDisplay = document.getElementById('tokenUpiDisplay');
            if (upiDisplay) upiDisplay.textContent = 'UPI ID: ' + pa;
            
            window._tokenUpiPa = pa; window._tokenUpiPn = pn; window._tokenAmount = amount; window._tokenRefId = refId;
            const qrSec = document.getElementById('tokenQrSection');
            if (qrSec) {
                qrSec.classList.add('show');
                qrSec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }
        function openTokenUpiApp(app) {
            const pa = window._tokenUpiPa || UPI_ID_DEFAULT;
            const pn = window._tokenUpiPn || UPI_NAME_DEFAULT;
            const am = Number(window._tokenAmount || 99).toFixed(2);
            const tn = encodeURIComponent('Token-' + (window._tokenRefId || 'TOKEN'));
            const base = 'pa=' + pa + '&pn=' + encodeURIComponent(pn) + '&am=' + am + '&cu=INR&tn=' + tn;
            const schemes = {
                gpay: 'tez://upi/pay?' + base,
                phonepe: 'phonepe://pay?' + base,
                paytm: 'paytmmp://upi/pay?' + base,
                universal: 'upi://pay?' + base
            };
            const link = schemes[app] || schemes.universal;
            const a = document.createElement('a');
            a.href = link;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
        async function confirmTokenPayment() {
            if (!_pendingOrderData) { alert('Order data missing. Please try again.'); return; }
            if (!_selectedTokenAmount) { alert('Please select a plan (₹99 or ₹199) first.'); return; }
            if (!currentUser) { alert('Please sign in first.'); return; }
            const btn = document.getElementById('tokenGatewayBtn') || document.getElementById('tokenPaidBtn');
            if (btn) { btn.disabled = true; btn.innerHTML = '<span>Saving order...</span>'; }
            try {
                const newRef = db.ref('users/' + currentUser.uid + '/orders').push();
                const finalData = Object.assign({}, _pendingOrderData);
                delete finalData.tempId;
                finalData.orderId = newRef.key;
                finalData.tokenAmount = _selectedTokenAmount;
                finalData.tokenStatus = 'PendingConfirmation';
                finalData.tokenPaidAt = new Date().toISOString();
                await newRef.set(finalData);
                sendOrderNotifications(finalData, { sendAdmin: true, sendClient: true }); // Token confirmation + client email
                closeTokenModal();
                showMsg('formMsg', `Order confirmed! Token pending verification.<div style="margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span>ID: <strong style="font-family:var(--font-mono);color:var(--accent);">${newRef.key}</strong></span><button type="button" class="btn-id-action btn-copy-id" onclick="copyOrderId('${newRef.key}', this)" style="padding:2px 8px;"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy ID</span></button><button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="trackById('${newRef.key}')">Track</button></div>`, 'success');
                document.getElementById('orderForm').reset();
                document.querySelectorAll('input[name="orderAddon"]').forEach(cb => { cb.checked = false; });
                const discountRow = document.getElementById('discountRow');
                if (discountRow) discountRow.style.display = 'none';
                const couponMsg = document.getElementById('couponMsg');
                if (couponMsg) couponMsg.innerText = '';
                appliedDiscountValue = 0; calculatePrice();
            } catch (err) { alert('Failed to save order: ' + err.message); }
            finally { if (btn) { btn.disabled = false; btn.innerHTML = '<span>Pay Deposit via PayQ UPI Gateway &rarr;</span><span class="youpi-pay-badge">AUTO</span>'; } }
        }

                /* ── LOAD ORDERS & FILE MANAGER UI ── */
        let _ordersExpanded = false;
        let _userOrdersCache = {};

        function loadOrders() {
            if (!currentUser) return;
            db.ref('users/' + currentUser.uid + '/orders').on('value', (snap) => {
                _ordersExpanded = false;
                const container = document.getElementById('ordersContainer');
                const noOrders = document.getElementById('noOrders');
                const countBadge = document.getElementById('activeOrdersCountBadge');

                if (!snap.exists()) {
                    _userOrdersCache = {};
                    container.innerHTML = '';
                    if (noOrders) noOrders.style.display = 'block';
                    if (countBadge) countBadge.textContent = '0 Projects';
                    return;
                }

                if (noOrders) noOrders.style.display = 'none';
                const orders = snap.val();
                _userOrdersCache = orders;
                const ids = Object.keys(orders).sort((a, b) => new Date(orders[b].submittedAt || 0) - new Date(orders[a].submittedAt || 0));
                if (countBadge) countBadge.textContent = ids.length + (ids.length === 1 ? ' Project File' : ' Project Files');

                const LIMIT = 3;
                const extra = ids.length - LIMIT;

                const filesHtml = ids.map((id, idx) => {
                    const order = orders[id];
                    const progress = { 'Order Received': 25, 'Designing': 50, 'Developing': 75, 'Completed': 100 }[order.status] || 0;
                    const isCompleted = order.status === 'Completed';
                    const isCancelled = order.status === 'Cancelled';
                    const isHidden = idx >= LIMIT;
                    const shortName = `project_${id.slice(-7).toUpperCase()}.proj`;
                    const dateStr = order.submittedAt ? new Date(order.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Recent';

                    return `
                    <div class="order-file-item ${isHidden ? 'hidden-card' : ''}" onclick="openOrderFile('${id}')">
                        <div class="file-icon-box" title="Click to view project details">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                <polyline points="14 2 14 8 20 8"></polyline>
                                <line x1="16" y1="13" x2="8" y2="13"></line>
                                <line x1="16" y1="17" x2="8" y2="17"></line>
                                <polyline points="10 9 9 9 8 9"></polyline>
                            </svg>
                        </div>
                        <div class="file-details">
                            <div class="file-primary-line">
                                <span class="file-name" title="${id}">${shortName}</span>
                                <span class="badge ${isCancelled ? 'badge-danger' : isCompleted ? 'badge-success' : 'badge-accent'}">${isCancelled ? 'Cancelled' : order.status}</span>
                            </div>
                            <div class="file-secondary-line">
                                <span style="font-weight:600; color:var(--text-primary);">${order.package || 'Custom'} Tier</span>
                                <span>•</span>
                                <span>${order.category || 'Web Architecture'}</span>
                                <span>•</span>
                                <span>₹${(order.budget || 0).toLocaleString('en-IN')}</span>
                                <span>•</span>
                                <span class="file-date">${dateStr}</span>
                            </div>
                        </div>
                        <div class="file-actions">
                            <button type="button" class="btn btn-outline btn-sm file-open-btn" onclick="event.stopPropagation(); openOrderFile('${id}')">
                                <span>View</span>
                            </button>
                        </div>
                    </div>`;
                }).join('');

                const toggleBtn = document.getElementById('ordersToggleBtn');
                if (toggleBtn) {
                    if (extra > 0) {
                        toggleBtn.style.display = 'inline-flex';
                        toggleBtn.innerHTML = `View All (+${extra} more)`;
                    } else {
                        toggleBtn.style.display = 'none';
                    }
                }
                container.innerHTML = filesHtml;
            });
        }

        function toggleAllOrders() {
            _ordersExpanded = !_ordersExpanded;
            const btn = document.getElementById('ordersToggleBtn');
            const cards = document.querySelectorAll('#ordersContainer .hidden-card');
            cards.forEach(c => c.classList.toggle('revealed', _ordersExpanded));
            if (_ordersExpanded) {
                if (btn) btn.innerHTML = 'Show Less';
            } else {
                if (btn) btn.innerHTML = `View All (+${cards.length} more)`;
                const myOrders = document.getElementById('myOrders');
                if (myOrders) myOrders.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }

        /* ── FILE MANAGER INSPECTOR WINDOW (GLASS UI) ── */
        function openOrderFile(orderId) {
            let order = _userOrdersCache[orderId];
            if (!order && currentUser) {
                db.ref('users/' + currentUser.uid + '/orders/' + orderId).once('value').then(snap => {
                    if (snap.exists()) {
                        _userOrdersCache[orderId] = snap.val();
                        openOrderFile(orderId);
                    } else {
                        trackById(orderId);
                    }
                });
                return;
            }
            if (!order) {
                trackById(orderId);
                return;
            }

            const isCompleted = order.status === 'Completed';
            const isCancelled = order.status === 'Cancelled';
            const isPaid = order.paymentStatus === 'Paid';
            const isPendingConf = order.paymentStatus === 'PendingConfirmation';
            const isTokenPending = order.tokenStatus === 'PendingConfirmation';
            const canCancel = ['Order Received', 'Designing'].includes(order.status);

            // Populate Metadata
            const shortName = `project_${orderId.slice(-7).toUpperCase()}.proj`;
            const nameEl = document.getElementById('inspectorFileName');
            if (nameEl) nameEl.textContent = shortName;

            const idEl = document.getElementById('inspectorOrderId');
            if (idEl) idEl.textContent = order.orderId || orderId;

            const timeStr = order.submittedAt ? new Date(order.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';
            const timeEl = document.getElementById('inspectorTimestamp');
            if (timeEl) timeEl.textContent = 'Submitted: ' + timeStr;

            const badgeEl = document.getElementById('inspectorStatusBadge');
            if (badgeEl) {
                badgeEl.className = 'badge ' + (isCancelled ? 'badge-danger' : isCompleted ? 'badge-success' : 'badge-accent');
                badgeEl.textContent = isCancelled ? 'Cancelled' : order.status;
            }

            const pkgEl = document.getElementById('inspectorPackage');
            if (pkgEl) pkgEl.textContent = (order.package || 'Custom') + ' Tier';

            const catEl = document.getElementById('inspectorCategory');
            if (catEl) catEl.textContent = order.category || 'Web Solution';

            const budEl = document.getElementById('inspectorBudget');
            if (budEl) budEl.textContent = '₹' + (order.budget || 0).toLocaleString('en-IN');

            const tokEl = document.getElementById('inspectorTokenStatus');
            if (tokEl) tokEl.textContent = isTokenPending ? `Verifying (₹${order.tokenAmount || '—'})` : (order.tokenStatus || 'Confirmed');

            // 4-Stage Visual Status Pipeline
            const steps = { 'Order Received': 0, 'Designing': 1, 'Developing': 2, 'Completed': 3 };
            const currentStep = steps[order.status] !== undefined ? steps[order.status] : (isCancelled ? -1 : 0);
            for (let i = 0; i < 4; i++) {
                const el = document.getElementById('inspStep' + i);
                if (el) {
                    el.classList.toggle('active', i <= currentStep && !isCancelled);
                    el.classList.toggle('completed', i < currentStep && !isCancelled);
                }
            }

            // Staging Preview Banner
            const previewBanner = document.getElementById('inspPreviewBanner');
            const previewBtn = document.getElementById('inspPreviewBtn');
            if (previewBanner && previewBtn) {
                if (order.previewUrl || order.websiteUrl) {
                    previewBanner.style.display = 'flex';
                    previewBtn.onclick = () => openPreview(order.previewUrl || order.websiteUrl);
                } else {
                    previewBanner.style.display = 'none';
                }
            }

            // Token Pending Alert
            const tokenBanner = document.getElementById('inspTokenBanner');
            if (tokenBanner) {
                tokenBanner.style.display = (isTokenPending && !isCancelled) ? 'flex' : 'none';
            }

            // Cancelled Notice
            const inspCancelledBanner = document.getElementById('inspCancelledBanner');
            const inspCancelledReason = document.getElementById('inspCancelledReason');
            if (inspCancelledBanner) {
                if (isCancelled) {
                    inspCancelledBanner.style.display = 'flex';
                    if (inspCancelledReason) {
                        const reasonText = order.cancelReason || order.tokenRejectReason || 'Order cancelled by engineering desk.';
                        const dateText = order.cancelledAt ? (' • ' + new Date(order.cancelledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : '';
                        inspCancelledReason.textContent = reasonText + dateText;
                    }
                } else {
                    inspCancelledBanner.style.display = 'none';
                }
            }

            // Project Specifications Description
            const descEl = document.getElementById('inspectorDescription');
            if (descEl) descEl.textContent = order.description || 'No detailed specifications entered.';

            // Dynamic Action Hub
            const actionHub = document.getElementById('inspActionHub');
            if (actionHub) {
                actionHub.innerHTML = '';
                if (isCancelled) {
                    const supLink = document.createElement('a');
                    supLink.href = 'https://wa.me/919798642195?text=' + encodeURIComponent('Hello CODIV Support, regarding Cancelled Order #' + (order.orderId || orderId) + ': I need assistance.');
                    supLink.target = '_blank';
                    supLink.className = 'btn btn-sm';
                    supLink.style.background = '#25D366';
                    supLink.style.color = '#ffffff';
                    supLink.style.textDecoration = 'none';
                    supLink.textContent = '💬 WhatsApp Support';
                    actionHub.appendChild(supLink);

                    const reorderBtn = document.createElement('button');
                    reorderBtn.className = 'btn btn-outline btn-sm';
                    reorderBtn.textContent = '🔄 Re-order / New Sprint';
                    reorderBtn.onclick = () => {
                        closeOrderFileModal();
                        switchView('orderPageView');
                        document.getElementById('orderForm')?.scrollIntoView({ behavior: 'smooth' });
                    };
                    actionHub.appendChild(reorderBtn);
                } else if (isCompleted) {
                    if (isPaid) {
                        const dlBtn = document.createElement('button');
                        dlBtn.className = 'btn btn-success btn-sm';
                        dlBtn.textContent = 'Download Files (.zip)';
                        dlBtn.onclick = () => downloadWebsite(order.websiteUrl || '');
                        actionHub.appendChild(dlBtn);

                        const viewBtn = document.createElement('button');
                        viewBtn.className = 'btn btn-violet btn-sm';
                        viewBtn.textContent = 'View Live Site ↗';
                        viewBtn.onclick = () => openPreview(order.websiteUrl || order.previewUrl || '');
                        actionHub.appendChild(viewBtn);

                        const revBtn = document.createElement('button');
                        revBtn.className = 'btn btn-warning btn-sm';
                        revBtn.textContent = 'Leave a Review ★';
                        revBtn.onclick = () => { closeOrderFileModal(); openReviewModal(orderId, order.category || ''); };
                        actionHub.appendChild(revBtn);
                    } else if (isPendingConf) {
                        const waitBtn = document.createElement('button');
                        waitBtn.className = 'btn btn-outline btn-sm';
                        waitBtn.textContent = 'Payment Under Review (24 hrs)';
                        waitBtn.disabled = true;
                        actionHub.appendChild(waitBtn);
                    } else {
                        const payBtn = document.createElement('button');
                        payBtn.className = 'btn btn-violet btn-sm';
                        payBtn.textContent = `Settle Balance (₹${(order.budget || 0).toLocaleString('en-IN')}) via UPI`;
                        payBtn.onclick = () => { closeOrderFileModal(); trackById(orderId); };
                        actionHub.appendChild(payBtn);
                    }
                } else if (canCancel) {
                    const cancelBtn = document.createElement('button');
                    cancelBtn.className = 'btn btn-danger btn-sm';
                    cancelBtn.textContent = 'Cancel Project';
                    cancelBtn.onclick = async () => {
                        closeOrderFileModal();
                        await cancelOrder(orderId);
                    };
                    actionHub.appendChild(cancelBtn);
                }
            }

            // Full Tracker Shortcut
            const fullTrackerBtn = document.getElementById('inspFullTrackerBtn');
            if (fullTrackerBtn) {
                fullTrackerBtn.onclick = () => {
                    closeOrderFileModal();
                    trackById(orderId);
                };
            }

            const modal = document.getElementById('orderFileModal');
            if (modal) {
                modal.classList.add('active');
                modal.style.display = 'flex';
                document.body.style.overflow = 'hidden';
            }
        }

        function closeOrderFileModal() {
            const modal = document.getElementById('orderFileModal');
            if (modal) {
                modal.classList.remove('active');
                modal.style.display = 'none';
                document.body.style.overflow = '';
            }
        }

/* ── TRACK ORDER (SYNCS BOTH HOME & ORDER VIEW TRACKERS) ── */
        function trackOrder(idParam) {
            const hInput = document.getElementById('trackingId');
            const oInput = document.getElementById('orderTrackingId');
            const qInput = document.getElementById('quickTrackId');
            const id = (idParam || (oInput && oInput.value.trim()) || (hInput && hInput.value.trim()) || (qInput && qInput.value.trim()));
            
            if (!id || !currentUser) {
                alert('Enter your Order ID and make sure you are signed in.');
                return;
            }
            
            // Sync inputs across all tracker inputs
            if (hInput) hInput.value = id;
            if (oInput) oInput.value = id;
            if (qInput) qInput.value = id;
            
            db.ref('users/' + currentUser.uid + '/orders/' + id).on('value', (snap) => {
                if (snap.exists()) {
                    showStatus(snap.val(), id);
                } else {
                    alert('Order not found. Check the ID: ' + id);
                }
            });
        }

        function trackById(id) {
            if (document.getElementById('trackingId')) document.getElementById('trackingId').value = id;
            if (document.getElementById('orderTrackingId')) document.getElementById('orderTrackingId').value = id;
            if (document.getElementById('quickTrackId')) document.getElementById('quickTrackId').value = id;
            
            // If already on order view, keep user on order view!
            const orderView = document.getElementById('orderPageView');
            if (orderView && orderView.classList.contains('active')) {
                const target = document.getElementById('orderTrackerHub');
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                switchView('homePageView');
                const target = document.getElementById('tracker');
                if (target) target.scrollIntoView({ behavior: 'smooth' });
            }
            trackOrder(id);
        }

        function showStatus(order, orderId) {
            const isCancelled = order.status === 'Cancelled';
            const steps = { 'Order Received': 0, 'Designing': 1, 'Developing': 2, 'Completed': 3 };
            const current = steps[order.status] !== undefined ? steps[order.status] : (isCancelled ? -1 : 0);

            // 1. Update Home Page Tracker
            const hStatusDisplay = document.getElementById('statusDisplay');
            const hDisplayId = document.getElementById('displayId');
            const hDisplayStatus = document.getElementById('displayStatus');
            if (hStatusDisplay) hStatusDisplay.style.display = 'block';
            if (hDisplayId) hDisplayId.textContent = order.orderId || orderId;
            if (hDisplayStatus) {
                hDisplayStatus.innerHTML = isCancelled 
                    ? '<span class="badge badge-danger" style="background:#dc2626; color:#ffffff; padding:2px 10px; border-radius:12px; font-size:0.8rem; font-weight:700;">Cancelled</span>' 
                    : order.status;
            }
            const hTimeline = document.querySelector('#tracker .status-timeline-noir');
            if (hTimeline) hTimeline.classList.toggle('is-cancelled', isCancelled);
            for (let i = 0; i < 4; i++) {
                const stepEl = document.getElementById('step' + i);
                if (stepEl) {
                    stepEl.classList.toggle('active', i <= current && !isCancelled);
                    stepEl.classList.toggle('completed', i < current && !isCancelled);
                }
            }

            // 2. Update Order View Page Tracker
            const oStatusDisplay = document.getElementById('orderStatusDisplay');
            const oDisplayId = document.getElementById('orderDisplayId');
            const oDisplayStatus = document.getElementById('orderDisplayStatus');
            if (oStatusDisplay) {
                oStatusDisplay.style.display = 'block';
                oStatusDisplay.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            if (oDisplayId) oDisplayId.textContent = order.orderId || orderId;
            if (oDisplayStatus) {
                oDisplayStatus.innerHTML = isCancelled 
                    ? '<span class="badge badge-danger" style="background:#dc2626; color:#ffffff; padding:2px 10px; border-radius:12px; font-size:0.8rem; font-weight:700;">Cancelled</span>' 
                    : order.status;
            }
            const oTimeline = document.querySelector('#orderTrackerHub .status-timeline-noir');
            if (oTimeline) oTimeline.classList.toggle('is-cancelled', isCancelled);
            for (let i = 0; i < 4; i++) {
                const stepEl = document.getElementById('orderStep' + i);
                if (stepEl) {
                    stepEl.classList.toggle('active', i <= current && !isCancelled);
                    stepEl.classList.toggle('completed', i < current && !isCancelled);
                }
            }

            // Reset Sub-sections
            const resetIds = [
                'paymentSection', 'pendingSection', 'completedSection', 'previewBanner', 'tokenPendingSection', 'cancelledSection',
                'orderPaymentSection', 'orderPendingSection', 'orderCompletedSection', 'orderPreviewBanner', 'orderTokenPendingSection', 'orderCancelledSection'
            ];
            resetIds.forEach(id => {
                const el = document.getElementById(id);
                if (el) { el.style.display = 'none'; el.classList.remove('show'); }
            });

            // ── CANCELLED STATUS HANDLING (SECURE & HIGH-VISIBILITY) ──
            if (isCancelled) {
                const isTokenRejected = order.tokenStatus === 'Rejected';
                const reasonStr = order.cancelReason || order.tokenRejectReason || 'Order cancelled by engineering desk.';
                const timeStr = order.cancelledAt 
                    ? new Date(order.cancelledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) 
                    : 'Recent';
                const tokenStr = order.tokenAmount 
                    ? (isTokenRejected ? `Rejected (₹${order.tokenAmount}) — Payment Voided` : `${order.tokenStatus || 'Voided'} (₹${order.tokenAmount})`)
                    : 'No token deposit submitted';

                const titleText = isTokenRejected ? 'Token Verification Rejected & Order Cancelled' : 'Order Has Been Cancelled';
                const explText = isTokenRejected 
                    ? 'Your token deposit could not be verified by engineering desk or this order was cancelled. Project sprint will not proceed.' 
                    : 'This project has been cancelled and development will not proceed.';

                const waUrl = 'https://wa.me/919798642195?text=' + encodeURIComponent(`Hello CODIV Support, regarding Cancelled Order #${order.orderId || orderId}: I need assistance with resolution.`);

                // Update Home Cancelled Section
                const hCancel = document.getElementById('cancelledSection');
                if (hCancel) {
                    const t = document.getElementById('cancelTitle');
                    const e = document.getElementById('cancelExplanation');
                    const r = document.getElementById('cancelReasonText');
                    const tk = document.getElementById('cancelTokenStatus');
                    const ts = document.getElementById('cancelTimestamp');
                    const btn = document.getElementById('cancelSupportBtn');
                    if (t) t.textContent = titleText;
                    if (e) e.textContent = explText;
                    if (r) r.textContent = reasonStr;
                    if (tk) tk.textContent = tokenStr;
                    if (ts) ts.textContent = timeStr;
                    if (btn) btn.href = waUrl;
                    hCancel.style.display = 'block';
                }

                // Update Order View Cancelled Section
                const oCancel = document.getElementById('orderCancelledSection');
                if (oCancel) {
                    const t = document.getElementById('orderCancelTitle');
                    const e = document.getElementById('orderCancelExplanation');
                    const r = document.getElementById('orderCancelReasonText');
                    const tk = document.getElementById('orderCancelTokenStatus');
                    const ts = document.getElementById('orderCancelTimestamp');
                    const btn = document.getElementById('orderCancelSupportBtn');
                    if (t) t.textContent = titleText;
                    if (e) e.textContent = explText;
                    if (r) r.textContent = reasonStr;
                    if (tk) tk.textContent = tokenStr;
                    if (ts) ts.textContent = timeStr;
                    if (btn) btn.href = waUrl;
                    oCancel.style.display = 'block';
                }
                return;
            }

            // Token Pending (Only if order is NOT cancelled)
            if (order.tokenStatus === 'PendingConfirmation') {
                const hTok = document.getElementById('tokenPendingSection');
                const oTok = document.getElementById('orderTokenPendingSection');
                if (hTok) hTok.style.display = 'block';
                if (oTok) oTok.style.display = 'block';
                return;
            }

            // Preview Ready
            if (order.previewUrl && order.status !== 'Cancelled') {
                window.currentPreviewUrl = order.previewUrl;
                const hPrev = document.getElementById('previewBanner');
                const oPrev = document.getElementById('orderPreviewBanner');
                if (hPrev) hPrev.style.display = 'flex';
                if (oPrev) oPrev.style.display = 'flex';
            }

            // Order Completed
            if (order.status === 'Completed') {
                window.currentWebsiteUrl = order.websiteUrl;
                window.currentOrderBudget = order.budget;
                window.currentOrderId = orderId;
                window.currentOrderRefPath = 'users/' + currentUser.uid + '/orders/' + orderId;
                
                const formattedAmount = '₹' + Number(order.budget || 0).toLocaleString('en-IN');
                const hTot = document.getElementById('totalAmount');
                const oTot = document.getElementById('orderTotalAmount');
                if (hTot) hTot.textContent = formattedAmount;
                if (oTot) oTot.textContent = formattedAmount;

                if (order.paymentStatus === 'Paid') {
                    const hComp = document.getElementById('completedSection');
                    const oComp = document.getElementById('orderCompletedSection');
                    if (hComp) { hComp.classList.add('show'); hComp.style.display = 'block'; }
                    if (oComp) { oComp.classList.add('show'); oComp.style.display = 'block'; }
                } else if (order.paymentStatus === 'PendingConfirmation') {
                    const hPend = document.getElementById('pendingSection');
                    const oPend = document.getElementById('orderPendingSection');
                    if (hPend) hPend.style.display = 'block';
                    if (oPend) oPend.style.display = 'block';
                } else {
                    const hPay = document.getElementById('paymentSection');
                    const oPay = document.getElementById('orderPaymentSection');
                    if (hPay) hPay.style.display = 'block';
                    if (oPay) oPay.style.display = 'block';
                    generateQRCode(order.budget, orderId);
                }
            }
        }

        /* ── QR & PAYMENT (UNIFIED ROBUST CLIENT-SIDE & MULTI-CDN ENGINE) ── */
        window._activeUpiId = null; window._activeUpiName = null; window._activeAmount = null; window._activeOrderId = null;

        function buildUpiString(pa, pn, amount, orderId) {
            const cleanPa = (pa || _liveSellerUpi || UPI_ID_DEFAULT).trim();
            const cleanPn = (pn || _liveSellerName || UPI_NAME_DEFAULT).trim();
            const cleanAm = Number(amount || 0).toFixed(2);
            const note = orderId ? ('Order ' + orderId) : 'Codiv Payment';
            // CRITICAL: pa must contain literal '@' for mobile UPI scanners to recognize VPA
            return 'upi://pay?pa=' + cleanPa + '&pn=' + encodeURIComponent(cleanPn) + '&am=' + cleanAm + '&cu=INR&tn=' + encodeURIComponent(note);
        }

        /* Pure Client-Side QR Generator with Multi-Tier Fallback */
        function renderQrCode(boxId, imgId, text, size) {
            const box = document.getElementById(boxId);
            const img = document.getElementById(imgId);
            const cleanText = (text || '').trim();
            const encoded = encodeURIComponent(cleanText);
            const fallback1 = 'https://quickchart.io/qr?text=' + encoded + '&size=' + size + '&margin=1';
            const fallback2 = 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&data=' + encoded + '&bgcolor=ffffff&color=0a0e27&margin=10';

            if (box && typeof QRCode === 'function') {
                try {
                    box.innerHTML = '';
                    new QRCode(box, {
                        text: cleanText,
                        width: size,
                        height: size,
                        colorDark: '#0a0e27',
                        colorLight: '#ffffff',
                        correctLevel: QRCode.CorrectLevel.M
                    });
                    setTimeout(() => {
                        const canvas = box.querySelector('canvas');
                        const genImg = box.querySelector('img');
                        if (canvas) {
                            canvas.style.display = 'none';
                        }
                        if (genImg) {
                            genImg.style.display = 'block';
                            genImg.style.margin = '0 auto';
                            genImg.style.borderRadius = '4px';
                            genImg.alt = 'UPI Payment QR';
                        }
                    }, 40);
                    return;
                } catch (err) {
                    console.warn('[QR] Local render fallback triggered:', err);
                }
            }

            if (img) {
                img.style.display = 'block';
                img.src = fallback1;
                img.onerror = function() {
                    img.src = fallback2;
                    img.onerror = null;
                };
            }
        }

        function generateQRCode(amount, orderId) {
            window._activeAmount = amount; window._activeOrderId = orderId;
            const pa = _liveSellerUpi || UPI_ID_DEFAULT; const pn = _liveSellerName || UPI_NAME_DEFAULT;
            _renderPaymentUI(pa, pn, amount, orderId);
        }

        function _renderPaymentUI(pa, pn, amount, orderId) {
            const upiStr = buildUpiString(pa, pn, amount, orderId);
            renderQrCode('trackerQrBox', 'qrCodeImg', upiStr, 180);
            renderQrCode('orderTrackerQrBox', 'orderQrCodeImg', upiStr, 180);

            const displayEl = document.getElementById('displayUpiId');
            if (displayEl) displayEl.textContent = 'UPI ID: ' + pa;
            const orderDisplayEl = document.getElementById('orderDisplayUpiId');
            if (orderDisplayEl) orderDisplayEl.textContent = 'UPI ID: ' + pa;

            window._currentUpiStr = upiStr; window._currentUpiPa = pa; window._currentUpiPn = pn; window._currentAmount = amount; window._currentOrderId = orderId;
        }

        function openUpiApp(app) {
            const pa = window._currentUpiPa || UPI_ID_DEFAULT;
            const pn = window._currentUpiPn || UPI_NAME_DEFAULT;
            const am = Number(window._currentAmount || 0).toFixed(2);
            const tn = encodeURIComponent('Codivra Order ' + (window._currentOrderId || ''));
            const base = 'pa=' + pa + '&pn=' + encodeURIComponent(pn) + '&am=' + am + '&cu=INR&tn=' + tn;
            const schemes = {
                gpay: 'tez://upi/pay?' + base,
                phonepe: 'phonepe://pay?' + base,
                paytm: 'paytmmp://upi/pay?' + base,
                universal: 'upi://pay?' + base
            };
            const link = schemes[app] || schemes.universal;
            const tempA = document.createElement('a');
            tempA.href = link;
            document.body.appendChild(tempA);
            tempA.click();
            document.body.removeChild(tempA);
        }
        function applyCustomUpi() {
            const inputEl = document.getElementById('customUpiInput'); const buyerUpiId = inputEl.value.trim();
            if (!buyerUpiId) { alert('Please enter your UPI ID first.'); return; }
            if (!buyerUpiId.includes('@')) { alert('Invalid UPI ID. Must contain "@"'); return; }
            const amount = window._activeAmount || window.currentOrderBudget; const orderId = window._activeOrderId || window.currentOrderId;
            const myUpiId = "9798642195@fam"; const myName = "Mohit";
            const formattedAmount = Number(amount).toFixed(2);
            const upiIntentLink = `upi://pay?pa=${myUpiId}&pn=${myName}&am=${formattedAmount}&cu=INR&tn=Order_${orderId}`;
            const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
            if (isMobile) { window.setTimeout(() => { window.location.href = upiIntentLink; }, 800); }
            else { alert("Please open this website on your mobile phone to use Tap-to-Pay."); }
        }

        /* ── PAYMENT ACTIONS ── */
        function preparePayment(orderId, amount, websiteUrl) {
            if (!currentUser) { alert('Please sign in'); return; }
            window.currentOrderRefPath = 'users/' + currentUser.uid + '/orders/' + orderId;
            trackById(orderId);
        }
        async function markAsPaid() {
            if (!window.currentOrderRefPath || !currentUser) return;
            const btn = document.getElementById('paidBtn'); btn.disabled = true; btn.innerHTML = 'Submitting...';
            try {
                await db.ref(window.currentOrderRefPath).update({ paymentStatus: 'PendingConfirmation', paymentSubmittedAt: new Date().toISOString() });
                document.getElementById('paymentSection').style.display = 'none'; document.getElementById('pendingSection').style.display = 'block';
            } catch (err) { alert('Error. Please try again.'); }
            finally { btn.disabled = false; btn.innerHTML = "I've Paid"; }
        }
        function cancelPaymentUI() { document.getElementById('paymentSection').style.display = 'none'; document.getElementById('statusDisplay').style.display = 'none'; }
        async function cancelOrder(orderId) {
            if (!currentUser) return;
            if (!confirm('Cancel this project? This will mark the sprint as cancelled.')) return;
            try {
                const updates = {
                    status: 'Cancelled',
                    cancelledAt: new Date().toISOString(),
                    cancelledBy: 'Client (' + (currentUser.email || 'User') + ')',
                    cancelReason: 'Client requested cancellation from project manager',
                    tokenStatus: 'Cancelled',
                    updatedAt: new Date().toISOString()
                };
                await db.ref('users/' + currentUser.uid + '/orders/' + orderId).update(updates);
                if (_userOrdersCache[orderId]) {
                    Object.assign(_userOrdersCache[orderId], updates);
                }
                trackById(orderId);
            } catch (err) { alert('Failed to cancel order: ' + err.message); }
        }
        function downloadWebsite(url) {
            const u = url || window.currentWebsiteUrl; if (!u) { alert('Download not available yet'); return; }
            const a = document.createElement('a'); a.href = u; a.download = 'website.zip'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
        }
        function openPreview(url) {
            const u = url || window.currentPreviewUrl || window.currentWebsiteUrl; if (!u) { alert('Preview not available yet'); return; }
            window.open(u, '_blank');
        }
        function viewWebsite() { openPreview(); }

        /* ── REVIEWS SYSTEM ── */
        let _reviewRating = 0; let _reviewOrderId = null; let _reviewOrderCategory = null;
        function openReviewModal(orderId, category) {
            _reviewRating = 0; _reviewOrderId = orderId || null; _reviewOrderCategory = category || '';
            setRating(0); document.getElementById('reviewText').value = ''; document.getElementById('reviewName').value = '';
            document.getElementById('reviewMsg').className = 'auth-msg-noir'; document.getElementById('reviewMsg').textContent = '';
            if (category) document.getElementById('reviewCategory').value = category;
            document.getElementById('reviewModal').classList.add('active');
        }
        function closeReviewModal() { document.getElementById('reviewModal').classList.remove('active'); }
        function goToReview() {
            if (!currentUser) { openLoginModal(); return; }
            openReviewModal(null, '');
            switchView('homePageView');
        }
        function setRating(val) {
            _reviewRating = val;
            document.querySelectorAll('#starPicker span').forEach((s, i) => { s.classList.toggle('active', i < val); });
        }
        async function submitReview() {
            const msgEl = document.getElementById('reviewMsg');
            if (!currentUser) { msgEl.textContent = 'Please sign in to leave a review.'; msgEl.className = 'auth-msg-noir error show'; return; }
            if (_reviewRating === 0) { msgEl.textContent = 'Please select a star rating.'; msgEl.className = 'auth-msg-noir error show'; return; }
            const reviewText = document.getElementById('reviewText').value.trim();
            if (!reviewText) { msgEl.textContent = 'Please write a short review.'; msgEl.className = 'auth-msg-noir error show'; return; }
            const reviewerName = document.getElementById('reviewName').value.trim() || 'Anonymous';
            const category = document.getElementById('reviewCategory').value || _reviewOrderCategory || '';
            const reviewData = { uid: currentUser.uid, email: currentUser.email, name: reviewerName, rating: _reviewRating, text: reviewText, category: category, orderId: _reviewOrderId || null, createdAt: new Date().toISOString() };
            try {
                await db.ref('reviews').push(reviewData);
                msgEl.textContent = 'Thank you! Your review has been submitted.'; msgEl.className = 'auth-msg-noir success show';
                setTimeout(() => closeReviewModal(), 1800);
            } catch (err) { msgEl.textContent = 'Failed to submit review.'; msgEl.className = 'auth-msg-noir error show'; }
        }

        let _reviewsExpanded = false;
        function loadReviews() {
            db.ref('reviews').on('value', (snap) => {
                _reviewsExpanded = false;
                const grid = document.getElementById('reviewsGrid');
                if (!snap.exists()) {
                    grid.innerHTML = `<div id="noReviews" style="grid-column:1/-1;text-align:center;padding:var(--space-3xl);color:var(--text-muted);"><p>No reviews yet — be the first to share your experience.</p></div>`;
                    document.getElementById('statReviews').textContent = '0'; document.getElementById('statAvgRating').textContent = '—';
                    return;
                }
                const reviews = snap.val();
                const arr = Object.values(reviews).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                const totalRating = arr.reduce((sum, r) => sum + (r.rating || 0), 0);
                document.getElementById('statReviews').textContent = arr.length;
                const avgNum = (totalRating / arr.length).toFixed(1);
                document.getElementById('statAvgRating').textContent = avgNum + ' ★';
                const LIMIT = 3; const extra = arr.length - LIMIT;
                const starsHtml = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

                const cardsHtml = arr.map((r, idx) => {
                    const name = escHtml(r.name || 'Anonymous');
                    const initial = name.charAt(0).toUpperCase();
                    return `
                    <div class="review-noir ${idx >= LIMIT ? 'hidden-card' : ''}">
                        <div class="reviewer-profile-noir">
                            <div class="author-initial">${initial}</div>
                            <div>
                                <div style="font-weight:600;font-size:0.9rem;">${name}</div>
                                <div class="t-label">${new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                            </div>
                            <div class="stars-noir">${starsHtml(r.rating || 0)}</div>
                        </div>
                        <p class="review-text-noir">"${escHtml(r.text)}"</p>
                        ${r.category ? `<span class="badge badge-accent">${escHtml(r.category)}</span>` : ''}
                    </div>`;
                }).join('');

                const toggleBtn = document.getElementById('reviewsToggleBtn');
                if (toggleBtn) {
                    if (extra > 0) {
                        toggleBtn.style.display = 'inline-flex';
                        toggleBtn.innerHTML = `View All Reviews (+${extra} more)`;
                    } else {
                        toggleBtn.style.display = 'none';
                    }
                }
                grid.innerHTML = `<div id="noReviews" style="display:none;"></div>` + cardsHtml;
            });
        }
        function toggleAllReviews() {
            _reviewsExpanded = !_reviewsExpanded;
            const btn = document.getElementById('reviewsToggleBtn'); const cards = document.querySelectorAll('#reviewsGrid .hidden-card');
            cards.forEach(c => c.classList.toggle('revealed', _reviewsExpanded));
            if (_reviewsExpanded) { btn.innerHTML = 'Show Less'; }
            else { btn.innerHTML = `View All Reviews (+${cards.length} more)`; document.getElementById('reviews').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
        }
        function escHtml(str) { const d = document.createElement('div'); d.appendChild(document.createTextNode(String(str))); return d.innerHTML; }

        function loadSiteStats() {
            db.ref('siteStats').on('value', (snap) => {
                if (snap.exists()) {
                    const s = snap.val();
                    if (s.totalUsers !== undefined) document.getElementById('statUsers').textContent = s.totalUsers;
                    if (s.totalOrders !== undefined) document.getElementById('statOrders').textContent = s.totalOrders;
                } else {
                    if (currentUser) {
                        db.ref('users/' + currentUser.uid + '/orders').once('value', (oSnap) => {
                            document.getElementById('statOrders').textContent = oSnap.exists() ? Object.keys(oSnap.val()).length + '+' : '0';
                        });
                    } else { document.getElementById('statUsers').textContent = '—'; document.getElementById('statOrders').textContent = '—'; }
                }
            });
        }

        /* ── FORGOT PASSWORD ── */
        function toggleForgotPanel() {
            const panel = document.getElementById('forgotPanel');
            if (!panel) return;
            const isOpen = panel.classList.contains('show');
            panel.classList.toggle('show', !isOpen);
            if (!isOpen) {
                const loginEmailVal = document.getElementById('loginEmail').value.trim();
                if (loginEmailVal) document.getElementById('forgotEmail').value = loginEmailVal;
                document.getElementById('forgotEmail').focus();
            }
        }
        async function sendPasswordReset() {
            const email = document.getElementById('forgotEmail').value.trim(); const msgEl = document.getElementById('forgotMsg');
            if (!email) { msgEl.textContent = 'Please enter your email address.'; msgEl.className = 'auth-msg-noir error show'; return; }
            try {
                await auth.sendPasswordResetEmail(email);
                msgEl.textContent = 'Reset link sent! Check your inbox.'; msgEl.className = 'auth-msg-noir success show';
                document.getElementById('forgotEmail').value = '';
                setTimeout(() => { document.getElementById('forgotPanel').classList.remove('show'); msgEl.className = 'auth-msg-noir'; }, 3500);
            } catch (err) { msgEl.textContent = err.message; msgEl.className = 'auth-msg-noir error show'; }
        }

        /* ── LOGIN/SIGNUP ── */
        document.getElementById('loginForm').addEventListener('submit', async function (e) {
            e.preventDefault(); const btn = this.querySelector('button[type="submit"]'); btn.disabled = true; btn.innerHTML = 'Signing in...';
            try { await auth.signInWithEmailAndPassword(document.getElementById('loginEmail').value.trim(), document.getElementById('loginPassword').value); closeLoginModal(); }
            catch (err) { showMsg('loginMsg', err.message, 'error'); } finally { btn.disabled = false; btn.innerHTML = 'Sign In'; }
        });
        document.getElementById('signupForm').addEventListener('submit', async function (e) {
            e.preventDefault();
            const btn = this.querySelector('button[type="submit"]');
            const email = document.getElementById('signupEmail').value.trim();
            const dob = (document.getElementById('signupDob') || {}).value || '';
            const pwd = document.getElementById('signupPassword').value;
            const conf = document.getElementById('signupConfirm').value;
            const acceptedTerms = Boolean((document.getElementById('signupTermsCheck') || {}).checked);
            const confirmedAge18 = Boolean((document.getElementById('signupAgeCheck') || {}).checked);

            if (!email) { showMsg('signupMsg', 'Please enter a valid email address.', 'error'); return; }
            if (pwd.length < 6) { showMsg('signupMsg', 'Password must be at least 6 characters.', 'error'); return; }
            if (pwd !== conf) { showMsg('signupMsg', 'Passwords do not match.', 'error'); return; }

            // Client-side UX check
            const clientCheck = CodivAgeVerify.validateClientInputs({ dob, acceptedTerms, confirmedAge18 });
            if (!clientCheck.ok) {
                showMsg('signupMsg', clientCheck.error, 'error');
                return;
            }

            btn.disabled = true;
            btn.innerHTML = 'Verifying eligibility...';
            try {
                // Mandatory backend server-side 18+ age verification BEFORE creating account
                const verification = await CodivAgeVerify.verifyWithBackend({ email, dob: clientCheck.dob, acceptedTerms, confirmedAge18 });
                if (!verification.ok) {
                    showMsg('signupMsg', verification.error, 'error');
                    return;
                }

                btn.innerHTML = 'Creating account...';
                const cred = await auth.createUserWithEmailAndPassword(email, pwd);
                try {
                    await CodivAgeVerify.saveComplianceRecords(db, cred.user, {
                        name: '',
                        dob: clientCheck.dob,
                        verification
                    });
                } catch (dbErr) {
                    console.warn('[Compliance] Failed to save compliance record:', dbErr);
                }
                showMsg('signupMsg', 'Account created! Welcome to CODIV.', 'success');
                setTimeout(() => closeLoginModal(), 1200);
            } catch (err) {
                showMsg('signupMsg', err.message, 'error');
            } finally {
                btn.disabled = false;
                btn.innerHTML = 'Create Account';
            }
        });
        function showMsg(id, msg, type) {
            const el = document.getElementById(id); if (!el) return;
            if (typeof msg === 'string' && msg.includes('<')) { el.innerHTML = msg; }
            else { el.textContent = msg; }
            el.className = 'auth-msg-noir ' + type + ' show';
            if (type === 'success') setTimeout(() => el.classList.remove('show'), 6000);
        }

        /* ── CLIPBOARD & ORDER ID HELPERS ── */
        function copyOrderId(text, btn) {
            if (!text) return;
            const cleanText = text.trim();
            function onSuccess() {
                showToast('Order ID copied: ' + cleanText);
                if (btn) {
                    btn.classList.add('copied');
                    const label = btn.querySelector('.btn-id-label') || btn.querySelector('span');
                    const originalText = label ? label.textContent : btn.textContent;
                    if (label) label.textContent = 'Copied!';
                    else btn.textContent = 'Copied!';
                    setTimeout(() => {
                        btn.classList.remove('copied');
                        if (label) label.textContent = originalText;
                        else btn.textContent = originalText;
                    }, 2000);
                }
            }
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(cleanText).then(onSuccess).catch(() => {
                    fallbackCopy(cleanText, onSuccess);
                });
            } else {
                fallbackCopy(cleanText, onSuccess);
            }
        }

        function fallbackCopy(text, cb) {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.top = '-9999px';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            try {
                document.execCommand('copy');
                if (cb) cb();
            } catch (e) {
                alert('Order ID: ' + text);
            }
            document.body.removeChild(ta);
        }

        function toggleOrderIdView(elementId, btn, fullId) {
            const el = document.getElementById(elementId);
            if (!el) return;
            const isFull = el.getAttribute('data-view') === 'full';
            const label = btn ? (btn.querySelector('.btn-id-label') || btn.querySelector('span')) : null;
            if (isFull) {
                el.textContent = fullId.substring(0, 12) + '...';
                el.setAttribute('data-view', 'short');
                if (label) label.textContent = 'Show Full';
                if (btn) btn.setAttribute('title', 'Show full Order ID');
            } else {
                el.textContent = fullId;
                el.setAttribute('data-view', 'full');
                if (label) label.textContent = 'Shorten';
                if (btn) btn.setAttribute('title', 'Shorten Order ID');
            }
        }

        let _toastTimer = null;
        function showToast(msg) {
            let toastEl = document.getElementById('globalToast');
            if (!toastEl) {
                toastEl = document.createElement('div');
                toastEl.id = 'globalToast';
                toastEl.className = 'toast-noir toast-success';
                toastEl.innerHTML = '<span class="toast-icon">✓</span><span id="globalToastMsg"></span>';
                document.body.appendChild(toastEl);
            }
            const msgEl = document.getElementById('globalToastMsg');
            if (msgEl) msgEl.textContent = msg;
            toastEl.classList.add('show');
            clearTimeout(_toastTimer);
            _toastTimer = setTimeout(() => {
                toastEl.classList.remove('show');
            }, 3000);
        }

        /* ── MOBILE MENU ── */
        function toggleMobileMenu() {
            const menu = document.getElementById('mobileMenu');
            const burger = document.getElementById('hamburger');
            if (!menu) return;
            const willOpen = !(menu.classList.contains('open') || menu.classList.contains('active'));
            menu.classList.toggle('open', willOpen);
            menu.classList.toggle('active', willOpen);
            if (burger) {
                burger.classList.toggle('open', willOpen);
                burger.classList.toggle('active', willOpen);
                burger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            }
            document.body.style.overflow = willOpen ? 'hidden' : '';
        }
        function closeMobileMenu() {
            const menu = document.getElementById('mobileMenu');
            const burger = document.getElementById('hamburger');
            if (menu) {
                menu.classList.remove('open');
                menu.classList.remove('active');
            }
            if (burger) {
                burger.classList.remove('open');
                burger.classList.remove('active');
                burger.setAttribute('aria-expanded', 'false');
            }
            document.body.style.overflow = '';
        }
        window.toggleMobileMenu = toggleMobileMenu;
        window.closeMobileMenu = closeMobileMenu;
        function syncMobileAuth(user) {
            const mobileLoginBtn = document.getElementById('mobileLoginBtn');
            const mobileUserInfo = document.getElementById('mobileUserInfo');
            const mobileSellerPanelBtn = document.getElementById('mobileSellerPanelBtn');
            const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
            if (user) {
                if (mobileLoginBtn) {
                    mobileLoginBtn.classList.add('hidden');
                    mobileLoginBtn.style.display = 'none';
                }
                if (mobileUserInfo) {
                    mobileUserInfo.classList.remove('hidden');
                    mobileUserInfo.style.display = 'flex';
                    let userName = user.displayName;
                    if (!userName && user.email) {
                        const handle = user.email.split('@')[0];
                        userName = handle.replace(/[._-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                    }
                    if (!userName) userName = 'User';
                    mobileUserInfo.textContent = 'Signed in as ' + userName;
                }
                if (mobileSellerPanelBtn) mobileSellerPanelBtn.style.display = (ADMIN_EMAILS.includes(user.email)) ? 'block' : 'none';
                if (mobileLogoutBtn) mobileLogoutBtn.style.display = 'block';
            } else {
                if (mobileLoginBtn) {
                    mobileLoginBtn.classList.remove('hidden');
                    mobileLoginBtn.style.display = 'block';
                }
                if (mobileUserInfo) {
                    mobileUserInfo.classList.add('hidden');
                    mobileUserInfo.style.display = 'none';
                }
                if (mobileSellerPanelBtn) mobileSellerPanelBtn.style.display = 'none';
                if (mobileLogoutBtn) mobileLogoutBtn.style.display = 'none';
            }
        }

        /* ── SCROLL NAV + CLOSE MENU ON OUTSIDE CLICK ── */
        document.addEventListener('click', function (e) {
            const nav = document.querySelector('.nav-editorial');
            if (nav && !nav.contains(e.target) && !document.getElementById('mobileMenu').contains(e.target) && document.getElementById('mobileMenu').classList.contains('open')) closeMobileMenu();
        });

        /* ── INIT ── */
        document.addEventListener('DOMContentLoaded', () => {
            // Modal outside click close (with null guards)
            const loginModal = document.getElementById('loginModal');
            if (loginModal) loginModal.addEventListener('click', function (e) { if (e.target === this) closeLoginModal(); });
            const sellerModal = document.getElementById('sellerModal');
            if (sellerModal) sellerModal.addEventListener('click', function (e) { if (e.target === this) closeSellerPanel(); });
            const tokenModal = document.getElementById('tokenModal');
            if (tokenModal) tokenModal.addEventListener('click', function (e) { if (e.target === this) closeTokenModal(); });
            const reviewModal = document.getElementById('reviewModal');
            if (reviewModal) reviewModal.addEventListener('click', function (e) { if (e.target === this) closeReviewModal(); });

            // Close active modals with Escape key
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    if (loginModal && loginModal.classList.contains('active')) closeLoginModal();
                    if (sellerModal && sellerModal.classList.contains('active')) closeSellerPanel();
                    if (tokenModal && tokenModal.classList.contains('active')) closeTokenModal();
                    if (reviewModal && reviewModal.classList.contains('active')) closeReviewModal();
                    const orderFileModal = document.getElementById('orderFileModal');
                    if (orderFileModal && orderFileModal.classList.contains('active')) closeOrderFileModal();
                }
            });

            if (typeof CodivAgeVerify !== 'undefined') CodivAgeVerify.setMaxDobToday('signupDob');
            loadReviews();
            loadSiteStats();

            // Scroll-aware nav
            window.addEventListener('scroll', () => {
                const nav = document.getElementById('mainNav');
                if (!nav) return;
                if (window.scrollY > 50) nav.classList.add('nav-scrolled');
                else nav.classList.remove('nav-scrolled');
            });

            // Scroll reveal
            const revealObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                    }
                });
            }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

            document.querySelectorAll('.reveal, .stagger-children').forEach(el => revealObserver.observe(el));

            // Dynamic Spotlight Mouse Glow for Cards
            document.querySelectorAll('.spotlight-card').forEach(card => {
                card.addEventListener('mousemove', (e) => {
                    const rect = card.getBoundingClientRect();
                    card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
                    card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
                });
            });

            // Interactive 3D perspective tilt on AI & Automation store cards
            document.querySelectorAll('.ai-agent-card').forEach(card => {
                card.addEventListener('mousemove', (e) => {
                    const rect = card.getBoundingClientRect();
                    const x = (e.clientX - rect.left) / rect.width - 0.5;
                    const y = (e.clientY - rect.top) / rect.height - 0.5;
                    card.style.transform = `perspective(900px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-6px)`;
                });
                card.addEventListener('mouseleave', () => {
                    card.style.transform = '';
                });
            });

            // Init 3D WebGL Hero Masterpiece, Reviews Canvas, Categories, & Package Models
            if (typeof initHero3DScene === 'function') {
                initHero3DScene('hero3dCanvas');
                initHero3DScene('order3dCanvas');
            }
            if (typeof initReviewsCanvas === 'function') initReviewsCanvas();
            if (typeof initCategory3DModels === 'function') initCategory3DModels();
            if (typeof initAiAutomation3DModels === 'function') initAiAutomation3DModels();
            if (typeof initPackage3DModels === 'function') initPackage3DModels();
        });


        function openLoginModal(defaultTab) {
            const modal = document.getElementById('loginModal');
            if (!modal) return;
            if (typeof closeMobileMenu === 'function') closeMobileMenu();
            modal.classList.add('active');
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
            if (defaultTab === 'signup') {
                switchTab('signup');
            } else {
                switchTab('login');
            }
            setTimeout(() => {
                const focusTarget = document.getElementById(defaultTab === 'signup' ? 'signupEmail' : 'loginEmail');
                if (focusTarget) focusTarget.focus();
            }, 80);
        }
        function closeLoginModal() {
            const modal = document.getElementById('loginModal');
            if (!modal) return;
            modal.classList.remove('active');
            modal.style.display = '';
            document.body.style.overflow = '';
            ['loginMsg', 'signupMsg', 'forgotMsg'].forEach(id => {
                const el = document.getElementById(id);
                if (el) { el.className = 'auth-msg-noir'; el.textContent = ''; }
            });
            const forgotPanel = document.getElementById('forgotPanel');
            if (forgotPanel) forgotPanel.classList.remove('show');
        }
        function switchTab(tab, e) {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            document.querySelectorAll('.tab-content-noir').forEach(el => el.classList.remove('active'));
            document.querySelectorAll('.tab-btn-noir').forEach(el => el.classList.remove('active'));
            const tabEl = document.getElementById(tab + 'Tab');
            if (tabEl) tabEl.classList.add('active');
            if (e && e.currentTarget) {
                e.currentTarget.classList.add('active');
            } else {
                const targetBtn = document.querySelector(`.tab-btn-noir[data-tab="${tab}"]`);
                if (targetBtn) targetBtn.classList.add('active');
            }
        }
        function logoutUser() { auth.signOut(); }

        // Expose key UI actions globally for inline handlers
        window.openLoginModal = openLoginModal;
        window.closeLoginModal = closeLoginModal;
        window.switchTab = switchTab;
        window.toggleForgotPanel = toggleForgotPanel;
        window.filterAiCatalog = filterAiCatalog;
        window.orderAutomationPreset = orderAutomationPreset;
    

        /* ── INTERACTIVE QR CODE GENERATOR MODAL & HELPERS ── */
        window.copyUpiText = function (elementId) {
            const el = document.getElementById(elementId);
            if (!el) return;
            const text = el.textContent.replace('UPI ID:', '').trim();
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                    alert('Copied UPI ID to clipboard: ' + text);
                }).catch(() => {
                    prompt('Copy UPI ID:', text);
                });
            } else {
                prompt('Copy UPI ID:', text);
            }
        };

