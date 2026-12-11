
/* =====================================
   CONFIGURATION
===================================== */

const CONFIG = {
    newsApi: "http://127.0.0.1:8000/api/news",
    timezone: "Asia/Phnom_Penh",

    newsCacheKey: "pipwatch-forex-factory-news-cache",
    newsCacheDuration: 3 * 24 * 60 * 60 * 1000,

    alertStorageKey: "pipwatch-alerts",

    toastDuration: 2500,
    triggeredAlertDuration: 3000,

    volatilityThresholds: {
        level2: 2,
        level3: 5,
        level4: 10,
        level5: 20
    }
};


/* =====================================
   DOM ELEMENTS
===================================== */

const DOM = {
    // Alert modal
    alertModal: document.getElementById("alertModal"),
    alertForm: document.getElementById("alertForm"),
    alertList: document.getElementById("alertList"),
    openAlertModal: document.getElementById("openAlertModal"),
    closeAlertModal: document.getElementById("closeAlertModal"),
    cancelAlert: document.getElementById("cancelAlert"),
    alertId: document.getElementById("alertId"),
    modalTitle: document.getElementById("modalTitle"),
    instrument: document.getElementById("instrument"),
    condition: document.getElementById("condition"),
    targetPrice: document.getElementById("targetPrice"),
    notificationType: document.getElementById("notificationType"),

    // Alert filters
    alertInstrumentFilter: document.getElementById("alertInstrumentFilter"),
    alertStatusFilter: document.getElementById("alertStatusFilter"),

    // News
    newsList: document.getElementById("newsList"),
    newsStatus: document.getElementById("newsStatus"),
    newsCurrencyFilter: document.getElementById("newsCurrencyFilter"),
    newsImpactFilter: document.getElementById("newsImpactFilter"),

    // General
    toast: document.getElementById("toast"),

    // Triggered alert
    triggeredAlertModal: document.getElementById("triggeredAlertModal"),
    dismissTriggeredAlert: document.getElementById("dismissTriggeredAlert"),
    triggeredInstrument: document.getElementById("triggeredInstrument"),
    triggeredPrice: document.getElementById("triggeredPrice"),
    triggeredCondition: document.getElementById("triggeredCondition"),
    triggeredTarget: document.getElementById("triggeredTarget"),
    triggeredCurrent: document.getElementById("triggeredCurrent")
};


/* =====================================
   APPLICATION STATE
===================================== */

const state = {
    alerts: loadStoredAlerts(),
    economicEvents: [],

    // Last received bid price for each instrument.
    previousPrices: {},

    toastTimeout: null,
    triggeredAlertTimeout: null
};


/* =====================================
   GENERAL HELPERS
===================================== */

function loadStoredAlerts() {
    try {
        const stored = JSON.parse(
            localStorage.getItem(CONFIG.alertStorageKey)
        );

        return Array.isArray(stored) ? stored : [];

    } catch (error) {
        console.error("Unable to load alerts:", error);
        return [];
    }
}

function saveAlerts() {
    try {
        localStorage.setItem(
            CONFIG.alertStorageKey,
            JSON.stringify(state.alerts)
        );

    } catch (error) {
        console.error("Unable to save alerts:", error);
        showToast("Unable to save alerts");
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function showToast(message) {
    if (!DOM.toast) return;

    DOM.toast.textContent = message;
    DOM.toast.classList.add("show");

    clearTimeout(state.toastTimeout);

    state.toastTimeout = setTimeout(() => {
        DOM.toast.classList.remove("show");
    }, CONFIG.toastDuration);
}

function formatPrice(value, maximumFractionDigits = 5) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "--";
    }

    return new Intl.NumberFormat("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits
    }).format(number);
}


/* =====================================
   ALERT MODAL
===================================== */

function openAlertModal() {
    if (!DOM.alertForm || !DOM.alertModal) return;

    DOM.alertForm.reset();

    DOM.alertId.value = "";
    DOM.modalTitle.textContent = "Create Alert";

    DOM.alertModal.classList.add("active");
}

function closeAlertModal() {
    DOM.alertModal?.classList.remove("active");
}

