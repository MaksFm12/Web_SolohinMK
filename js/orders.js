const API_KEY = 'f3d674cb-98fe-346c-b1a3-fff58f94c23b';
const API_BASE = 'https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api';

// Московское смещение (UTC+3)
const MSK_OFFSET_HOURS = 3;

let orders = [];
let dishesById = {};      // "8" -> dish
let dishesByKeyword = {}; // "borsch" -> dish

// ---------- УТИЛИТЫ ----------

async function apiRequest(path, options = {}) {
    const sep = path.includes('?') ? '&' : '?';
    const url = `${API_BASE}${path}${sep}api_key=${API_KEY}`;
    const response = await fetch(url, options);
    if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Ошибка HTTP ${response.status}`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
}

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/*
 * Парсит дату с сервера как UTC и переводит в московское время (+3).
 * Устойчиво к форматам:
 *   "2026-12-14 19:38:00"
 *   "2026-12-14T19:38:00"
 *   "2026-12-14 19:38:00.000"
 *   "2026-12-14T19:38:00.000Z"
 *   "2026-12-14T19:38:00+03:00"
 * Если таймзона не указана — считаем строку UTC.
 */
function parseServerDateToMsk(dateStr) {
    if (!dateStr) return null;

    let s = String(dateStr).trim();

    // Если нет таймзоны (Z или ±HH:MM) — считаем строку UTC
    if (!/[Zz]$|[+-]\d{2}:?\d{2}$/.test(s)) {
        s = s.replace(' ', 'T');
        s += 'Z';
    }

    const d = new Date(s);
    if (isNaN(d.getTime())) return null;

    // Сдвигаем на +3 часа (Москва)
    return new Date(d.getTime() + MSK_OFFSET_HOURS * 60 * 60 * 1000);
}

function formatDate(dateStr) {
    const d = parseServerDateToMsk(dateStr);
    if (!d) return dateStr || '—';
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ` +
           `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function formatTime(order) {
    if (order.delivery_type === 'now') {
        return 'Как можно скорее (с 07:00 до 23:00)';
    }
    // delivery_time приходит как "HH:MM" или "HH:MM:SS"
    if (!order.delivery_time) return '—';
    return String(order.delivery_time).slice(0, 5);
}

// ---------- СПРАВОЧНИК БЛЮД ----------

async function loadDishes() {
    let all = [];

    // 1) свои блюда
    try {
        const my = await apiRequest('/dishes/my');
        if (Array.isArray(my)) all = all.concat(my);
    } catch (e) {
        console.warn('dishes/my не загрузились', e);
    }

    // 2) стандартные блюда (на случай, если заказ ссылается на них)
    try {
        const def = await apiRequest('/dishes/default');
        if (Array.isArray(def)) all = all.concat(def);
    } catch (e) {
        console.warn('dishes/default не загрузились', e);
    }

    dishesById = {};
    dishesByKeyword = {};

    all.forEach(d => {
        if (d && d.id !== undefined && d.id !== null) {
            dishesById[String(d.id)] = d;
        }
        if (d && d.keyword) {
            dishesByKeyword[String(d.keyword)] = d;
        }
    });

    console.log('Справочник блюд:', Object.keys(dishesById).length, 'по id,',
                Object.keys(dishesByKeyword).length, 'по keyword');
}

function findDish(idOrKeyword) {
    if (idOrKeyword === null || idOrKeyword === undefined || idOrKeyword === 0) return null;

    // сначала по id
    if (dishesById[String(idOrKeyword)]) return dishesById[String(idOrKeyword)];

    // потом по keyword (если сервер вдруг вернул keyword)
    if (dishesByKeyword[String(idOrKeyword)]) return dishesByKeyword[String(idOrKeyword)];

    return null;
}

// ---------- НОРМАЛИЗАЦИЯ ЗАКАЗА ----------

/*
 * Сервер может отдавать поля как есть (soup_id, main_course_id, ...),
 * либо вложенный объект, либо уже с названиями/ценами.
 * Приводим к единому виду.
 */
function normalizeOrder(raw) {
    const o = {
        id: raw.id,
        created_at: raw.created_at,
        updated_at: raw.updated_at,
        full_name: raw.full_name,
        email: raw.email,
        subscribe: raw.subscribe,
        phone: raw.phone,
        delivery_address: raw.delivery_address,
        delivery_type: raw.delivery_type,
        delivery_time: raw.delivery_time,
        comment: raw.comment,

        soup_id: raw.soup_id ?? raw.soup ?? null,
        main_course_id: raw.main_course_id ?? raw.main ?? null,
        salad_id: raw.salad_id ?? raw.salad ?? null,
        drink_id: raw.drink_id ?? raw.drink ?? null,
        dessert_id: raw.dessert_id ?? raw.dessert ?? null
    };

    // если сервер прислал готовые названия/цены — сохраним
    o._raw = raw;
    return o;
}

function getOrderDishEntries(order) {
    const defs = [
        ['soup_id', 'Суп'],
        ['main_course_id', 'Основное блюдо'],
        ['salad_id', 'Салат/стартер'],
        ['drink_id', 'Напиток'],
        ['dessert_id', 'Десерт']
    ];

    const entries = [];

    defs.forEach(([key, title]) => {
        const val = order[key];
        if (val === null || val === undefined || val === 0) return;

        // val может быть числом (id) или строкой (keyword)
        let dish = findDish(val);

        // если не нашли — попробуем вытащить название из сырого заказа
        let name = dish ? dish.name : null;
        let price = dish ? Number(dish.price) : null;

        if (!name) {
            // иногда сервер отдаёт объект вида { id, name, price }
            if (val && typeof val === 'object') {
                name = val.name || val.title;
                price = Number(val.price);
            } else {
                // ищем в сырых полях что-то вроде soup_name / main_course_name
                const raw = order._raw || {};
                const rawName =
                    raw[`${key.replace('_id', '')}_name`] ||
                    raw[`${key.replace('_id', '')}_title`];
                const rawPrice =
                    raw[`${key.replace('_id', '')}_price`];

                if (rawName) name = rawName;
                if (rawPrice !== undefined) price = Number(rawPrice);
            }
        }

        entries.push({
            key,
            title,
            id: val,
            name: name || `Блюдо #${val}`,
            price: isNaN(price) ? 0 : price
        });
    });

    return entries;
}

