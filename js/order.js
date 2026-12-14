const API_KEY = 'f3d674cb-98fe-346c-b1a3-fff58f94c23b';
const API_BASE_URL = 'https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api';

const CATEGORIES = ['soup', 'main', 'salad', 'drink', 'dessert'];
let allDishes = [];

// Словарь для сопоставления keyword -> реальный числовой ID для сервера
const DISH_IDS = {
    'borsch': 1, 'borsch_meat': 2, 'lapsha': 3, 'gaspacho': 4, 'tomyam': 5, 'norwegian_soup': 6,
    'caesar': 7, 'carbonara': 8, 'fish_cutlet': 9, 'pasta_shrimp': 10, 'pizza_margarita': 11, 'veggie_bowl': 12,
    'korean': 13, 'caesar_salad': 14, 'tuna_salad': 15, 'caprese': 16, 'fries_caesar': 17, 'fries_ketchup': 18,
    'fresh': 19, 'apple_juice': 20, 'carrot_juice': 21, 'cappuccino': 22, 'green_tea': 23, 'black_tea': 24,
    'cheesecake': 25, 'choco_cheesecake': 26, 'baklava': 27, 'choco_cake': 28, 'donuts_3': 29, 'donuts_6': 30
};

// Инициализация заказа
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

let currentOrder = initCleanOrder();

function renderOrderPage() {
    const mainContainer = document.getElementById('order-page-main');
    
    // Если заказ пуст
    if (Object.values(currentOrder).every(id => id === null)) {
        mainContainer.innerHTML = `
            <div style="text-align: center; margin: 100px 0;">
                <h2>Ничего не выбрано</h2>
                <p>Чтобы добавить блюда в заказ, перейдите на страницу <a href="lunch.html" style="color: blue; text-decoration: underline;">Собрать ланч</a>.</p>
            </div>
        `;
        return;
    }

    const categories = {
        soup: 'Суп',
        main: 'Главное блюдо',
        salad: 'Салат/стартер',
        drink: 'Напиток',
        dessert: 'Десерт'
    };

    let totalCost = 0;
    let cardsHTML = '';
    let textListHTML = '';

    // Генерируем карточки и текстовый список
    for (const [key, categoryName] of Object.entries(categories)) {
        const dishId = currentOrder[key];
        const dish = allDishes.find(d => String(d.id) === String(dishId));

        if (dish) {
            totalCost += Number(dish.price);
            
            cardsHTML += `
                <div class="lunch-card selected" style="margin-bottom: 0;">
                    <img src="${dish.image}" alt="${dish.name}" class="lunch-img">
                    <p class="price">${dish.price}₽</p>
                    <p class="name">${dish.name}</p>
                    <p class="weight">${dish.count}</p>
                    <button class="delete-dish-btn btn-remove" data-category="${key}">Удалить</button>
                </div>
            `;

            textListHTML += `
                <div style="margin-bottom: 10px;">
                    <strong style="font-size: 16px;">${categoryName}</strong><br>
                    <span style="font-size: 15px;">${dish.name} ${dish.price}₽</span>
                </div>
            `;
        }
    }

    mainContainer.innerHTML = `
        <div class="order-page-container" style="max-width: 1000px; margin: 0 auto; padding-bottom: 60px;">
            
            <h2 style="text-align: left; margin-bottom: 20px; font-size: 24px;">Состав заказа</h2>
            
            <!-- Сетка карточек (по 3 в ряд) -->
            <div class="order-cards-grid" style="margin-bottom: 40px;">
                ${cardsHTML}
            </div>

            <h2 style="text-align: center; margin-bottom: 40px;">Оформление заказа</h2>

            <!-- Две колонки: слева список, справа форма -->
            <div class="order-form" style="display: grid; grid-template-columns: 1fr 1fr; gap: 40px;">
                
                <!-- Левая колонка (Текст и комментарии) -->
                <div class="order-col">
                    <h3 style="font-size: 18px; margin-bottom: 15px;">Ваш заказ</h3>
                    <div class="order-text-list" style="margin-bottom: 20px;">
                        ${textListHTML}
                    </div>
                    
                    <div class="total-price-block" style="border-top: 1px solid #ccc; padding-top: 10px; margin-bottom: 20px;">
                        <h3 style="font-size: 18px;">Стоимость заказа</h3>
                        <p class="total-value" style="font-size: 20px; font-weight: 700;">${totalCost}₽</p>
                    </div>
                    
                    <label for="comment" style="display: block; margin-bottom: 5px; font-size: 16px;">Комментарии к заказу</label>
                    <textarea id="comment" name="comment" rows="4" placeholder="Например: без лука..." style="width: 100%; padding: 8px; border: 1px solid #999; border-radius: 3px;"></textarea>
                </div>

                <!-- Правая колонка (Форма отправки) -->
                <div class="order-col">
                    <h3 style="font-size: 18px; margin-bottom: 15px;">Ваши данные</h3>
                    
                    <form id="checkout-form">
                        <label for="name" style="display: block; margin: 10px 0 5px; font-size: 16px;">Имя</label>
                        <input type="text" id="name" name="name" required style="width: 100%; padding: 8px 10px; border: 1px solid #999; border-radius: 3px;">

                        <label for="email" style="display: block; margin: 15px 0 5px; font-size: 16px;">Email</label>
                        <input type="email" id="email" name="email" required style="width: 100%; padding: 8px 10px; border: 1px solid #999; border-radius: 3px;">

                        <div class="checkbox-row" style="display: flex; gap: 8px; margin: 15px 0; align-items: center;">
                            <input type="checkbox" id="subscribe" name="subscribe" value="1" checked>
                            <label for="subscribe" style="font-size: 15px;">Получать информацию о скидках и акциях</label>
                        </div>

                        <label for="phone" style="display: block; margin: 15px 0 5px; font-size: 16px;">Номер телефона</label>
                        <input type="tel" id="phone" name="phone" required style="width: 100%; padding: 8px 10px; border: 1px solid #999; border-radius: 3px;">

                        <label for="address" style="display: block; margin: 15px 0 5px; font-size: 16px;">Адрес доставки</label>
                        <input type="text" id="address" name="address" required style="width: 100%; padding: 8px 10px; border: 1px solid #999; border-radius: 3px;">
                        <p class="field-hint" style="font-size: 13px; color: #555; font-style: italic; margin-top: 4px;">Доставка осуществляется только по Москве</p>

                        <fieldset class="radio-group" style="border: none; padding: 0; margin: 20px 0 0;">
                            <legend style="font-size: 16px; margin-bottom: 5px;">Время доставки:</legend>
                            <div class="radio-row" style="display: flex; gap: 8px; margin: 5px 0; align-items: center;">
                                <input type="radio" id="delivery-asap" name="delivery" value="asap" required>
                                <label for="delivery-asap" style="font-size: 15px;">Как можно скорее</label>
                            </div>
                            <div class="radio-row" style="display: flex; gap: 8px; margin: 5px 0; align-items: center;">
                                <input type="radio" id="delivery-time" name="delivery" value="time">
                                <label for="delivery-time" style="font-size: 15px;">К указанному времени</label>
                            </div>
                        </fieldset>

                        <label for="time" style="display: block; margin: 15px 0 5px; font-size: 16px;">Укажите время доставки</label>
                        <input type="time" id="time" name="time" min="07:00" max="23:00" step="300" style="width: 100%; padding: 8px 10px; border: 1px solid #999; border-radius: 3px;">
                        <p class="field-hint" style="font-size: 13px; color: #555; font-style: italic; margin-top: 4px;">Доступное время с 7:00 до 23:00</p>

                        <div class="form-buttons" style="display: flex; gap: 10px; margin-top: 25px;">
                            <button type="button" id="reset-btn" style="padding: 6px 15px; border: 1px solid #000; border-radius: 3px; background: #fff; cursor: pointer; font-size: 15px;">Сбросить</button>
                            <button type="submit" style="padding: 6px 15px; border: 1px solid #000; border-radius: 3px; background: #fff; cursor: pointer; font-size: 15px;">Отправить</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `;

    attachEvents();
}

