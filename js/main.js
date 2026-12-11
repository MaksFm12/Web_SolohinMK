const API_KEY = 'f3d674cb-98fe-346c-b1a3-fff58f94c23b';
const API_URL = 'https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api/dishes/my';

const CATEGORIES = ['soup', 'main', 'salad', 'drink', 'dessert'];

// Словарь для сопоставления keyword -> реальный ID (чтобы сервер принял заказ)
const DISH_IDS = {
    'borsch': 1, 'borsch_meat': 2, 'lapsha': 3, 'gaspacho': 4, 'tomyam': 5, 'norwegian_soup': 6,
    'caesar': 7, 'carbonara': 8, 'fish_cutlet': 9, 'pasta_shrimp': 10, 'pizza_margarita': 11, 'veggie_bowl': 12,
    'korean': 13, 'caesar_salad': 14, 'tuna_salad': 15, 'caprese': 16, 'fries_caesar': 17, 'fries_ketchup': 18,
    'fresh': 19, 'apple_juice': 20, 'carrot_juice': 21, 'cappuccino': 22, 'green_tea': 23, 'black_tea': 24,
    'cheesecake': 25, 'choco_cheesecake': 26, 'baklava': 27, 'choco_cake': 28, 'donuts_3': 29, 'donuts_6': 30
};

function initCleanOrder() {
    let order = null;
    try {
        const saved = localStorage.getItem('order');
        if (saved) order = JSON.parse(saved);
    } catch (e) {}

    let isValid = false;
    if (order && typeof order === 'object' && !Array.isArray(order)) {
        const hasAllKeys = CATEGORIES.every(k => k in order);
        if (hasAllKeys) {
            isValid = true;
            const seen = new Set();
            for (const key of CATEGORIES) {
                const val = order[key];
                if (val !== null && val !== undefined) {
                    if (typeof val !== 'string' && typeof val !== 'number') {
                        isValid = false;
                        break;
                    }
                    if (seen.has(val)) {
                        isValid = false;
                        break;
                    }
                    seen.add(val);
                }
            }
        }
    }

    if (!isValid) {
        const cleanOrder = { soup: null, main: null, salad: null, drink: null, dessert: null };
        localStorage.setItem('order', JSON.stringify(cleanOrder));
        return cleanOrder;
    }

    return order;
}

let order = initCleanOrder();