function editAlert(alert) {
    DOM.alertId.value = alert.id;
    DOM.instrument.value = alert.instrument;
    DOM.condition.value = alert.condition;
    DOM.targetPrice.value = alert.targetPrice;
    DOM.notificationType.value = alert.notificationType;

    DOM.modalTitle.textContent = "Edit Alert";
    DOM.alertModal.classList.add("active");
}

function bindAlertModalEvents() {
    DOM.openAlertModal?.addEventListener("click", openAlertModal);
    DOM.closeAlertModal?.addEventListener("click", closeAlertModal);
    DOM.cancelAlert?.addEventListener("click", closeAlertModal);

    DOM.alertModal?.addEventListener("click", event => {
        if (event.target === DOM.alertModal) {
            closeAlertModal();
        }
    });
}


/* =====================================
   CREATE / UPDATE ALERT
===================================== */

function handleAlertSubmit(event) {
    event.preventDefault();

    const id = DOM.alertId.value;
    const targetPrice = Number(DOM.targetPrice.value);

    if (!Number.isFinite(targetPrice) || targetPrice <= 0) {
        showToast("Please enter a valid target price");
        return;
    }

    const existingAlert = state.alerts.find(alert => alert.id === id);

    const alertData = {
        id: id || crypto.randomUUID(),
        instrument: DOM.instrument.value,
        condition: DOM.condition.value,
        targetPrice,
        notificationType: DOM.notificationType.value,
        enabled: existingAlert ? existingAlert.enabled : true
    };

    if (id) {
        const index = state.alerts.findIndex(alert => alert.id === id);

        if (index !== -1) {
            state.alerts[index] = alertData;
        }

        showToast("Alert updated successfully");

    } else {
        state.alerts.push(alertData);
        showToast("Alert created successfully");
    }

    saveAlerts();
    renderAlerts();
    closeAlertModal();
}


/* =====================================
   ALERT FILTERS
===================================== */

function getFilteredAlerts() {
    const instrument = DOM.alertInstrumentFilter?.value || "ALL";
    const status = DOM.alertStatusFilter?.value || "ALL";

    return state.alerts.filter(alert => {
        const instrumentMatches =
            instrument === "ALL" || alert.instrument === instrument;

        const statusMatches =
            status === "ALL" ||
            (status === "ACTIVE" && alert.enabled === true) ||
            (status === "DISABLED" && alert.enabled === false);

        return instrumentMatches && statusMatches;
    });
}


/* =====================================
   RENDER ALERTS
===================================== */

function renderAlerts() {
    if (!DOM.alertList) return;

    DOM.alertList.innerHTML = "";

    if (state.alerts.length === 0) {
        DOM.alertList.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">◉</span>
                <p>No alerts created</p>
                <small>Your configured alerts will appear here.</small>
            </div>
        `;
        return;
    }

    const filteredAlerts = getFilteredAlerts();

    if (filteredAlerts.length === 0) {
        DOM.alertList.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">◉</span>
                <p>No matching alerts</p>
                <small>Try changing your filters.</small>
            </div>
        `;
        return;
    }

    filteredAlerts.forEach(alert => {
        const conditionText =
            alert.condition === "ABOVE" ? "Crosses Above" : "Crosses Below";

        const notificationText =
            alert.notificationType === "SCREEN" ? "On Screen" : "Telegram";

        const item = document.createElement("div");
        item.className = "alert-item";

        item.innerHTML = `
            <div class="alert-info">
                <span class="alert-symbol">
                    ${escapeHTML(alert.instrument)}
                    <span class="alert-status ${alert.enabled ? "" : "disabled"}">
                        ${alert.enabled ? "● ACTIVE" : "● DISABLED"}
                    </span>
                </span>

                <span class="alert-condition">
                    ${conditionText}
                    <span class="alert-target">
                        ${escapeHTML(alert.targetPrice)}
                    </span>
                </span>

                <span class="alert-notification">
                    Notification: ${notificationText}
                </span>
            </div>

            <div class="alert-actions">
                <button type="button" data-action="toggle" data-id="${escapeHTML(alert.id)}">
                    ${alert.enabled ? "Disable" : "Enable"}
                </button>

                <button type="button" data-action="edit" data-id="${escapeHTML(alert.id)}">
                    Edit
                </button>

                <button type="button" class="delete-alert"
                    data-action="delete" data-id="${escapeHTML(alert.id)}">
                    Delete
                </button>
            </div>
        `;

        DOM.alertList.appendChild(item);
    });
}


