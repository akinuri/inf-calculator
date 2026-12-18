"use strict";

const CHART_COLORS = {
    light: { lost: "#c9433a", remaining: "#2a78d6", text: "#5c6470", line: "#d5d9df" },
    dark: { lost: "#d95a50", remaining: "#3987e5", text: "#a0a8b4", line: "#3d434d" },
};

const LANGUAGE_KEY = "inf-calculator-language";

const TEXTS = {
    en: {
        title: "Inflation loss calculator",
        darkMode: "Dark mode",
        amount: "Amount",
        currency: "Currency",
        start: "Starting month",
        month: "Month",
        inflation: "Inflation %",
        lost: "Lost",
        remaining: "Remaining",
        actionCount: "Number of months",
        fill: "Fill in Turkey's official rates",
        lostSoFar: "Lost so far",
        chart: "Lost and remaining amount by month",
        confirmFill: "Replace the rates you entered with the official ones?",
        /** @param {number} n */
        months: (n) => (n === 1 ? "1 month" : `${n} months`),
        /** @param {number} n */
        add: (n) => (n === 1 ? "Add month" : "Add months"),
        /** @param {number} n */
        remove: (n) => (n === 1 ? "Remove month" : "Remove months"),
    },
    tr: {
        title: "Enflasyon kaybı hesabı",
        darkMode: "Koyu tema",
        amount: "Tutar",
        currency: "Para birimi",
        start: "Başlangıç ayı",
        month: "Ay",
        inflation: "Enflasyon %",
        lost: "Kayıp",
        remaining: "Kalan",
        actionCount: "Ay sayısı",
        fill: "Türkiye'nin resmî oranlarını doldur",
        lostSoFar: "Toplam kayıp",
        chart: "Aylara göre kayıp ve kalan tutar",
        confirmFill: "Girdiğiniz oranlar resmî oranlarla değiştirilsin mi?",
        /** @param {number} n */
        months: (n) => `${n} ay`,
        add: () => "Ay ekle",
        remove: () => "Ay çıkar",
    },
};

const amountInput = /** @type {HTMLInputElement} */ (document.getElementById("amount"));
const currencySelect = /** @type {HTMLSelectElement} */ (document.getElementById("currency"));
const startInput = /** @type {HTMLInputElement} */ (document.getElementById("start"));
const monthCountText = /** @type {HTMLElement} */ (document.getElementById("month-count"));
const totalText = /** @type {HTMLElement} */ (document.getElementById("total"));
const remainingText = /** @type {HTMLElement} */ (document.getElementById("remaining"));
const lostShareText = /** @type {HTMLElement} */ (document.getElementById("lost-share"));
const inflationText = /** @type {HTMLElement} */ (document.getElementById("inflation"));
const monthsBody = /** @type {HTMLTableSectionElement} */ (document.getElementById("months"));
const monthsScroller = /** @type {HTMLDivElement} */ (document.getElementById("months-scroller"));
const actionCountSelect = /** @type {HTMLSelectElement} */ (document.getElementById("action-count"));
const addMonthButton = /** @type {HTMLButtonElement} */ (document.getElementById("add-month"));
const removeMonthButton = /** @type {HTMLButtonElement} */ (document.getElementById("remove-month"));
const chartCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById("chart"));
const fillButton = /** @type {HTMLButtonElement} */ (document.getElementById("fill"));
const languageButton = /** @type {HTMLButtonElement} */ (document.getElementById("language"));

const now = new Date();

const state = {
    amount: "100000",
    currency: "TRY",
    start: toKey(now.getFullYear(), 0),
    end: toKey(now.getFullYear(), now.getMonth()),
    /** Rates as typed, by month: { "2026-01": "4.84" }. Kept when the starting month changes. @type {Record<string, string>} */
    rates: {},
};

let language = loadLanguage();

/** The chosen language, or else the browser's. @returns {"en" | "tr"} */
function loadLanguage() {
    let saved = null;
    try {
        saved = localStorage.getItem(LANGUAGE_KEY);
    } catch {
        // Storage unavailable: use the browser's language.
    }
    if (saved === "en" || saved === "tr") {
        return saved;
    }
    return navigator.language.startsWith("tr") ? "tr" : "en";
}

/** For numbers and month names. Keeps the browser's own kind of English. */
function locale() {
    return navigator.languages.find((tag) => tag.startsWith(language)) ?? language;
}

