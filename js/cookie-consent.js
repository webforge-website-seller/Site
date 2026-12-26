/**
 * CODIV Legal Center — Cookie Consent Management
 * - Equal-prominence Accept All / Reject Optional / Customize Preferences
 * - Optional categories (Functional, Analytics, Marketing) default to FALSE
 * - Persists preferences in localStorage and dispatches `codiv:cookie-consent-updated`
 * - Exposes window.CodivCookies.openPreferences() for persistent footer Cookie Settings link
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'codiv_cookie_consent_v1';
    const POLICY_VERSION = '1.0';

    function readPreferences() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return null;
            return {
                essential: true,
                functional: Boolean(parsed.functional),
                analytics: Boolean(parsed.analytics),
                marketing: Boolean(parsed.marketing),
                policyVersion: parsed.policyVersion || POLICY_VERSION,
                consentTimestamp: parsed.consentTimestamp || null
            };
        } catch {
            return null;
        }
    }

    function savePreferences({ functional, analytics, marketing }) {
        const record = {
            essential: true,
            functional: Boolean(functional),
            analytics: Boolean(analytics),
            marketing: Boolean(marketing),
            policyVersion: POLICY_VERSION,
            consentTimestamp: new Date().toISOString()
        };
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
        } catch { /* ignore storage errors */ }

        // Notify listeners so optional scripts only load with consent & honor withdrawal
        window.dispatchEvent(new CustomEvent('codiv:cookie-consent-updated', { detail: record }));
        hideBanner();
        hideModal();
        return record;
    }

    function injectUi() {
        if (document.getElementById('codivCookieBanner')) return;

        const banner = document.createElement('div');
        banner.id = 'codivCookieBanner';
        banner.className = 'cookie-banner';
        banner.setAttribute('role', 'dialog');
        banner.setAttribute('aria-label', 'Cookie Consent');
        banner.innerHTML = `
            <div>
                <h3 class="cookie-banner-title">Cookie Preferences</h3>
                <p class="cookie-banner-text">
                    We use essential storage to keep sign-in, security, and order flows working. Optional cookies remain off unless you choose to enable them. Read our <a href="cookie-policy.html">Cookie Policy</a>.
                </p>
            </div>
            <div class="cookie-banner-actions">
                <button type="button" class="cookie-btn" id="ccRejectBtn">Reject Optional</button>
                <button type="button" class="cookie-btn" id="ccCustomizeBtn">Customize Preferences</button>
                <button type="button" class="cookie-btn primary" id="ccAcceptAllBtn">Accept All</button>
            </div>
        `;
        document.body.appendChild(banner);

        const modal = document.createElement('div');
        modal.id = 'codivCookieModal';
        modal.className = 'modal-noir';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', 'Customize Cookie Preferences');
        modal.innerHTML = `
            <div class="modal-box" style="max-width:500px; max-height:90vh; overflow-y:auto;">
                <div class="modal-header">
                    <h2 style="font-size:1.2rem; font-weight:800; margin:0;">Cookie Settings</h2>
                    <button type="button" class="modal-close" id="ccModalClose" aria-label="Close Cookie Settings">✕</button>
                </div>
                <p style="font-size:0.84rem; color:#52525b; margin:0 0 14px; line-height:1.5;">
                    Manage optional categories below. You can change or withdraw your consent at any time via <strong>Cookie Settings</strong> in the footer. Policy v${POLICY_VERSION}.
                </p>
                <label class="cookie-pref-row">
                    <div>
                        <strong>Essential (Always Active)</strong>
                        <span>Required for login session state, security protection, and core site functionality.</span>
                    </div>
                    <input type="checkbox" class="cookie-pref-toggle" checked disabled aria-label="Essential cookies always active">
                </label>
                <label class="cookie-pref-row">
                    <div>
                        <strong>Functional (Optional)</strong>
                        <span>Remembers interface and display preferences across visits.</span>
                    </div>
                    <input type="checkbox" class="cookie-pref-toggle" id="ccToggleFunctional">
                </label>
                <label class="cookie-pref-row">
                    <div>
                        <strong>Analytics (Optional)</strong>
                        <span>Helps understand aggregate traffic and performance if analytics is enabled.</span>
                    </div>
                    <input type="checkbox" class="cookie-pref-toggle" id="ccToggleAnalytics">
                </label>
                <label class="cookie-pref-row">
                    <div>
                        <strong>Marketing (Optional)</strong>
                        <span>Reserved for future campaigns. No advertising cookies are currently active.</span>
                    </div>
                    <input type="checkbox" class="cookie-pref-toggle" id="ccToggleMarketing">
                </label>
                <div class="cookie-banner-actions" style="margin-top:16px;">
                    <button type="button" class="cookie-btn" id="ccModalRejectBtn">Reject Optional</button>
                    <button type="button" class="cookie-btn primary" id="ccModalSaveBtn">Save Preferences</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('ccRejectBtn').addEventListener('click', () => savePreferences({ functional: false, analytics: false, marketing: false }));
        document.getElementById('ccAcceptAllBtn').addEventListener('click', () => savePreferences({ functional: true, analytics: true, marketing: true }));
        document.getElementById('ccCustomizeBtn').addEventListener('click', openPreferences);
        document.getElementById('ccModalClose').addEventListener('click', hideModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) hideModal(); });
        document.getElementById('ccModalRejectBtn').addEventListener('click', () => savePreferences({ functional: false, analytics: false, marketing: false }));
        document.getElementById('ccModalSaveBtn').addEventListener('click', () => {
            savePreferences({
                functional: document.getElementById('ccToggleFunctional').checked,
                analytics: document.getElementById('ccToggleAnalytics').checked,
                marketing: document.getElementById('ccToggleMarketing').checked
            });
        });
    }

    function showBanner() {
        injectUi();
        const b = document.getElementById('codivCookieBanner');
        if (b) b.classList.add('show');
    }

    function hideBanner() {
        const b = document.getElementById('codivCookieBanner');
        if (b) b.classList.remove('show');
    }

    function openPreferences() {
        injectUi();
        const prefs = readPreferences() || { functional: false, analytics: false, marketing: false };
        document.getElementById('ccToggleFunctional').checked = Boolean(prefs.functional);
        document.getElementById('ccToggleAnalytics').checked = Boolean(prefs.analytics);
        document.getElementById('ccToggleMarketing').checked = Boolean(prefs.marketing);
        const modal = document.getElementById('codivCookieModal');
        if (modal) {
            modal.classList.add('active');
            modal.style.display = 'flex';
        }
    }

    function hideModal() {
        const modal = document.getElementById('codivCookieModal');
        if (modal) {
            modal.classList.remove('active');
            modal.style.display = '';
        }
    }

    function hasConsent(category) {
        if (category === 'essential') return true;
        const prefs = readPreferences();
        return Boolean(prefs && prefs[category]);
    }

    document.addEventListener('DOMContentLoaded', () => {
        injectUi();
        if (!readPreferences()) {
            showBanner();
        }
    });

    global.CodivCookies = {
        POLICY_VERSION,
        readPreferences,
        savePreferences,
        openPreferences,
        hasConsent
    };
})(window);
