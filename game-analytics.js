'use strict';

const { computeNemesisFromQuestionLog } = require('./nemesis');
const {
    postgresEnabled,
    ensurePool,
    persistGameArchiveRows,
    fetchPlayerNemesisAggregate,
    fetchPlayerGameRollup
} = require('./db');

function collectGamePlayers(game) {
    const out = new Map();
    const add = (stableId, name, score, lkAccountId) => {
        const id = String(stableId || '').trim();
        if (!id) return;
        const prev = out.get(id);
        const nextScore = Math.max(Number(score) || 0, prev ? prev.finalScore : 0);
        const coat = game.coatsByStableId && typeof game.coatsByStableId.get === 'function'
            ? game.coatsByStableId.get(id)
            : null;
        const lk = lkAccountId || prev?.lkAccountId || null;
        out.set(id, {
            playerId: id,
            playerName: String(name || prev?.playerName || id),
            finalScore: nextScore,
            sheepCoat: coat != null ? Number(coat) : null,
            lkAccountId: lk ? String(lk) : null
        });
    };

    if (game && game.players) {
        for (const p of game.players.values()) {
            const stable = p.stableId || p.id;
            const cumulative = game.scoresByStableId && game.scoresByStableId.get(stable);
            add(stable, p.name, cumulative != null ? cumulative : p.score, p.lkAccountId);
        }
    }
    if (Array.isArray(game && game.standingsRoster)) {
        for (const p of game.standingsRoster) {
            add(p.stableId || p.id, p.name, p.score);
        }
    }
    if (game && game.scoresByStableId) {
        for (const [stable, score] of game.scoresByStableId.entries()) {
            if (!out.has(stable)) add(stable, stable, score);
        }
    }
    return [...out.values()];
}

function flattenQuestionAnswers(questionLog, players) {
    const nameByStable = new Map(players.map((p) => [p.playerId, p.playerName]));
    const rows = [];
    for (const entry of questionLog || []) {
        const questionIndex = Number(entry.questionIndex) || 0;
        const pointsByStable = entry.pointsByStableId || {};
        const answersByStable = entry.answersByStableId || {};
        const categories = new Map();
        for (const group of entry.answerGroups || []) {
            const cat = group.category || 'uncategorized';
            for (const stableId of group.playerStableIds || []) {
                categories.set(String(stableId), cat);
            }
        }
        const stableIds = new Set([
            ...Object.keys(pointsByStable),
            ...Object.keys(answersByStable),
            ...categories.keys()
        ]);
        for (const stableId of stableIds) {
            rows.push({
                questionIndex,
                playerId: stableId,
                playerName: nameByStable.get(stableId) || stableId,
                answerText: answersByStable[stableId] != null ? String(answersByStable[stableId]) : '',
                points: Number(pointsByStable[stableId]) || 0,
                category: categories.get(stableId) || null
            });
        }
    }
    return rows;
}

function buildGameArchive(game, phase) {
    const players = collectGamePlayers(game);
    const questionLog = Array.isArray(game.questionLog) ? game.questionLog : [];
    const nemesis = computeNemesisFromQuestionLog(questionLog, {
        players: players.map((p) => ({ stableId: p.playerId, id: p.playerId, name: p.playerName }))
    });
    const lostByPlayer = new Map(
        nemesis.summaries.map((row) => [row.playerId, Number(row.pointsLostToNemeses) || 0])
    );
    const playerStats = players.map((p) => ({
        ...p,
        pointsLostToNemeses: lostByPlayer.get(p.playerId) || 0
    }));

    return {
        gameCode: game.gameCode,
        hostName: game.hostId || null,
        phase: phase || game.gameState || 'archived',
        questionCount: questionLog.length,
        playerCount: players.length,
        questionLog,
        playerStats,
        questionAnswers: flattenQuestionAnswers(questionLog, players),
        nemesisLedger: nemesis.ledger,
        nemesisSummaries: nemesis.summaries
    };
}

async function persistGameArchive(game, phase) {
    if (!postgresEnabled() || !game || !game.gameCode) return { ok: false, reason: 'disabled' };
    const pool = await ensurePool();
    if (!pool) return { ok: false, reason: 'no-pool' };
    const archive = buildGameArchive(game, phase);
    try {
        await persistGameArchiveRows(archive);
        return { ok: true, playerCount: archive.playerCount };
    } catch (e) {
        console.warn('persistGameArchive failed:', e.message);
        return { ok: false, reason: 'error', message: e.message };
    }
}

async function playerNemesisReport(playerId, options) {
    if (!postgresEnabled()) return { enabled: false, playerId, topNemesis: null, nemeses: [], games: [] };
    const gameCode = options && options.gameCode ? String(options.gameCode) : null;
    const limit = Math.min(20, Math.max(1, Number(options && options.limit) || 5));
    const nemeses = await fetchPlayerNemesisAggregate(playerId, { gameCode, limit });
    const games = await fetchPlayerGameRollup(playerId, { limit: 10 });
    const top = nemeses[0] || null;
    return {
        enabled: true,
        playerId,
        pointsLostToNemeses: nemeses.reduce((sum, row) => sum + Number(row.points_taken || 0), 0),
        topNemesis: top
            ? {
                nemesisId: top.nemesis_id,
                nemesisName: top.nemesis_name,
                pointsTaken: Number(top.points_taken) || 0,
                times: Number(top.times) || 0
            }
            : null,
        nemeses: nemeses.map((row) => ({
            nemesisId: row.nemesis_id,
            nemesisName: row.nemesis_name,
            pointsTaken: Number(row.points_taken) || 0,
            times: Number(row.times) || 0
        })),
        games
    };
}

module.exports = {
    buildGameArchive,
    persistGameArchive,
    playerNemesisReport,
    collectGamePlayers
};