/* =====================================
   ALERT ACTIONS
===================================== */

function handleAlertListClick(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const { id, action } = button.dataset;

    const alert = state.alerts.find(item => item.id === id);

    if (!alert) return;

    switch (action) {
        case "edit":
            editAlert(alert);
            break;

        case "delete":
            state.alerts = state.alerts.filter(item => item.id !== id);

            saveAlerts();
            renderAlerts();

            showToast("Alert deleted successfully");
            break;

        case "toggle":
            alert.enabled = !alert.enabled;

            saveAlerts();
            renderAlerts();

            showToast(
                alert.enabled ? "Alert enabled" : "Alert disabled"
            );
            break;
    }
}


/* =====================================
   PRICE ALERT MONITOR
===================================== */

/**
 * Call this function whenever a new bid price arrives.
 *
 * Example:
 * handlePriceUpdate("XAUUSD", 4300.25);
 */
function handlePriceUpdate(symbol, bidPrice) {
    const currentPrice = Number(bidPrice);

    if (!Number.isFinite(currentPrice)) return;

    const previousPrice = state.previousPrices[symbol];

    // Update the stored price first.
    state.previousPrices[symbol] = currentPrice;

    // First price received is our baseline.
    // We cannot confirm a crossing without a previous price.
    if (previousPrice === undefined) return;

    const triggeredAlerts = state.alerts.filter(alert => {
        if (!alert.enabled || alert.instrument !== symbol) {
            return false;
        }

        const target = Number(alert.targetPrice);

        if (!Number.isFinite(target)) return false;

        if (alert.condition === "ABOVE") {
            return previousPrice < target && currentPrice >= target;
        }

        if (alert.condition === "BELOW") {
            return previousPrice > target && currentPrice <= target;
        }

        return false;
    });

    triggeredAlerts.forEach(alert => {
        processTriggeredAlert(alert, currentPrice);
    });
}

function processTriggeredAlert(alert, currentPrice) {
    if (alert.notificationType === "SCREEN") {
        showTriggeredAlert(alert, currentPrice);
        return;
    }

    // Telegram delivery must be implemented through the backend.
    console.warn(
        "Telegram notification is not connected yet:",
        alert.instrument
    );
}


/* =====================================
   TRIGGERED ALERT MODAL
===================================== */

function showTriggeredAlert(alert, currentPrice) {
    if (!DOM.triggeredAlertModal) return;

    const instrumentNames = {
        XAUUSD: "GOLD",
        XAGUSD: "SILVER",
        BTCUSD: "BITCOIN"
    };

    const conditionText =
        alert.condition === "ABOVE" ? "CROSSED ABOVE" : "CROSSED BELOW";

    const instrumentName = instrumentNames[alert.instrument] || "";

    DOM.triggeredInstrument.textContent =
        `${alert.instrument} · ${instrumentName}`;

    DOM.triggeredPrice.textContent = formatPrice(currentPrice);

    DOM.triggeredCondition.textContent =
        `${conditionText} ${formatPrice(alert.targetPrice)}`;

    DOM.triggeredTarget.textContent =
        formatPrice(alert.targetPrice);

    DOM.triggeredCurrent.textContent =
        formatPrice(currentPrice);

    clearTimeout(state.triggeredAlertTimeout);

    DOM.triggeredAlertModal.classList.add("active");

    state.triggeredAlertTimeout = setTimeout(() => {
        closeTriggeredAlert();
    }, CONFIG.triggeredAlertDuration);
}

function closeTriggeredAlert() {
    clearTimeout(state.triggeredAlertTimeout);

    DOM.triggeredAlertModal?.classList.remove("active");
}

function bindTriggeredAlertEvents() {
    DOM.dismissTriggeredAlert?.addEventListener(
        "click",
        closeTriggeredAlert
    );
}


/* =====================================
   VOLATILITY
===================================== */