function getDishNamesString(order) {
    const names = getOrderDishEntries(order).map(e => e.name);
    return names.join(', ') || '—';
}

function getOrderCost(order) {
    return getOrderDishEntries(order).reduce((sum, e) => sum + (e.price || 0), 0);
}

// ---------- ЗАГРУЗКА ЗАКАЗОВ ----------

async function loadOrders() {
    const data = await apiRequest('/orders');
    orders = (data || []).map(normalizeOrder);

    // сортировка по убыванию даты (новые сверху), с учётом МСК
    orders.sort((a, b) => {
        const da = parseServerDateToMsk(a.created_at);
        const db = parseServerDateToMsk(b.created_at);
        return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
    });
}

// ---------- РЕНДЕР ТАБЛИЦЫ ----------

function renderOrders() {
    const container = document.getElementById('orders-container');

    if (!orders.length) {
        container.innerHTML = '<p>Заказы не найдены.</p>';
        return;
    }

    const rows = orders.map((order, index) => {
        const names = getDishNamesString(order);
        const cost = getOrderCost(order);

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(formatDate(order.created_at))}</td>
                <td class="order-composition">${escapeHtml(names)}</td>
                <td>${cost}₽</td>
                <td>${escapeHtml(formatTime(order))}</td>
                <td class="order-actions">
                    <button class="icon-btn" data-action="view" data-id="${order.id}" title="Подробнее">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button class="icon-btn" data-action="edit" data-id="${order.id}" title="Редактирование">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="icon-btn" data-action="delete" data-id="${order.id}" title="Удаление">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');

    container.innerHTML = `
        <table class="orders-table">
            <thead>
                <tr>
                    <th>№</th>
                    <th>Дата оформления</th>
                    <th>Состав заказа</th>
                    <th>Стоимость</th>
                    <th>Время доставки</th>
                    <th>Действия</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
    `;

    container.querySelectorAll('.icon-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.id;
            const action = btn.dataset.action;
            const order = orders.find(o => String(o.id) === String(id));
            if (!order) return;

            if (action === 'view') openViewModal(order);
            if (action === 'edit') openEditModal(order);
            if (action === 'delete') openDeleteModal(order);
        });
    });
}

// ---------- ПРОСМОТР ----------

function renderDishRows(order) {
    const entries = getOrderDishEntries(order);
    if (!entries.length) return '<p>Блюда не указаны.</p>';

    return entries.map(e => `
        <div class="dish-row">
            <span>${e.title}</span>
            <span>${escapeHtml(e.name)}${e.price ? ` (${e.price}₽)` : ''}</span>
        </div>
    `).join('');
}

