/**
 * CODIV OS — Shared 18+ Age Verification & Terms Acceptance Module
 * Used by both index.html (js/app.js) and profile.html.
 *
 * Security notes:
 * - Client-side validation improves UX ONLY; it is NOT the source of truth.
 * - Registration ALWAYS calls the backend endpoint POST /api/v1/auth/verify-registration
 *   before creating a Firebase account, so underage or tampered requests are rejected server-side.
 */
(function (global) {
    'use strict';

    const TERMS_VERSION = '1.0';
    const UNDERAGE_MESSAGE = 'Sorry, you must be at least 18 years old to create a CODIV account. Registration is currently unavailable for users under 18.';
    const VERIFY_API_URL = 'https://site-l05d.onrender.com/api/v1/auth/verify-registration';

    function parseStrictDob(dobStr) {
        if (typeof dobStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr.trim())) {
            return null;
        }
        const [y, m, d] = dobStr.trim().split('-').map(Number);
        if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return null;
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== (m - 1) || dt.getUTCDate() !== d) {
            return null;
        }
        return { y, m, d, date: dt };
    }

    function calculateAgeUtc(dobStr, nowDate) {
        const parsed = parseStrictDob(dobStr);
        if (!parsed) return { valid: false, reason: 'Please enter a valid date of birth.' };
        const now = nowDate || new Date();
        const ny = now.getUTCFullYear();
        const nm = now.getUTCMonth() + 1;
        const nd = now.getUTCDate();
        if (parsed.y > ny || (parsed.y === ny && parsed.m > nm) || (parsed.y === ny && parsed.m === nm && parsed.d > nd)) {
            return { valid: false, reason: 'Date of birth cannot be in the future.' };
        }
        let age = ny - parsed.y;
        if (nm < parsed.m || (nm === parsed.m && nd < parsed.d)) {
            age -= 1;
        }
        return { valid: true, age, dob: dobStr.trim() };
    }

    function validateClientInputs({ dob, acceptedTerms, confirmedAge18 }) {
        if (!dob || !String(dob).trim()) {
            return { ok: false, error: 'Please select your Date of Birth.' };
        }
        const ageCheck = calculateAgeUtc(dob);
        if (!ageCheck.valid) {
            return { ok: false, error: ageCheck.reason };
        }
        if (ageCheck.age < 18) {
            return { ok: false, code: 'UNDERAGE', error: UNDERAGE_MESSAGE };
        }
        if (!acceptedTerms) {
            return { ok: false, error: "Please read and agree to CODIV's Terms & Conditions." };
        }
        if (!confirmedAge18) {
            return { ok: false, error: 'Please confirm that you are at least 18 years old.' };
        }
        return { ok: true, dob: ageCheck.dob };
    }

    async function verifyWithBackend({ email, dob, acceptedTerms, confirmedAge18 }) {
        const res = await fetch(VERIFY_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: String(email || '').trim().toLowerCase(),
                dob: String(dob || '').trim(),
                acceptedTerms: Boolean(acceptedTerms),
                confirmedAge18: Boolean(confirmedAge18),
                termsVersion: TERMS_VERSION
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
            return {
                ok: false,
                code: data.code || 'VERIFICATION_FAILED',
                error: data.error || 'Could not verify eligibility. Please try again.'
            };
        }
        return {
            ok: true,
            termsVersion: data.termsVersion || TERMS_VERSION,
            acceptedAt: data.acceptedAt || new Date().toISOString(),
            verificationToken: data.verificationToken || ''
        };
    }

    async function saveComplianceRecords(db, user, { name, dob, verification }) {
        const uid = user.uid;
        const email = user.email || '';
        const acceptedAt = verification.acceptedAt || new Date().toISOString();

        // Data minimization:
        // - Profile keeps only verification flags (NO raw DOB exposed on profile node)
        await db.ref('users/' + uid + '/profile').update({
            name: name || user.displayName || '',
            email: email,
            ageVerified18: true,
            termsVersion: verification.termsVersion || TERMS_VERSION,
            termsAcceptedAt: acceptedAt
        });

        // - Private owner-only compliance record stores ONLY minimized eligibility & consent metadata
        //   (raw Date of Birth is verified server-side and discarded — NOT persisted in Firebase RTDB)
        await db.ref('users/' + uid + '/compliance').set({
            ageVerified18: true,
            ageVerifiedAt: acceptedAt,
            verificationPolicyVersion: verification.termsVersion || TERMS_VERSION,
            serverVerified: true,
            verificationToken: verification.verificationToken || '',
            termsVersion: verification.termsVersion || TERMS_VERSION,
            termsAccepted: true,
            termsAcceptedAt: acceptedAt,
            ageConfirmed18: true
        });
    }

    function setMaxDobToday(inputId) {
        const el = document.getElementById(inputId);
        if (!el) return;
        const now = new Date();
        const yyyy = now.getUTCFullYear();
        const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(now.getUTCDate()).padStart(2, '0');
        el.setAttribute('max', `${yyyy}-${mm}-${dd}`);
        el.setAttribute('min', '1900-01-01');
    }

    global.CodivAgeVerify = {
        TERMS_VERSION,
        UNDERAGE_MESSAGE,
        VERIFY_API_URL,
        parseStrictDob,
        calculateAgeUtc,
        validateClientInputs,
        verifyWithBackend,
        saveComplianceRecords,
        setMaxDobToday
    };
})(window);