function calculateVolatilityLevel(pipsPerMs) {
    const value = Number(pipsPerMs);

    if (!Number.isFinite(value) || value < 0) return 1;

    const thresholds = CONFIG.volatilityThresholds;

    if (value < thresholds.level2) return 1;
    if (value < thresholds.level3) return 2;
    if (value < thresholds.level4) return 3;
    if (value < thresholds.level5) return 4;

    return 5;
}

function updateVolatilityLevel(symbol, pipsPerMs) {
    const card = document.querySelector(
        `.instrument-card[data-symbol="${symbol}"]`
    );

    const levelElement = card?.querySelector(".level-value");

    if (!levelElement) return;

    const level = calculateVolatilityLevel(pipsPerMs);

    levelElement.className = `level-value level-${level}`;
    levelElement.textContent = `LEVEL ${level}`;
}


/* =====================================
   NEWS HELPERS
===================================== */

function getEventCurrency(event) {
    return String(event.country || event.currency || "N/A").toUpperCase();
}

function getEventDate(event) {
    return event.date || event.time || null;
}

function getImpactClass(impact) {
    switch (String(impact || "").toLowerCase()) {
        case "high":
            return "impact-high";

        case "medium":
            return "impact-medium";

        case "low":
            return "impact-low";

        default:
            return "impact-medium";
    }
}

function formatNewsTime(dateString) {
    if (!dateString) return "Time unavailable";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return "Time unavailable";
    }

    return new Intl.DateTimeFormat("en-GB", {
        timeZone: CONFIG.timezone,
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).format(date);
}


/* =====================================
   NEWS FILTER OPTIONS
===================================== */

function updateCurrencyFilterOptions(events) {
    const select = DOM.newsCurrencyFilter;

    if (!select) return;

    const previousSelection = select.value || "ALL";

    const currencies = [
        ...new Set(
            events
                .map(getEventCurrency)
                .filter(currency => currency !== "N/A" && currency !== "ALL")
        )
    ].sort();

    select.innerHTML = `<option value="ALL">All Currencies</option>`;

    currencies.forEach(currency => {
        const option = document.createElement("option");

        option.value = currency;
        option.textContent = currency;

        select.appendChild(option);
    });

    select.value = currencies.includes(previousSelection)
        ? previousSelection
        : "ALL";
}


/* =====================================
   NEWS FILTERING
===================================== */

function getFilteredNews() {
    const currency = DOM.newsCurrencyFilter?.value || "ALL";
    const impact = DOM.newsImpactFilter?.value || "ALL";

    return state.economicEvents.filter(event => {
        const currencyMatches =
            currency === "ALL" || getEventCurrency(event) === currency;

        const impactMatches =
            impact === "ALL" ||
            String(event.impact || "").toUpperCase() === impact;

        return currencyMatches && impactMatches;
    });
}


/* =====================================
   RENDER NEWS
===================================== */

function renderNews() {
    if (!DOM.newsList) return;

    DOM.newsList.innerHTML = "";

    if (state.economicEvents.length === 0) {
        DOM.newsList.innerHTML = `
            <div class="news-empty">
                No economic events available.
            </div>
        `;
        return;
    }

    const events = [...getFilteredNews()].sort((a, b) => {
        const dateA = new Date(getEventDate(a) || 0).getTime();
        const dateB = new Date(getEventDate(b) || 0).getTime();

        return (
            (Number.isNaN(dateA) ? Infinity : dateA) -
            (Number.isNaN(dateB) ? Infinity : dateB)
        );
    });

    if (events.length === 0) {
        DOM.newsList.innerHTML = `
            <div class="news-empty">
                No matching economic events.
            </div>
        `;
        return;
    }

    events.forEach(event => {
        const item = document.createElement("div");
        item.className = "news-item";

        const impact = document.createElement("span");
        impact.className = `news-impact ${getImpactClass(event.impact)}`;
        impact.textContent = String(event.impact || "Unknown").toUpperCase();

        const details = document.createElement("div");
        details.className = "news-details";

        const title = document.createElement("div");
        title.className = "news-title";
        title.textContent = event.title || "Unknown Event";

        const metadata = document.createElement("div");
        metadata.className = "news-metadata";

        const time = document.createElement("span");
        time.textContent = formatNewsTime(getEventDate(event));

        const currency = document.createElement("span");
        currency.textContent = getEventCurrency(event);

        metadata.append(time, currency);
        details.append(title, metadata);

        const result = document.createElement("div");
        result.className = "news-result";

        const resultParts = [];

        if (event.actual) resultParts.push(`Actual: ${event.actual}`);
        if (event.forecast) resultParts.push(`Forecast: ${event.forecast}`);
        if (event.previous) resultParts.push(`Previous: ${event.previous}`);

        result.textContent = resultParts.length
            ? resultParts.join(" | ")
            : (event.status || "Scheduled").toUpperCase();

        item.append(impact, details, result);
        DOM.newsList.appendChild(item);
    });
}


