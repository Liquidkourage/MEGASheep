import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'public', 'grading-single.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const styleStart = html.indexOf('        .grading-interface {');
const styleEnd = html.indexOf('    </style>', styleStart);
if (styleStart < 0 || styleEnd < 0) throw new Error('Could not find grading board CSS');
const cssBody = html.slice(styleStart, styleEnd).replace(/\r\n/g, '\n');

const css = `/* Shared MEGASheep grading board. Used by /host Grade tab and /grading-single. */
${cssBody}

.grading-board .wrong-uncategorized-grid {
    grid-template-columns: 1fr;
}

@media (min-width: 900px) {
    .grading-board .wrong-uncategorized-grid {
        grid-template-columns: 1fr 1fr 1fr;
    }
}

.host-grade-mount .grading-interface {
    position: relative !important;
    top: auto !important;
    left: auto !important;
    inset: auto !important;
    width: 100% !important;
    height: auto !important;
    max-height: none !important;
    margin: 0;
    padding: 12px !important;
    z-index: auto !important;
    overflow: visible !important;
    background: rgba(0, 0, 0, 0.8) !important;
}

.host-grade-mount .grading-interface[style*="display: block"] {
    display: block !important;
    flex-direction: unset !important;
    align-items: unset !important;
    justify-content: unset !important;
    padding: 12px !important;
}

.host-grade-mount .grading-interface[style*="display: none"] {
    display: none !important;
}

.host-grade-mount .answer-bucket.uncategorized-bucket,
.host-grade-mount .answer-bucket.wrong-bucket {
    min-height: 0;
}

.host-grade-mount .uncategorized-bucket .answer-items,
.host-grade-mount .wrong-bucket .answer-items {
    min-height: 180px;
    max-height: min(50vh, 420px);
}

.host-grade-mount .correct-bucket .answer-items:not(.collapsed) {
    min-height: 80px;
}

.host-grade-mount .grading-controls-top {
    position: sticky;
    top: 0;
    z-index: 5;
    background: rgba(0, 0, 0, 0.88);
    padding: 8px 0;
}

.host-grade-mount .control-btn {
    min-height: 44px;
}

.host-grade-mount .sendback-bucket {
    border-color: #9b59b6;
    background: rgba(155, 89, 182, 0.12);
}

#gradeIdleNote {
    margin-bottom: 12px;
}
`;

fs.writeFileSync(path.join(root, 'public', 'grading-board.css'), css);

const scriptOpen = html.indexOf('        let socket = null;');
const scriptClose = html.lastIndexOf('    </script>');
if (scriptOpen < 0 || scriptClose < 0) throw new Error('Could not find grading script');
let body = html.slice(scriptOpen, scriptClose).replace(/\r\n/g, '\n');

body = body.replace(
    '        function closeGradingAfterCommit() {\n            try {',
    '        function closeGradingAfterCommit() {\n            if (isEmbedded()) return;\n            try {'
);

body = body.replace(
    `                if (phase === 'scoring' || phase === 'roundComplete' || phase === 'overallLeaderboard' || phase === 'finished') {
                    discardGradingDraft();
                    closeGradingAfterCommit();
                    return;
                }`,
    `                if (phase === 'scoring' || phase === 'roundComplete' || phase === 'overallLeaderboard' || phase === 'finished') {
                    discardGradingDraft();
                    if (!isEmbedded()) closeGradingAfterCommit();
                    return;
                }`
);

body = body.replace(
    `            try { window.close(); } catch (_) {}
        }

        function backToGames() {`,
    `            if (!isEmbedded()) {
                try { window.close(); } catch (_) {}
            }
        }

        function backToGames() {`
);

body = body.replace(
    `        function updateConnectionStatus(connected) {
            const indicator = document.getElementById('connectionIndicator');
            const status = document.getElementById('connectionStatus');
            
            if (connected) {`,
    `        function updateConnectionStatus(connected) {
            if (isEmbedded()) return;
            const indicator = document.getElementById('connectionIndicator');
            const status = document.getElementById('connectionStatus');
            if (!indicator || !status) return;
            
            if (connected) {`
);

body = body.replace(
    `        // Event listeners
                    document.getElementById('applyCategorizationBtn').addEventListener('click', applyCategorization);
            document.getElementById('nextQuestionBtn').addEventListener('click', nextQuestion);`,
    `        // Event listeners
        document.getElementById('applyCategorizationBtn')?.addEventListener('click', applyCategorization);
        document.getElementById('nextQuestionBtn')?.addEventListener('click', nextQuestion);`
);

body = body.replace(
    `        document.addEventListener('DOMContentLoaded', () => {
            initializeConnection();`,
    `        document.addEventListener('DOMContentLoaded', () => {
            if (!isEmbedded()) initializeConnection();
            else setupDragAndDrop();`
);

body = body.replace(
    `                discardGradingDraft();
                socket.emit('requestState', { gameCode: currentGame.gameCode });`,
    `                discardGradingDraft();
                if (isEmbedded()) {
                    applyEmbeddedState(currentGame, { applied: true, epochChanged: true });
                }
                socket.emit('requestState', { gameCode: currentGame.gameCode });`
);

const wrapped = `/* Shared MEGASheep grading board. Standalone page owns the socket; host Grade tab reuses the host socket. */
(function (global) {
    'use strict';

    function isEmbedded() {
        return !!global.MEGASHEEP_GRADING_EMBEDDED;
    }

${body}

    function applyEmbeddedState(state, result) {
        if (!state || !state.gameCode) return;
        currentGame = state;
        try { applyQuestionIndex(state); } catch (_) {}
        if (Array.isArray(currentGame.currentAnswerGroups)) {
            currentGame.currentAnswerGroups = coalesceAnswerGroups(currentGame.currentAnswerGroups);
        } else {
            currentGame.currentAnswerGroups = [];
        }

        const phase = state.gameState;
        if (phase === 'scoring' || phase === 'roundComplete' || phase === 'overallLeaderboard' || phase === 'finished') {
            discardGradingDraft();
            return;
        }
        if (phase !== 'playing' && phase !== 'grading') return;

        showGradingWorkspace();
        updatePendingEditsBanner(state);

        const draftKey = state.gameCode + ':' + getCurrentQuestionIndex();
        if (draftKey !== gradingDraftEpoch) {
            gradingDraftEpoch = draftKey;
            lastRenderedQuestionIndex = null;
            clearGradingBuckets();
            try { updateGradingInterface(true); } catch (e) {
                console.warn('grading epoch render failed', e);
            }
            return;
        }
        try { syncMissingAnswerCards(); } catch (_) {}
    }

    global.toggleBucket = toggleBucket;
    if (typeof resyncGameData === 'function') global.resyncGameData = resyncGameData;
    if (typeof manualOpenGrading === 'function') global.manualOpenGrading = manualOpenGrading;
    if (typeof connectToManualGame === 'function') global.connectToManualGame = connectToManualGame;

    global.MEGASheepGrading = {
        attach: function (opts) {
            if (opts && opts.socket) socket = opts.socket;
            try { setupDragAndDrop(); } catch (_) {}
        },
        apply: function (state, result) {
            applyEmbeddedState(state, result || { applied: true, epochChanged: true });
        },
        discard: function () {
            try { discardGradingDraft(); } catch (_) {}
        }
    };
})(window);
`;

fs.writeFileSync(path.join(root, 'public', 'grading-board.js'), wrapped);
console.log('Wrote grading-board.css and grading-board.js');
