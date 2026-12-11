// 1. Функция для загрузки данных с API
async function loadDishes() {
    // Ваш персональный ключ доступа
    const API_KEY = 'f3d674cb-98fe-346c-b1a3-fff58f94c23b'; 
    
    // Адрес сервера по умолчанию из задания
    const url = `https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api/dishes/my?api_key=${API_KEY}`;

    try {
        // 2. Выполняем запрос
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Ошибка HTTP: ${response.status}`);
        }
        
        // Получаем JSON с данными о блюдах
        const dishes = await response.json();

        // 3. Передаем полученные данные в логику отрисовки
        initApp(dishes);

    } catch (error) {
        console.error('Не удалось загрузить меню:', error);
        const mainContainer = document.querySelector('.lunch-section');
        if (mainContainer) {
            mainContainer.innerHTML = '<p style="color: red; font-weight: bold; text-align: center;">Не удалось загрузить меню. Проверьте подключение к серверу или правильность API-ключа.</p>';
        }
    }
}

// 4. Основная логика (ваш старый код, обернутый в функцию)
function initApp(dishes) {
    // --- 1. Логика отображения меню и фильтров ---
    const sortedDishes = [...dishes].sort((a, b) => a.name.localeCompare(b.name));

    // Создание карточки блюда
    function createCard(dish) {
        const card = document.createElement('div');
        card.classList.add('lunch-card');
        card.setAttribute('data-dish', dish.keyword);

        card.innerHTML = `
            <img src="${dish.image}" alt="${dish.name}" class="lunch-img">
            <p class="price">${dish.price}₽</p>
            <p class="name">${dish.name}</p>
            <p class="weight">${dish.count}</p>
            <button>Добавить</button>
        `;

        // Клик по карточке добавляет блюдо в заказ
        card.addEventListener('click', () => {
            addToOrder(dish);
        });

        return card;
    }

    // Отрисовка блюд категории в её сетке (kind = null -> все блюда)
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

        // --- Фильтрация ---
        const filterButtons = block.querySelectorAll('.filter-btn');

        filterButtons.forEach(button => {
            button.addEventListener('click', () => {
                const wasActive = button.classList.contains('active');

                // Снимаем active со всех фильтров этой категории
                filterButtons.forEach(btn => btn.classList.remove('active'));

                if (wasActive) {
                    // Повторный клик: фильтр снят, показываем все блюда
                    renderDishes(grid, category, null);
                } else {
                    button.classList.add('active');
                    renderDishes(grid, category, button.dataset.kind);
                }
            });
        });
    });

    // --- 2. Логика заказа ---
    const orderColumn = document.querySelector('.order-col');
    const orderTitle = orderColumn.querySelector('h3');

    // Блок для вывода выбранных блюд
    const orderInfoBlock = document.createElement('div');
    orderInfoBlock.classList.add('order-info');
    orderTitle.insertAdjacentElement('afterend', orderInfoBlock);

    const orderState = {
        soup: null,
        main: null,
        salad: null,
        drink: null,
        dessert: null
    };

    const categoriesMap = {
        soup: 'Суп',
        main: 'Главное блюдо',
        salad: 'Салат/стартер',
        drink: 'Напиток',
        dessert: 'Десерт'
    };

    function addToOrder(dish) {
        orderState[dish.category] = dish;
        updateOrderUI();
    }

    function updateOrderUI() {
        orderInfoBlock.innerHTML = '';

        let totalCost = 0;
        let hasItems = false;

        if (Object.values(orderState).every(dish => dish === null)) {
            orderInfoBlock.innerHTML = '<h3>Ничего не выбрано</h3>';
            return;
        }

        for (const key in categoriesMap) {
            const dish = orderState[key];
            const categoryDiv = document.createElement('div');
            categoryDiv.classList.add('order-category');

            if (dish) {
                hasItems = true;
                totalCost += dish.price;
                categoryDiv.innerHTML = `
                    <h4>${categoriesMap[key]}</h4>
                    <p>${dish.name} ${dish.price}₽</p>
                `;
            } else {
                const emptyText = key === 'drink' ? 'Напиток не выбран' : 'Блюдо не выбрано';
                categoryDiv.innerHTML = `
                    <h4>${categoriesMap[key]}</h4>
                    <p>${emptyText}</p>
                `;
            }
            orderInfoBlock.appendChild(categoryDiv);
        }

        if (hasItems) {
            const totalBlock = document.createElement('div');
            totalBlock.classList.add('total-price-block');
            totalBlock.innerHTML = `<h3>Стоимость заказа</h3><p class="total-value">${totalCost}₽</p>`;
            orderInfoBlock.appendChild(totalBlock);
        }
    }

    // --- 3. Логика кнопки "Сбросить" ---
    const resetButton = document.querySelector('.form-buttons button[type="reset"]');
    if (resetButton) {
        resetButton.addEventListener('click', () => {
            for (const key in orderState) {
                orderState[key] = null;
            }
            updateOrderUI();
        });
    }

    // --- 4. Проверка комбо при отправке формы ---
    const orderForm = document.querySelector('.order-form');
    const submitButton = orderForm.querySelector('button[type="submit"]');

    // Возвращает текст уведомления или null, если состав заказа корректен
    function checkCombo() {
        const soup    = !!orderState.soup;
        const main    = !!orderState.main;
        const salad   = !!orderState.salad;
        const drink   = !!orderState.drink;
        const dessert = !!orderState.dessert;

        // Ничего не выбрано
        if (!soup && !main && !salad && !drink && !dessert) {
            return 'Ничего не выбрано. Выберите блюда для заказа';
        }

        // Допустимые комбо: суп+главное+салат+напиток, суп+главное+напиток,
        // суп+салат+напиток, главное+салат+напиток, главное+напиток
        // (десерт можно добавить к любому)
        const hasBase = main || (soup && salad);
        if (hasBase && drink) return null;

        // Всё есть, кроме напитка
        if (hasBase && !drink) return 'Выберите напиток';

        // Суп без главного/салата
        if (soup && !main && !salad) return 'Выберите главное блюдо/салат/стартер';

        // Салат без супа/главного
        if (salad && !soup && !main) return 'Выберите суп или главное блюдо';

        // Только напиток и/или десерт
        return 'Выберите главное блюдо';
    }

    function showNotification(text) {
        // Не допускаем дублей
        document.querySelector('.notification')?.remove();

        const notification = document.createElement('div');
        notification.classList.add('notification');

        const message = document.createElement('p');
        message.textContent = text;

        const okButton = document.createElement('button');
        okButton.type = 'button';
        okButton.textContent = 'Окей 👌';
        okButton.addEventListener('click', () => notification.remove());

        notification.append(message, okButton);
        document.body.appendChild(notification);
    }

    // Проверяем по клику на «Отправить»
    submitButton.addEventListener('click', (event) => {
        const error = checkCombo();
        if (error) {
            event.preventDefault();          // форма не отправляется
            showNotification(error);
        }
    });

    // Подстраховка на случай отправки другим способом
    orderForm.addEventListener('submit', (event) => {
        const error = checkCombo();
        if (error) {
            event.preventDefault();
            showNotification(error);
        }
    });

    updateOrderUI();
}

// 5. Запускаем загрузку данных при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    loadDishes();
});