function openViewModal(order) {
    const body = document.getElementById('view-body');
    const cost = getOrderCost(order);

    body.innerHTML = `
        <div class="view-row">
            <span>Дата оформления</span>
            <span>${escapeHtml(formatDate(order.created_at))}</span>
        </div>

        <h4>Доставка</h4>
        <div class="view-row"><span>Имя получателя</span><span>${escapeHtml(order.full_name)}</span></div>
        <div class="view-row"><span>Адрес доставки</span><span>${escapeHtml(order.delivery_address)}</span></div>
        <div class="view-row"><span>Время доставки</span><span>${escapeHtml(formatTime(order))}</span></div>
        <div class="view-row"><span>Телефон</span><span>${escapeHtml(order.phone)}</span></div>
        <div class="view-row"><span>Email</span><span>${escapeHtml(order.email)}</span></div>

        <h4>Комментарий</h4>
        <p>${escapeHtml(order.comment || '—')}</p>

        <h4>Состав заказа</h4>
        ${renderDishRows(order)}

        <p class="view-cost"><strong>Стоимость: ${cost}₽</strong></p>
    `;

    openModal('modal-view');
}

// ---------- РЕДАКТИРОВАНИЕ ----------

let editOrderId = null;

function openEditModal(order) {
    editOrderId = order.id;

    document.getElementById('edit-created').textContent = formatDate(order.created_at);
    document.getElementById('edit-full_name').value = order.full_name || '';
    document.getElementById('edit-address').value = order.delivery_address || '';
    document.getElementById('edit-delivery_type').value = order.delivery_type || 'now';
    document.getElementById('edit-delivery_time').value =
        order.delivery_time ? String(order.delivery_time).slice(0, 5) : '';
    document.getElementById('edit-phone').value = order.phone || '';
    document.getElementById('edit-email').value = order.email || '';
    document.getElementById('edit-comment').value = order.comment || '';

    document.getElementById('edit-dishes').innerHTML = renderDishRows(order);
    document.getElementById('edit-cost').textContent = getOrderCost(order) + '₽';

    toggleEditTimeRow();
    openModal('modal-edit');
}

function toggleEditTimeRow() {
    const type = document.getElementById('edit-delivery_type').value;
    const row = document.getElementById('edit-time-row');
    const input = document.getElementById('edit-delivery_time');
    if (type === 'by_time') {
        row.style.display = 'flex';
        input.required = true;
    } else {
        row.style.display = 'none';
        input.required = false;
    }
}

async function saveEdit() {
    if (!editOrderId) return;

    const form = document.getElementById('edit-form');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const deliveryType = document.getElementById('edit-delivery_type').value;
    const deliveryTime = document.getElementById('edit-delivery_time').value;

    if (deliveryType === 'by_time' && !deliveryTime) {
        alert('Укажите время доставки.');
        return;
    }

    const payload = {
        full_name: document.getElementById('edit-full_name').value.trim(),
        email: document.getElementById('edit-email').value.trim(),
        phone: document.getElementById('edit-phone').value.trim(),
        delivery_address: document.getElementById('edit-address').value.trim(),
        delivery_type: deliveryType,
        delivery_time: deliveryType === 'by_time' ? deliveryTime : null,
        comment: document.getElementById('edit-comment').value.trim()
    };

    try {
        await apiRequest(`/orders/${editOrderId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        closeModal('modal-edit');
        alert('Заказ успешно изменён');

        await loadOrders();
        renderOrders();
    } catch (error) {
        console.error(error);
        alert('Не удалось сохранить изменения. Попробуйте позже.');
    }
}

// ---------- УДАЛЕНИЕ ----------

let deletingOrder = null;

function openDeleteModal(order) {
    deletingOrder = order;
    openModal('modal-delete');
}

async function confirmDelete() {
    if (!deletingOrder) return;

    try {
        await apiRequest(`/orders/${deletingOrder.id}`, {
            method: 'DELETE'
        });

        closeModal('modal-delete');
        alert('Заказ успешно удалён');

        await loadOrders();
        renderOrders();
    } catch (error) {
        console.error(error);
        alert('Не удалось удалить заказ. Попробуйте позже.');
    }
}

// ---------- МОДАЛКИ ----------

function openModal(id) {
    document.getElementById(id).hidden = false;
    document.body.classList.add('modal-open');
}

function closeModal(id) {
    document.getElementById(id).hidden = true;
    document.body.classList.remove('modal-open');
}

// ---------- ИНИЦИАЛИЗАЦИЯ ----------

async function init() {
    try {
        await loadDishes();
        await loadOrders();
        renderOrders();
    } catch (error) {
        console.error(error);
        document.getElementById('orders-container').innerHTML =
            '<p style="color: red;">Не удалось загрузить историю заказов. Проверьте API-ключ.</p>';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const typeSelect = document.getElementById('edit-delivery_type');
    if (typeSelect) typeSelect.addEventListener('change', toggleEditTimeRow);

    const saveBtn = document.getElementById('save-edit-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveEdit);

    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', confirmDelete);

    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.hidden = true;
        });
    });

    init();
});