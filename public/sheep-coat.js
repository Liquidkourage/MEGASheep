'use strict';

/**
 * Sheep coat (1–3) for phone, host data, and TV — stored per stable player id when set.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.MEGASheepCoat = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const COAT_COUNT = 3;
    const COAT_STORAGE_PREFIX = 'megasheep.coat.v1:';

    function nameHash(value) {
        let hash = 2166136261;
        const text = String(value || '');
        for (let i = 0; i < text.length; i += 1) {
            hash ^= text.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return Math.abs(hash);
    }

    function coatKey(playerOrName) {
        if (playerOrName && typeof playerOrName === 'object') {
            return String(playerOrName.name || playerOrName.id || playerOrName.stableId || '');
        }
        return String(playerOrName || '');
    }

    function normalizeCoat(value) {
        const n = Math.round(Number(value));
        if (n >= 1 && n <= COAT_COUNT) return n;
        return null;
    }

    function defaultCoatFromKey(key) {
        return (nameHash(key) % COAT_COUNT) + 1;
    }

    function storageKey(playerId) {
        return COAT_STORAGE_PREFIX + String(playerId || '');
    }

    function readStoredCoat(playerId) {
        if (!playerId) return null;
        try {
            const raw = localStorage.getItem(storageKey(playerId));
            return normalizeCoat(raw);
        } catch (_) {
            return null;
        }
    }

    function writeStoredCoat(playerId, coat) {
        const normalized = normalizeCoat(coat);
        if (!playerId || !normalized) return null;
        try {
            localStorage.setItem(storageKey(playerId), String(normalized));
        } catch (_) {}
        return normalized;
    }

    function coatOf(playerOrName, options) {
        const objCoat = playerOrName && typeof playerOrName === 'object'
            ? normalizeCoat(playerOrName.coat)
            : null;
        if (objCoat) return objCoat;

        const playerId = options && options.playerId
            ? String(options.playerId)
            : (playerOrName && typeof playerOrName === 'object'
                ? String(playerOrName.stableId || playerOrName.playerId || '')
                : '');
        if (playerId) {
            const stored = readStoredCoat(playerId);
            if (stored) return stored;
        }

        return defaultCoatFromKey(coatKey(playerOrName));
    }

    return {
        COAT_COUNT,
        nameHash,
        coatOf,
        normalizeCoat,
        readStoredCoat,
        writeStoredCoat,
        defaultCoatFromKey
    };
}));