function attachEvents() {
    document.querySelectorAll('.delete-dish-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const category = e.target.dataset.category;
            currentOrder[category] = null;
            localStorage.setItem('order', JSON.stringify(currentOrder));
            renderOrderPage();
        });
    });

    document.getElementById('reset-btn').addEventListener('click', () => {
        localStorage.removeItem('order');
        window.location.reload();
    });

    document.getElementById('checkout-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        
        // Превращаем keyword в числовые ID для отправки на сервер
        const soupId = currentOrder.soup ? DISH_IDS[currentOrder.soup] : null;
        const mainId = currentOrder.main ? DISH_IDS[currentOrder.main] : null;
        const saladId = currentOrder.salad ? DISH_IDS[currentOrder.salad] : null;
        const drinkId = currentOrder.drink ? DISH_IDS[currentOrder.drink] : null;
        const dessertId = currentOrder.dessert ? DISH_IDS[currentOrder.dessert] : null;

        const orderData = {
            full_name: formData.get('name'),
            email: formData.get('email'),
            subscribe: formData.get('subscribe') ? 1 : 0,
            phone: formData.get('phone'),
            delivery_address: formData.get('address'),
            delivery_type: formData.get('delivery') === 'asap' ? 'now' : 'by_time',
            comment: document.getElementById('comment').value,
            soup_id: soupId,
            main_course_id: mainId,
            salad_id: saladId,
            drink_id: drinkId,
            dessert_id: dessertId,
        };

        if (orderData.delivery_type === 'by_time') {
            orderData.delivery_time = formData.get('time');
        }

        // Удаляем пустые поля, чтобы сервер не ругался
        Object.keys(orderData).forEach(key => {
            if (orderData[key] === null || orderData[key] === '') {
                delete orderData[key];
            }
        });

        try {
            const response = await fetch(`${API_BASE_URL}/orders?api_key=${API_KEY}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(orderData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Ошибка от сервера:', errorText);
                throw new Error('Ошибка при отправке');
            }
            
            alert('Заказ успешно оформлен!');
            localStorage.removeItem('order');
            window.location.href = 'index.html';
        } catch (error) {
            alert('Не удалось оформить заказ. Попробуйте позже.');
            console.error(error);
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const response = await fetch(`${API_BASE_URL}/dishes/my?api_key=${API_KEY}`);
        const data = await response.json();
        
        // Используем keyword как ID для отображения карточек
        allDishes = data.map(d => {
            return { ...d, id: d.keyword };
        });

        renderOrderPage();
    } catch (error) {
        console.error('Ошибка загрузки блюд:', error);
        document.getElementById('order-page-main').innerHTML = '<p style="text-align:center; color:red;">Ошибка загрузки данных с сервера.</p>';
    }
});