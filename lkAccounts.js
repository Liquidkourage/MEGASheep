'use strict';

/**
 * Optional bridge to accounts.liquidkourage.com for MEGASheep (guest-first; no local password DB).
 */

const crypto = require('crypto');

const COOKIE_NAME = 'lk_player';

function currentEnv() {
    return {
        url: String(process.env.LK_ACCOUNTS_URL || '').trim().replace(/\/$/, ''),
        serviceKey: String(process.env.LK_ACCOUNTS_SERVICE_KEY || '').trim(),
        jwtSecret: String(process.env.LK_JWT_SECRET || '').trim(),
        cookieDomain: String(process.env.LK_COOKIE_DOMAIN || '').trim(),
    };
}

function isBridgeEnabled() {
    const env = currentEnv();
    return Boolean(env.url && env.serviceKey && env.jwtSecret);
}

function accountsUrl() {
    return isBridgeEnabled() ? currentEnv().url : String(process.env.LK_ACCOUNTS_URL || '').trim().replace(/\/$/, '');
}

function readLkCookie(req) {
    if (!req) return '';
    if (req.cookies && typeof req.cookies[COOKIE_NAME] === 'string' && req.cookies[COOKIE_NAME]) {
        return req.cookies[COOKIE_NAME];
    }
    const header = req.headers && req.headers.cookie;
    if (!header || typeof header !== 'string') return '';
    for (const part of header.split(';')) {
        const i = part.indexOf('=');
        if (i === -1) continue;
        if (part.slice(0, i).trim() !== COOKIE_NAME) continue;
        try {
            return decodeURIComponent(part.slice(i + 1).trim());
        } catch (_) {
            return '';
        }
    }
    return '';
}

function identityIdFromToken(token, secret) {
    if (!token || !secret) return null;
    const parts = String(token).split('.');
    if (parts.length !== 3) return null;
    const expected = crypto.createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest('base64url');
    const left = Buffer.from(parts[2]);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        if (!payload || payload.typ !== 'lk-player' || typeof payload.sub !== 'string') return null;
        if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) return null;
        return payload.sub;
    } catch (_) {
        return null;
    }
}

function resolveAccountIdFromRequest(req) {
    if (!isBridgeEnabled()) return null;
    const secret = currentEnv().jwtSecret;
    return identityIdFromToken(readLkCookie(req), secret);
}

async function fetchIdentity(accountId) {
    if (!isBridgeEnabled() || !accountId) return null;
    const env = currentEnv();
    try {
        const response = await fetch(`${env.url}/v1/internal/identities/${encodeURIComponent(accountId)}`, {
            headers: { 'X-LK-Service-Key': env.serviceKey },
            signal: AbortSignal.timeout(4000),
        });
        if (!response.ok) return null;
        return await response.json();
    } catch (_) {
        return null;
    }
}

async function resolveProfileFromRequest(req) {
    const id = resolveAccountIdFromRequest(req);
    if (!id) return null;
    const identity = await fetchIdentity(id);
    if (!identity || !identity.id) return null;
    return {
        id: String(identity.id),
        email: identity.email || '',
        displayName: String(identity.displayName || '').trim(),
    };
}

function forwardSetCookies(upstream, res) {
    if (!upstream || !res || typeof res.append !== 'function') return;
    const raw = typeof upstream.headers.getSetCookie === 'function'
        ? upstream.headers.getSetCookie()
        : (upstream.headers.get('set-cookie') ? [upstream.headers.get('set-cookie')] : []);
    for (const line of raw) {
        if (line) res.append('Set-Cookie', line);
    }
}

async function proxyToAccounts(req, res) {
    const env = currentEnv();
    if (!isBridgeEnabled()) {
        return res.status(404).json({ error: 'not_found', message: 'Accounts bridge is not configured' });
    }
    const suffix = String(req.url || '').split('?')[0] || '/';
    const query = String(req.url || '').includes('?') ? `?${String(req.url).split('?')[1]}` : '';
    const target = `${env.url}${suffix}${query}`;
    const headers = {
        ...(req.headers.cookie ? { Cookie: req.headers.cookie } : {}),
        ...(req.headers['content-type'] ? { 'Content-Type': req.headers['content-type'] } : {}),
    };
    const init = { method: req.method, headers, redirect: 'manual' };
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body && Object.keys(req.body).length) {
        init.body = JSON.stringify(req.body);
        headers['Content-Type'] = 'application/json';
    }
    try {
        const upstream = await fetch(target, { ...init, signal: AbortSignal.timeout(15000) });
        forwardSetCookies(upstream, res);
        res.status(upstream.status);
        const type = upstream.headers.get('content-type');
        if (type) res.set('Content-Type', type);
        res.set('Cache-Control', 'private, no-store');
        const text = await upstream.text();
        return res.send(text);
    } catch (err) {
        return res.status(502).json({
            error: 'upstream',
            message: err && err.message ? err.message : 'Could not reach the account service',
        });
    }
}

function clearSharedCookie(res) {
    if (!res || typeof res.append !== 'function') return;
    const env = currentEnv();
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    const domain = env.cookieDomain ? `; Domain=${env.cookieDomain}` : '';
    res.append('Set-Cookie', `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}${domain}`);
}

module.exports = {
    COOKIE_NAME,
    isBridgeEnabled,
    accountsUrl,
    readLkCookie,
    resolveAccountIdFromRequest,
    resolveProfileFromRequest,
    fetchIdentity,
    proxyToAccounts,
    clearSharedCookie,
};