/* =====================================
   NEWS CACHE
===================================== */

function getCachedNews() {
    try {
        const value = localStorage.getItem(CONFIG.newsCacheKey);
        return value ? JSON.parse(value) : null;

    } catch (error) {
        console.warn("Unable to read news cache:", error);
        return null;
    }
}

function saveNewsCache(events) {
    try {
        localStorage.setItem(
            CONFIG.newsCacheKey,
            JSON.stringify({
                savedAt: Date.now(),
                data: events
            })
        );

    } catch (error) {
        console.warn("Unable to save news cache:", error);
    }
}

function isNewsCacheValid(cache) {
    return Boolean(
        cache &&
        cache.savedAt &&
        Array.isArray(cache.data) &&
        Date.now() - cache.savedAt < CONFIG.newsCacheDuration
    );
}

function displayNewsData(events, source) {
    state.economicEvents = events;

    updateCurrencyFilterOptions(events);
    renderNews();

    if (DOM.newsStatus) {
        DOM.newsStatus.textContent =
            `${events.length} EVENTS · ${source.toUpperCase()}`;
    }
}


/* =====================================
   LOAD ECONOMIC NEWS
===================================== */

async function loadEconomicNews() {
    const cached = getCachedNews();

    if (isNewsCacheValid(cached)) {
        displayNewsData(cached.data, "cached");
        return;
    }

    try {
        if (DOM.newsStatus) {
            DOM.newsStatus.textContent = "Updating...";
        }

        const response = await fetch(CONFIG.newsApi);

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const result = await response.json();

        if (
            result?.success !== true ||
            !Array.isArray(result.data)
        ) {
            throw new Error(
                result?.message || "Invalid economic calendar response"
            );
        }

        saveNewsCache(result.data);
        displayNewsData(result.data, "updated");

    } catch (error) {
        console.error("Failed to load economic news:", error);

        if (cached && Array.isArray(cached.data)) {
            displayNewsData(cached.data, "offline cache");
            return;
        }

        if (DOM.newsStatus) {
            DOM.newsStatus.textContent = "Unavailable";
        }

        if (DOM.newsList) {
            DOM.newsList.innerHTML = `
                <div class="news-empty">
                    Unable to load economic news.
                </div>
            `;
        }
    }
}


/* =====================================
   EVENT BINDING
===================================== */

function bindEvents() {
    bindAlertModalEvents();
    bindTriggeredAlertEvents();

    DOM.alertForm?.addEventListener("submit", handleAlertSubmit);

    DOM.alertList?.addEventListener("click", handleAlertListClick);

    DOM.alertInstrumentFilter?.addEventListener("change", renderAlerts);
    DOM.alertStatusFilter?.addEventListener("change", renderAlerts);

    DOM.newsCurrencyFilter?.addEventListener("change", renderNews);
    DOM.newsImpactFilter?.addEventListener("change", renderNews);
}


/* =====================================
   INITIALIZATION
===================================== */

function initializeApp() {
    bindEvents();

    renderAlerts();

    loadEconomicNews();

    // Refresh the backend news endpoint every minute.
    // The backend should handle its own three-day upstream cache.
    setInterval(loadEconomicNews, 60 * 1000);
}

initializeApp();

/*
 * Exported for your WebSocket module.
 * Example:
 * handlePriceUpdate("XAUUSD", 4300.25);
 */
window.handlePriceUpdate = handlePriceUpdate;
window.updateVolatilityLevel = updateVolatilityLevel;
