// chess-account.js
document.addEventListener("DOMContentLoaded", () => {
    const mikList = document.getElementById("mikList");
    if (!mikList || !window.ChessStats) return;

    // Пытаемся загрузить статистику текущего пользователя
    let stats = ChessStats.load();
    
    // Если у текущего пользователя пусто, пробуем загрузить "гостевую" (старую) статистику
    if (stats.games === 0) {
        const guestStats = ChessStats.load('guest');
        if (guestStats && guestStats.games > 0) {
            stats = guestStats;
        }
    }

    const achList = ChessStats.ACHIEVEMENTS;

    // Если игрок ВООБЩЕ никогда не играл
    if (stats.games === 0) {
        mikList.innerHTML = '<div class="empty-state">Вы ещё не играли с Миком.</div>';
        return;
    }

    // Выводим общую статистику и достижения
    let html = `
        <div style="margin-bottom: 20px; font-weight: bold; color: var(--text-color); background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px; text-align: center; border: 1px solid var(--border-color);">
            Всего партий: <span style="color: #ff6fae; font-size: 18px;">${stats.games}</span> &nbsp;|&nbsp; 
            Побед: <span style="color: #00e676; font-size: 18px;">${stats.wins}</span> &nbsp;|&nbsp; 
            Ничьих: <span style="color: #ffc400; font-size: 18px;">${stats.draws}</span> &nbsp;|&nbsp; 
            Поражений: <span style="color: #ff3333; font-size: 18px;">${stats.losses}</span>
        </div>
        <div class="ach-grid">
    `;

    achList.forEach(a => {
        const got = stats.ach[a.id] ? 'got' : '';
        html += `
            <div class="ach-card ${got}">
                <div class="ach-icon">${a.icon}</div>
                <div style="text-align: left;">
                    <div class="ach-title">${a.title}</div>
                    <div class="ach-desc">${a.desc}</div>
                </div>
            </div>
        `;
    });

    html += '</div>';
    mikList.innerHTML = html;
});