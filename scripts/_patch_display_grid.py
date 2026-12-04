from pathlib import Path

p = Path(r"C:\Users\liqui\MEGASheep\public\display.html")
text = p.read_text(encoding="utf-8")
start = text.find("        function generatePlayerListDisplay(players) {")
end = text.find("        function generateAnswersDisplay(answerGroups) {")
if start < 0 or end < 0:
    raise SystemExit(f"markers not found start={start} end={end}")

new_fn = r'''        function layoutLobbyPlayers() {
            const pane = document.querySelector('.display-players');
            if (!pane || !gameState) return;
            pane.innerHTML = generatePlayerListDisplay(gameState.players || []);
        }

        function generatePlayerListDisplay(players) {
            if (!players || players.length === 0) {
                lastPlayerCount = 0;
                return '<p class="tv-empty">Waiting for players…</p>';
            }

            const totalPlayers = players.length;
            const pane = document.querySelector('.display-players');
            const rect = pane ? pane.getBoundingClientRect() : {
                width: window.innerWidth * 0.58,
                height: window.innerHeight * 0.82
            };
            const gap = 14;
            const availableWidth = Math.max(240, rect.width);
            const availableHeight = Math.max(180, rect.height);

            let best = { cols: 1, rows: totalPlayers, score: -1 };
            const maxCols = Math.min(totalPlayers, 10);
            for (let cols = 1; cols <= maxCols; cols++) {
                const rows = Math.ceil(totalPlayers / cols);
                const cellW = (availableWidth - gap * (cols - 1)) / cols;
                const cellH = (availableHeight - gap * (rows - 1)) / rows;
                if (cellW < 140 || cellH < 64) continue;
                const area = cellW * cellH;
                const ratioPenalty = Math.abs((cellW / Math.max(cellH, 1)) - 1.7);
                const score = area - ratioPenalty * 80;
                if (score > best.score) best = { cols, rows, score };
            }
            if (best.score < 0) {
                best.cols = Math.max(1, Math.round(Math.sqrt(totalPlayers * (availableWidth / Math.max(1, availableHeight)))));
                best.rows = Math.ceil(totalPlayers / best.cols);
            }

            if (players.length < lastPlayerCount) lastPlayerCount = 0;

            let html = `<div class="parent-container"><div class="stable-players-grid" style="grid-template-columns: repeat(${best.cols}, minmax(0, 1fr)); grid-template-rows: repeat(${best.rows}, minmax(0, 1fr));">`;

            players.forEach((player, index) => {
                const specialClasses = player.isHost ? ' host-player' : '';
                const isNewCard = index >= lastPlayerCount;
                const animationDelay = isNewCard ? ((index - lastPlayerCount) % 20) * 40 : 0;
                html += `
                    <div class="modern-player-card${specialClasses}" style="
                        display:flex;
                        flex-direction:column;
                        justify-content:center;
                        align-items:center;
                        background:linear-gradient(135deg, rgba(0, 123, 255, 0.2), rgba(0, 86, 179, 0.15));
                        border:2px solid rgba(0, 123, 255, 0.4);
                        ${isNewCard ? `animation:cardSlideIn 0.45s ease-out forwards;animation-delay:${animationDelay}ms;opacity:0;` : 'opacity:1;'}
                    ">
                        <span class="modern-player-name">${player.name}</span>
                    </div>
                `;
            });

            html += '</div></div>';
            lastPlayerCount = players.length;
            return html;
        }

'''

p.write_text(text[:start] + new_fn + text[end:], encoding="utf-8")
print("replaced player grid", end - start)
