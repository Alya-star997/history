// Определяем, какой именно рассказ открыт, по названию страницы
let currentStoryId = 'unknown';
if (window.location.pathname.includes('sujetka')) currentStoryId = 'story_sujetka';
else if (window.location.pathname.includes('poslet_vistrel')) currentStoryId = 'story_last_shot';
else if (window.location.pathname.includes('struni')) currentStoryId = 'story_struni';
let pages = [];
let currentPageIndex = 0;

// ==========================================
// 1. ИНИЦИАЛИЗАЦИЯ ЧИТАЛКИ
// ==========================================
function initReader() {
    pages = document.querySelectorAll('.story-page');
    if (pages.length === 0) return;

    const savedPage = localStorage.getItem(currentStoryId + '_page');
    if (savedPage !== null) {
        currentPageIndex = parseInt(savedPage);
    }
    if (currentPageIndex >= pages.length) {
        currentPageIndex = 0;
    }

    renderPage();
}

// ==========================================
// 2. ОТРИСОВКА СТРАНИЦЫ
// ==========================================
function renderPage() {
    pages.forEach(page => page.style.display = 'none');
    pages[currentPageIndex].style.display = 'block';

    const indicator = document.getElementById('page-indicator');
    if (indicator) {
        indicator.innerText = `Страница ${currentPageIndex + 1} из ${pages.length}`;
    }

    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    if (btnPrev) btnPrev.disabled = (currentPageIndex === 0);
    if (btnNext) btnNext.disabled = (currentPageIndex === pages.length - 1);

    localStorage.setItem(currentStoryId + '_page', currentPageIndex);
    updateSidebar();
}

// ==========================================
// 3. ПЕРЕХОД ВПЕРЁД / НАЗАД
// ==========================================
function nextPage() {
    if (currentPageIndex < pages.length - 1) {
        currentPageIndex++;
        renderPage();
        window.scrollTo(0, 0);
    }
}

function prevPage() {
    if (currentPageIndex > 0) {
        currentPageIndex--;
        renderPage();
        window.scrollTo(0, 0);
    }
}

// ==========================================
// 4. БОКОВОЕ МЕНЮ ГЛАВ
// ==========================================
function goToPage(pageIndex) {
    if (pageIndex >= 0 && pageIndex < pages.length) {
        currentPageIndex = pageIndex;
        renderPage();
        window.scrollTo(0, 0);
    }
}

function updateSidebar() {
    const buttons = document.querySelectorAll('.chapter-btn');
    buttons.forEach((btn, index) => {
        if (index === currentPageIndex) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// ==========================================
// 5. КНОПКА "ПРОЧИТАНО"
// ==========================================
function markAsRead() {
    // Берем того, кто сейчас в системе
    const currentUser = localStorage.getItem('user_phone') || 'guest';
    
    // Сохраняем галочку ЛИЧНО ДЛЯ ЭТОГО пользователя (например: story_sujetka_read_79991234567)
    localStorage.setItem(currentStoryId + '_read_' + currentUser, 'true');
    
    // Сбрасываем страницу на первую
    localStorage.setItem(currentStoryId + '_page', 0);
    
    // Возвращаем на страницу списка
    window.location.href = 'history.html'; 
}

document.addEventListener("DOMContentLoaded", initReader);

// ==========================================
// 6. ЛАЙТБОКС ДЛЯ КАРТИНОК РАССКАЗА
// ==========================================
let currentGalleryImageIndex = 0;
let galleryImages = [];

function openGallery(element) {
    galleryImages = Array.from(document.querySelectorAll('.story-img'));
    currentGalleryImageIndex = galleryImages.indexOf(element);
    if (currentGalleryImageIndex === -1) currentGalleryImageIndex = 0;

    const modal = document.getElementById('imageGallery');
    const modalImg = document.getElementById('gallery-main-img');

    modalImg.src = element.src;
    modal.style.display = 'flex';
}

function closeGallery() {
    const modal = document.getElementById('imageGallery');
    if (modal) modal.style.display = 'none';
}

function changeImage(direction) {
    if (galleryImages.length === 0) return;

    currentGalleryImageIndex += direction;

    if (currentGalleryImageIndex >= galleryImages.length) {
        currentGalleryImageIndex = 0;
    }
    if (currentGalleryImageIndex < 0) {
        currentGalleryImageIndex = galleryImages.length - 1;
    }

    document.getElementById('gallery-main-img').src = galleryImages[currentGalleryImageIndex].src;
}

// ==========================================
// 7. ГАЛЕРЕЯ ВИКИ (кнопка "Фотки Вики")
// ==========================================
function openVikaGallery() {
    const modal = document.getElementById('vikaModal');
    if (modal) modal.style.display = 'flex';
}

function closeVikaGallery() {
    const modal = document.getElementById('vikaModal');
    if (modal) modal.style.display = 'none';
}

// ==========================================
// 8. ЗАКРЫТИЕ ПО ESC
// ==========================================
document.addEventListener('keydown', function (event) {
    if (event.key === "Escape") {
        closeGallery();
        closeVikaGallery();
    }
});

// ==========================================
// 9. ПАНЕЛЬ ЦВЕТОВ (если она где-то есть)
// ==========================================
document.addEventListener("DOMContentLoaded", function () {
    const colorBtn = document.getElementById('color-toggle-btn');
    const colorPanel = document.getElementById('color-panel');

    if (colorBtn && colorPanel) {
        colorBtn.addEventListener('click', function () {
            colorPanel.classList.toggle('show');
            if (colorPanel.classList.contains('show')) {
                colorBtn.innerText = "✕ Закрыть";
            } else {
                colorBtn.innerText = "Цвета";
            }
        });
    }
});