async function loadDishes() {
    const url = `${API_URL}?api_key=${API_KEY}`;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Ошибка HTTP: ${response.status}`);
        const dishes = await response.json();
        
        // ИСПОЛЬЗУЕМ KEYWORD КАК ID ДЛЯ КАРТОЧЕК
        const normalizedDishes = dishes.map(d => {
            return { ...d, id: d.keyword }; 
        });

        initApp(normalizedDishes);
    } catch (error) {
        console.error('Не удалось загрузить меню:', error);
        const mainContainer = document.querySelector('.lunch-section');
        if (mainContainer) {
            mainContainer.innerHTML = '<p style="color: red; font-weight: bold; text-align: center;">Не удалось загрузить меню.</p>';
        }
    }
}

function initApp(dishes) {
    const sortedDishes = [...dishes].sort((a, b) => a.name.localeCompare(b.name));

    function createCard(dish) {
        const card = document.createElement('div');
        card.classList.add('lunch-card');

        const isSelected = order[dish.category] !== null && String(order[dish.category]) === String(dish.id);

        if (isSelected) card.classList.add('selected');

        card.innerHTML = `
            <img src="${dish.image}" alt="${dish.name}" class="lunch-img">
            <p class="price">${dish.price}₽</p>
            <p class="name">${dish.name}</p>
            <p class="weight">${dish.count}</p>
            <button class="${isSelected ? 'btn-remove' : 'btn-add'}">
                ${isSelected ? 'Удалить' : 'Добавить'}
            </button>
        `;

        card.addEventListener('click', () => {
            if (String(order[dish.category]) === String(dish.id)) {
                order[dish.category] = null;
            } else {
                order[dish.category] = dish.id;
            }
            localStorage.setItem('order', JSON.stringify(order));
            updateUI();
        });

        return card;
    }

    function renderDishes(grid, category, kind) {
        grid.innerHTML = '';
        sortedDishes
            .filter(dish => dish.category === category)
            .filter(dish => !kind || dish.kind === kind)
            .forEach(dish => grid.appendChild(createCard(dish)));
    }

    document.querySelectorAll('.lunch-category').forEach(block => {
        const category = block.dataset.category;
        const grid = document.createElement('div');
        grid.classList.add('lunch-grid');
        block.appendChild(grid);

        renderDishes(grid, category, null);

        const filterButtons = block.querySelectorAll('.filter-btn');
        filterButtons.forEach(button => {
            button.addEventListener('click', () => {
                const wasActive = button.classList.contains('active');
                filterButtons.forEach(btn => btn.classList.remove('active'));

                if (wasActive) {
                    renderDishes(grid, category, null);
                } else {
                    button.classList.add('active');
                    renderDishes(grid, category, button.dataset.kind);
                }
            });
        });
    });

    window.updateUI = () => {
        document.querySelectorAll('.lunch-category').forEach(block => {
            const category = block.dataset.category;
            const grid = block.querySelector('.lunch-grid');
            if (grid) {
                const activeFilter = block.querySelector('.filter-btn.active');
                const kind = activeFilter ? activeFilter.dataset.kind : null;
                renderDishes(grid, category, kind);
            }
        });
        updatePanel();
    };

    updatePanel();
    updateUI();
}

function updatePanel() {
    const panel = document.getElementById('order-panel');
    const totalSpan = document.getElementById('panel-total');
    const checkoutBtn = document.getElementById('checkout-btn');

    let totalSum = 0;
    let count = 0;
    
    let hasSoup = false;
    let hasMain = false;
    let hasSalad = false;
    let hasDrink = false;

    document.querySelectorAll('.lunch-card').forEach(card => {
        const btn = card.querySelector('button');
        if (btn && btn.classList.contains('btn-remove')) {
            const priceText = card.querySelector('.price').textContent;
            totalSum += parseInt(priceText, 10) || 0;
            count++;

            const categoryBlock = card.closest('.lunch-category');
            if (categoryBlock) {
                const category = categoryBlock.dataset.category;
                if (category === 'soup') hasSoup = true;
                if (category === 'main') hasMain = true;
                if (category === 'salad') hasSalad = true;
                if (category === 'drink') hasDrink = true;
            }
        }
    });

    if (count > 0) {
        panel.style.display = 'block';
        totalSpan.textContent = totalSum;

        checkoutBtn.classList.remove('disabled');
        
        checkoutBtn.onclick = function(e) {
            const isValidCombo = (hasMain && hasDrink) || 
                                 (hasSoup && hasSalad && hasDrink) || 
                                 (hasSoup && hasMain && hasDrink) || 
                                 (hasSoup && hasMain && hasSalad && hasDrink);

            if (!isValidCombo) {
                e.preventDefault(); 
                
                let missingText = "Вы собрали неполное комбо.\n\n";
                if (!hasDrink) {
                    missingText += "• Добавьте напиток (он обязателен для любого комбо).\n";
                } else if (!hasMain && !hasSalad) {
                    missingText += "• Добавьте главное блюдо (тогда получится комбо 'Главное + Напиток').\n";
                } else if (hasSalad && !hasSoup) {
                    missingText += "• Добавьте суп (для комбо 'Суп + Салат + Напиток').\n";
                }
                
                missingText += "\nДоступные комбо:\n1. Главное блюдо + Напиток\n2. Суп + Салат + Напиток\n3. Суп + Главное + Напиток\n4. Суп + Главное + Салат + Напиток";

                alert(missingText);
            } else {
                window.location.href = 'order.html';
            }
        };
    } else {
        panel.style.display = 'none';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadDishes();
});