'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { computeNemesisFromQuestionLog } = require('./nemesis');

test('splits rarity theft when two players share a correct answer', () => {
    const questionLog = [{
        questionIndex: 0,
        answerGroups: [{
            category: 'correct',
            answer: 'Oklahoma',
            count: 2,
            points: 5,
            totalResponses: 10,
            players: ['Alice', 'Bob'],
            playerStableIds: ['p-alice', 'p-bob']
        }]
    }];
    const { ledger, summaries } = computeNemesisFromQuestionLog(questionLog, { players: [
        { stableId: 'p-alice', name: 'Alice' },
        { stableId: 'p-bob', name: 'Bob' }
    ] });
    assert.equal(ledger.length, 2);
    assert.equal(ledger[0].pointsTaken, 5);
    const alice = summaries.find((s) => s.playerId === 'p-alice');
    assert.ok(alice);
    assert.equal(alice.pointsLostToNemeses, 5);
    assert.equal(alice.topNemesis.nemesisId, 'p-bob');
});

test('unique correct answer produces no nemesis rows', () => {
    const questionLog = [{
        questionIndex: 1,
        answerGroups: [{
            category: 'correct',
            answer: 'Tesla',
            count: 1,
            points: 10,
            totalResponses: 10,
            players: ['Alice'],
            playerStableIds: ['p-alice']
        }]
    }];
    const { ledger } = computeNemesisFromQuestionLog(questionLog, {});
    assert.equal(ledger.length, 0);
});