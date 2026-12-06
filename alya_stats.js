// alya-stats.js
document.addEventListener("DOMContentLoaded", () => {
    // Ждем 100 миллисекунд, чтобы account.js успел нарисовать Мика в gamesList
    setTimeout(() => {
        const gamesList = document.getElementById("gamesList");
        if (!gamesList) return;

        const currentUser = localStorage.getItem('user_phone') || 'guest';
        
        const diffNames = { novice: "Новичок", amateur: "Любитель", master: "Мастер" };
        const songNames = { 
            auto: "Авто-бит", ode: "Ода к радости", jingle: "Jingle Bells", 
            elise: "Для Элизы", bday: "С днём рождения", twinkle: "Twinkle Twinkle", 
            jacques: "Братец Яков", custom: "Свой трек" 
        };

        let bestScores = {};

        // Ищем рекорды Али в памяти браузера
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            
            if (key.startsWith("alya_best_")) {
                let parts = key.replace("alya_best_", "").split("_");
                let diff, song;

                // Новый формат: alya_best_ЛОГИН_сложность_песня
                if (parts.length === 3 && parts[0] === currentUser) {
                    diff = parts[1];
                    song = parts[2];
                } 
                // Старый формат (если играли до обновлений)
                else if (parts.length === 2) {
                    diff = parts[0];
                    song = parts[1];
                } else {
                    continue;
                }

                const score = parseInt(localStorage.getItem(key), 10);
                // Оставляем только лучший рекорд для каждой песни
                if (score > 0 && (!bestScores[song] || score > bestScores[song].score)) {
                    bestScores[song] = { diff: diff, score: score };
                }
            }
        }

        const songs = Object.keys(bestScores);

        // Формируем блок для Али
        let html = `
            <h3 class="ach-head" style="margin-top: 30px; border-top: 1px solid var(--profile-line); padding-top: 20px;">🎵 Ритм с Алей</h3>
        `;

        if (songs.length === 0) {
            html += '<div class="empty-state">Вы ещё не играли с Алей.<br>Сыграйте в <a href="alya_play.html" style="font-size:inherit">ритм-игру</a> — результаты появятся здесь.</div>';
        } else {
            html += '<div class="ach-grid">';
            songs.forEach(song => {
                const data = bestScores[song];
                html += `
                    <div class="ach-card got">
                        <div class="ach-icon">🎵</div>
                        <div style="text-align: left;">
                            <div class="ach-title">${songNames[song] || song}</div>
                            <div class="ach-desc">
                                Рекорд: <b>${data.score}</b> очков<br>
                                Сложность: ${diffNames[data.diff] || data.diff}
                            </div>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
        }

        // Вставляем Алю В КОНЕЦ блока с Миком
        gamesList.insertAdjacentHTML('beforeend', html);
        
    }, 100); 
});