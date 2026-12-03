'use strict';

/**
 * Nemesis = another player who matched your correct answer and split the rarity pool.
 * Points lost on a question = solo score (Y) minus shared score (Z) when X players shared the bucket.
 */

function normalizeName(name) {
    return String(name || '').toLowerCase().trim();
}

function playerIdsFromGroup(group, nameToStable) {
    if (Array.isArray(group.playerStableIds) && group.playerStableIds.length) {
        return group.playerStableIds.map((id) => String(id)).filter(Boolean);
    }
    const names = Array.isArray(group.players) ? group.players : [];
    return names
        .map((n) => nameToStable.get(normalizeName(n)) || null)
        .filter(Boolean);
}

function buildNameToStableFromQuestionLog(questionLog) {
    const map = new Map();
    for (const entry of questionLog || []) {
        const pointsByStable = entry.pointsByStableId || {};
        const answersByStable = entry.answersByStableId || {};
        for (const stable of Object.keys(pointsByStable)) {
            if (stable && !map.has(stable)) map.set(stable, stable);
        }
        for (const stable of Object.keys(answersByStable)) {
            if (stable && !map.has(stable)) map.set(stable, stable);
        }
        for (const group of entry.answerGroups || []) {
            if (Array.isArray(group.playerStableIds)) {
                group.playerStableIds.forEach((id, i) => {
                    const name = group.players && group.players[i];
                    if (id && name) map.set(normalizeName(name), String(id));
                });
            }
        }
    }
    return map;
}

function mergeNameToStable(gamePlayers, questionLog) {
    const map = buildNameToStableFromQuestionLog(questionLog);
    for (const row of gamePlayers || []) {
        const stable = row.stableId || row.id;
        const name = row.name;
        if (stable && name) map.set(normalizeName(name), String(stable));
    }
    return map;
}

function computeNemesisFromQuestionLog(questionLog, options) {
    const nameToStable = options && options.nameToStable instanceof Map
        ? options.nameToStable
        : mergeNameToStable(options && options.players, questionLog);
    const stableToName = new Map();
    if (Array.isArray(options && options.players)) {
        for (const p of options.players) {
            const stable = String(p.stableId || p.id || '');
            if (stable) stableToName.set(stable, p.name || stable);
        }
    }

    const ledger = [];
    const byVictim = new Map();

    for (const entry of questionLog || []) {
        const questionIndex = Number(entry.questionIndex) || 0;
        for (const group of entry.answerGroups || []) {
            if (group.category !== 'correct') continue;
            const ids = playerIdsFromGroup(group, nameToStable);
            const X = ids.length || Number(group.count) || 0;
            if (X < 2) continue;
            const Y = Number(group.totalResponses) || 0;
            const Z = Number(group.points) || 0;
            if (!Y || Z <= 0) continue;
            const lost = Math.max(0, Y - Z);
            if (lost <= 0) continue;
            const share = lost / (X - 1);
            const sharedAnswer = String(group.answer || '').trim();

            for (const victimId of ids) {
                const victimName = stableToName.get(victimId) || victimId;
                if (!byVictim.has(victimId)) {
                    byVictim.set(victimId, {
                        playerId: victimId,
                        playerName: victimName,
                        pointsLost: 0,
                        nemeses: new Map()
                    });
                }
                const victimRow = byVictim.get(victimId);
                victimRow.pointsLost += lost;

                for (const nemesisId of ids) {
                    if (nemesisId === victimId) continue;
                    const nemesisName = stableToName.get(nemesisId) || nemesisId;
                    ledger.push({
                        questionIndex,
                        victimId,
                        victimName,
                        nemesisId,
                        nemesisName,
                        sharedAnswer,
                        pointsTaken: share,
                        victimPoints: Z,
                        soloPoints: Y,
                        overlapCount: X
                    });

                    const key = nemesisId;
                    if (!victimRow.nemeses.has(key)) {
                        victimRow.nemeses.set(key, {
                            nemesisId,
                            nemesisName,
                            pointsTaken: 0,
                            times: 0,
                            answers: []
                        });
                    }
                    const nem = victimRow.nemeses.get(key);
                    nem.pointsTaken += share;
                    nem.times += 1;
                    if (sharedAnswer && nem.answers.length < 8 && !nem.answers.includes(sharedAnswer)) {
                        nem.answers.push(sharedAnswer);
                    }
                }
            }
        }
    }

    const summaries = [];
    for (const row of byVictim.values()) {
        const nemesisList = [...row.nemeses.values()].sort(
            (a, b) => b.pointsTaken - a.pointsTaken || b.times - a.times
        );
        summaries.push({
            playerId: row.playerId,
            playerName: row.playerName,
            pointsLostToNemeses: Math.round(row.pointsLost * 100) / 100,
            topNemesis: nemesisList[0] || null,
            nemeses: nemesisList
        });
    }

    return { ledger, summaries };
}

function summarizeNemesisForPlayer(questionLog, playerId, options) {
    const { summaries, ledger } = computeNemesisFromQuestionLog(questionLog, options);
    const key = String(playerId || '');
    const row = summaries.find((s) => s.playerId === key);
    const events = ledger.filter((e) => e.victimId === key);
    return {
        playerId: key,
        summary: row || {
            playerId: key,
            pointsLostToNemeses: 0,
            topNemesis: null,
            nemeses: []
        },
        events
    };
}

module.exports = {
    computeNemesisFromQuestionLog,
    summarizeNemesisForPlayer,
    mergeNameToStable,
    buildNameToStableFromQuestionLog
};