document.addEventListener('DOMContentLoaded', function () {
    const currentUser = localStorage.getItem('user_phone') || 'guest';
    
    // Список ID карточек, которые есть на странице
    const stories = ['story_sujetka', 'story_last_shot', 'story_struni'];

    stories.forEach(storyId => {
        const card = document.getElementById(storyId);
        
        if (card) {
            // Если рассказ прочитан — красим в зеленый. Если нет — убираем зеленый.
            if (localStorage.getItem(storyId + '_read_' + currentUser) === 'true') {
                card.classList.add('read');
            } else {
                card.classList.remove('read');
            }
        }
    });
});

// Окно с информацией
function openStoryInfo(title, desc) {
    document.getElementById('story-modal-title').innerText = title;
    document.getElementById('story-modal-desc').innerHTML = desc;
    document.getElementById('storyModal').style.display = 'block';
}

function closeStoryInfo() {
    document.getElementById('storyModal').style.display = 'none';
}