/** Puts the whole page in the current language. */
function renderTexts() {
    const texts = TEXTS[language];
    document.documentElement.lang = language;
    document.title = texts.title;
    for (const element of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("[data-i18n]"))) {
        element.textContent = texts[element.dataset.i18n];
    }
    for (const element of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("[data-i18n-label]"))) {
        element.setAttribute("aria-label", texts[element.dataset.i18nLabel]);
    }
    // The button names the language it switches to.
    languageButton.textContent = language === "tr" ? "EN" : "TR";
    languageButton.setAttribute("aria-label", language === "tr" ? "English" : "Türkçe");
    renderActionTexts();
    renderMonths();
}

function renderActionTexts() {
    const count = Number(actionCountSelect.value);
    addMonthButton.textContent = TEXTS[language].add(count);
    removeMonthButton.textContent = TEXTS[language].remove(count);
}

/**
 * @param {number} year
 * @param {number} month 0-based
 */
function toKey(year, month) {
    return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}`;
}

/** One row per month, from the starting month to the end month. */
function renderMonths() {
    const monthName = new Intl.DateTimeFormat(locale(), { month: "short" });
    const [startYear, startMonth] = state.start.split("-").map(Number);
    const rows = [];
    for (let date = new Date(startYear, startMonth - 1); ; date.setMonth(date.getMonth() + 1)) {
        const key = toKey(date.getFullYear(), date.getMonth());
        if (key > state.end) {
            break;
        }
        const name = `${date.getFullYear()} ${monthName.format(date)}`;

        const input = document.createElement("input");
        input.type = "number";
        input.min = "-99";
        input.step = "any";
        input.autocomplete = "off";
        input.value = state.rates[key] ?? "";
        input.dataset.month = key;
        input.setAttribute("aria-label", `${TEXTS[language].inflation}, ${name}`);

        const row = document.createElement("tr");
        row.insertCell().textContent = String(rows.length + 1);
        row.insertCell().textContent = name;
        row.insertCell().append(input);
        row.insertCell().className = "lost";
        row.insertCell().className = "remaining";
        rows.push(row);
    }
    monthsBody.replaceChildren(...rows);
    removeMonthButton.disabled = rows.length === 1;
    fillButton.disabled = officialMonths().length === 0;
    calculate();
}

/** The shown months that have an official rate. The newest ones may not be published yet. */
function officialMonths() {
    return Object.keys(TURKEY_INFLATION).filter((key) => key >= state.start && key <= state.end);
}

/** @param {Intl.NumberFormatOptions} [options] */
function moneyFormat(options) {
    return new Intl.NumberFormat(locale(), {
        style: "currency",
        currency: state.currency,
        currencyDisplay: "narrowSymbol",
        ...options,
    });
}

/** The money stays the same while prices rise, so each month's loss is the drop in what it can buy. */
function calculate() {
    const percent = new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 1 });
    const money = moneyFormat();
    const amount = Math.max(0, Number(state.amount));
    let worth = amount;
    let prices = 1;
    /** @type {{ name: string, worth: number }[]} */
    const months = [];
    for (const row of monthsBody.rows) {
        const input = /** @type {HTMLInputElement} */ (row.querySelector("input"));
        const rate = input.validity.valid ? Number(input.value) : 0;
        prices *= 1 + rate / 100;
        const next = amount / prices;
        row.cells[3].textContent = money.format(worth - next);
        row.cells[4].textContent = money.format(next);
        worth = next;
        months.push({ name: row.cells[1].textContent ?? "", worth });
    }
    monthCountText.textContent = TEXTS[language].months(monthsBody.rows.length);
    totalText.textContent = money.format(amount - worth);
    remainingText.textContent = money.format(worth);
    lostShareText.textContent = percent.format(1 - 1 / prices);
    inflationText.textContent = percent.format(prices - 1);
    renderChart(amount, months);
}

const chart = new Chart(chartCanvas, {
    type: "bar",
    data: {
        labels: [],
        datasets: [
            { data: [], maxBarThickness: 40 },
            { data: [], maxBarThickness: 40 },
        ],
    },
    options: {
        animation: false,
        maintainAspectRatio: false,
        // Point anywhere in a month's column to read it.
        interaction: { mode: "index", intersect: false },
        scales: {
            x: { stacked: true, grid: { display: false } },
            y: {
                stacked: true,
                ticks: {
                    maxTicksLimit: 6,
                    callback: (value) => moneyFormat({ notation: "compact", minimumFractionDigits: 0 }).format(Number(value)),
                },
            },
        },
        plugins: {
            tooltip: {
                callbacks: {
                    label: (item) => ` ${item.dataset.label}: ${moneyFormat().format(item.parsed.y)}`,
                },
            },
        },
    },
});

/**
 * One column per month: what remains, with what's been lost so far on top.
 * @param {number} amount
 * @param {{ name: string, worth: number }[]} months worth: what's left after that month
 */
function renderChart(amount, months) {
    const [remaining, lost] = chart.data.datasets;
    chart.data.labels = months.map(({ name }) => name);
    remaining.label = TEXTS[language].remaining;
    remaining.data = months.map(({ worth }) => worth);
    lost.label = TEXTS[language].lostSoFar;
    lost.data = months.map(({ worth }) => amount - worth);
    colorChart();
}

function colorChart() {
    const colors = CHART_COLORS[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
    const [remaining, lost] = chart.data.datasets;
    remaining.backgroundColor = colors.remaining;
    lost.backgroundColor = colors.lost;
    chart.options.color = colors.text;
    chart.options.scales.x.ticks.color = colors.text;
    chart.options.scales.y.ticks.color = colors.text;
    chart.options.scales.y.grid.color = colors.line;
    chart.update();
}

amountInput.value = state.amount;
currencySelect.value = state.currency;
startInput.max = toKey(now.getFullYear(), now.getMonth());
startInput.value = state.start;
renderTexts();

amountInput.addEventListener("input", () => {
    state.amount = amountInput.value;
    calculate();
});

currencySelect.addEventListener("change", () => {
    state.currency = currencySelect.value;
    calculate();
});

startInput.addEventListener("input", () => {
    // Half-typed years are out of range; wait for a complete one.
    if (startInput.validity.valid) {
        state.start = startInput.value;
        if (state.end < state.start) {
            state.end = state.start;
        }
        renderMonths();
    }
});

actionCountSelect.addEventListener("change", renderActionTexts);

addMonthButton.addEventListener("click", () => {
    const [year, month] = state.end.split("-").map(Number);
    const topRate = monthsBody.querySelector("input")?.value ?? "";
    for (let i = 0; i < Number(actionCountSelect.value); i++) {
        const next = new Date(year, month + i);
        state.end = toKey(next.getFullYear(), next.getMonth());
        // A removed month comes back with its rate; a new one takes the top rate.
        state.rates[state.end] ??= topRate;
    }
    renderMonths();
    monthsScroller.scrollTop = monthsScroller.scrollHeight;
});

removeMonthButton.addEventListener("click", () => {
    const [year, month] = state.end.split("-").map(Number);
    const last = new Date(year, month - 1 - Number(actionCountSelect.value));
    const end = toKey(last.getFullYear(), last.getMonth());
    // Always leaves the starting month.
    state.end = end < state.start ? state.start : end;
    renderMonths();
    monthsScroller.scrollTop = monthsScroller.scrollHeight;
});

fillButton.addEventListener("click", () => {
    const months = officialMonths();
    const replaces = months.some((key) => state.rates[key] && Number(state.rates[key]) !== TURKEY_INFLATION[key]);
    if (replaces && !confirm(TEXTS[language].confirmFill)) {
        return;
    }
    for (const key of months) {
        state.rates[key] = String(TURKEY_INFLATION[key]);
    }
    renderMonths();
});

monthsBody.addEventListener("input", (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    state.rates[input.dataset.month] = input.value;
    const inputs = monthsBody.querySelectorAll("input");
    if (input === inputs[0]) {
        // The top rate is copied to every month below it.
        for (const other of [...inputs].slice(1)) {
            other.value = input.value;
            state.rates[other.dataset.month] = input.value;
        }
        // Removed months too, so they don't come back with an outdated rate.
        for (const key of Object.keys(state.rates)) {
            if (key > state.end) {
                state.rates[key] = input.value;
            }
        }
    }
    calculate();
});

// The wheel nudges a focused rate by 0.1; otherwise the page scrolls as usual.
monthsBody.addEventListener("wheel", (event) => {
    const input = /** @type {HTMLElement} */ (event.target);
    if (!(input instanceof HTMLInputElement) || input !== document.activeElement || event.deltaY === 0) {
        return;
    }
    event.preventDefault();
    const value = Number(input.value) - Math.sign(event.deltaY) * 0.1;
    input.value = String(Math.max(-99, Number(value.toFixed(2))));
    input.dispatchEvent(new Event("input", { bubbles: true }));
}, { passive: false });

languageButton.addEventListener("click", () => {
    language = language === "tr" ? "en" : "tr";
    renderTexts();
    try {
        localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
        // Storage unavailable: the language just won't be remembered.
    }
});

const themeButton = /** @type {HTMLButtonElement} */ (document.getElementById("theme"));
const root = document.documentElement;
themeButton.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));

themeButton.addEventListener("click", () => {
    const dark = root.dataset.theme !== "dark";
    root.dataset.theme = dark ? "dark" : "light";
    themeButton.setAttribute("aria-pressed", String(dark));
    colorChart();
    try {
        localStorage.setItem("inf-calculator-theme", root.dataset.theme);
    } catch {
        // Storage unavailable: the theme just won't be remembered.
    }
});
