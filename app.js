"use strict";

/** Narrowest a month gets in the chart, in pixels. With more months than fit, the chart scrolls. */
const MIN_MONTH_WIDTH = 72;

const CHART_COLORS = {
    light: { rest: "#2a78d6", gained: "#3aa655", spent: "#8e5bd0", lost: "#b3372f", text: "#5c6470", line: "#d5d9df" },
    dark: { rest: "#3987e5", gained: "#45b565", spent: "#8e5bd0", lost: "#d04f45", text: "#a0a8b4", line: "#3d434d" },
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
        interest: "Interest %/yr",
        gained: "Gained",
        lost: "Lost",
        difference: "Difference",
        spent: "Spent",
        remaining: "Remaining",
        actionCount: "Number of months",
        fill: "Fill in Turkey's official rates",
        chart: "Remaining, gained, spent and lost amount by month",
        chartRest: "Remaining without interest",
        monthStart: "Start",
        monthEnd: "End",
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
        interest: "Yıllık faiz %",
        gained: "Kazanç",
        lost: "Kayıp",
        difference: "Fark",
        spent: "Harcama",
        remaining: "Kalan",
        actionCount: "Ay sayısı",
        fill: "Türkiye'nin resmî oranlarını doldur",
        chart: "Aylara göre kalan, kazanç, harcama ve kayıp",
        chartRest: "Faiz hariç kalan",
        monthStart: "Ay başı",
        monthEnd: "Ay sonu",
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
const gainedText = /** @type {HTMLElement} */ (document.getElementById("gained"));
const gainedShareText = /** @type {HTMLElement} */ (document.getElementById("gained-share"));
const spentText = /** @type {HTMLElement} */ (document.getElementById("spent"));
const spentShareText = /** @type {HTMLElement} */ (document.getElementById("spent-share"));
const remainingText = /** @type {HTMLElement} */ (document.getElementById("remaining"));
const differenceCell = /** @type {HTMLTableCellElement} */ (document.getElementById("difference-cell"));
const differenceText = /** @type {HTMLElement} */ (document.getElementById("difference"));
const differenceShareText = /** @type {HTMLElement} */ (document.getElementById("difference-share"));
const lostShareText = /** @type {HTMLElement} */ (document.getElementById("lost-share"));
const inflationText = /** @type {HTMLElement} */ (document.getElementById("inflation"));
const monthsBody = /** @type {HTMLTableSectionElement} */ (document.getElementById("months"));
const monthsScroller = /** @type {HTMLDivElement} */ (document.getElementById("months-scroller"));
const actionCountSelect = /** @type {HTMLSelectElement} */ (document.getElementById("action-count"));
const addMonthButton = /** @type {HTMLButtonElement} */ (document.getElementById("add-month"));
const removeMonthButton = /** @type {HTMLButtonElement} */ (document.getElementById("remove-month"));
const chartScroller = /** @type {HTMLDivElement} */ (document.getElementById("chart-scroller"));
const chartTrack = /** @type {HTMLDivElement} */ (document.getElementById("chart-track"));
const chartCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById("chart"));
const fillButton = /** @type {HTMLButtonElement} */ (document.getElementById("fill"));
const languageButton = /** @type {HTMLButtonElement} */ (document.getElementById("language"));

const now = new Date();

const state = {
    /** Plain digits with a "." for decimals, or empty. */
    amount: "100000",
    currency: "TRY",
    start: toKey(now.getFullYear(), 0),
    end: toKey(now.getFullYear(), now.getMonth()),
    /** Rates as typed, by month: { "2026-01": "4.84" }. Kept when the starting month changes. @type {Record<string, string>} */
    rates: {},
    /** Yearly deposit interest as typed, by month. Works like rates. @type {Record<string, string>} */
    interest: {},
    /** Amount spent each month, in that month's money, as typed. Works like rates. @type {Record<string, string>} */
    spending: {},
};

let language = loadLanguage();

/**
 * @typedef {{ name: string, start: number, gained: number, spent: number, lost: number, end: number }} Month
 * What the chart shows. Each month starts with what the one before ended with.
 * @type {Month[]}
 */
let chartMonths = [];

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
    renderAmount();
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

/**
 * @param {"rates" | "interest" | "spending"} kind which of the state's values it edits
 * @param {string} key
 * @param {string} label
 */
function createInput(kind, key, label) {
    const input = document.createElement("input");
    input.type = kind === "spending" ? "text" : "number";
    input.inputMode = "decimal";
    input.min = kind === "rates" ? "-99" : "0";
    input.step = "any";
    input.autocomplete = "off";
    const value = state[kind][key] ?? "";
    input.value = kind === "spending" ? formatAmount(value) : value;
    input.className = kind;
    input.dataset.kind = kind;
    input.dataset.month = key;
    input.setAttribute("aria-label", label);
    return input;
}

/**
 * The number typed in a row, or 0 if it's empty or out of range.
 * @param {HTMLTableRowElement} row
 * @param {"rates" | "interest" | "spending"} kind
 */
function readInput(row, kind) {
    const input = /** @type {HTMLInputElement} */ (row.querySelector(`.${kind}`));
    if (kind === "spending") {
        return Number(state.spending[input.dataset.month] ?? 0);
    }
    return input.validity.valid ? Number(input.value) : 0;
}

/** @param {number} difference */
function differenceClass(difference) {
    if (difference === 0) {
        return "difference";
    }
    return difference < 0 ? "difference lost" : "difference gained";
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

        const row = document.createElement("tr");
        row.insertCell().textContent = String(rows.length + 1);
        row.insertCell().textContent = name;
        row.insertCell().append(createInput("rates", key, `${TEXTS[language].inflation}, ${name}`));
        row.insertCell().append(createInput("interest", key, `${TEXTS[language].interest}, ${name}`));
        row.insertCell().className = "lost";
        row.insertCell().className = "gained";
        row.insertCell();
        const spentCell = row.insertCell();
        spentCell.className = "spent";
        spentCell.append(createInput("spending", key, `${TEXTS[language].spent}, ${name}`));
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

/**
 * Reads a typed or pasted amount into plain digits, with "." for decimals.
 * @param {string} text e.g. "100.000,50"
 */
function parseAmount(text) {
    const clean = text.replace(/[^\d.,]/g, "");
    const last = Math.max(clean.lastIndexOf("."), clean.lastIndexOf(","));
    if (last === -1) {
        return clean;
    }
    // A lone "1.500" is 1500 in Turkish but 1.5 in English; "1.500.000" can only be thousands.
    const separator = clean[last];
    const group = new Intl.NumberFormat(locale()).formatToParts(100000).find(({ type }) => type === "group")?.value;
    const isGrouped = new RegExp(`^\\d{1,3}(\\${separator}\\d{3})+$`).test(clean);
    if (isGrouped && (separator === group || clean.indexOf(separator) !== last)) {
        return clean.replace(/\D/g, "");
    }
    const digits = clean.slice(0, last).replace(/\D/g, "");
    return `${digits || "0"}.${clean.slice(last + 1)}`;
}

/**
 * An amount as shown in a field: with thousands separators, or without them while it's being edited.
 * @param {string} amount plain digits
 */
function formatAmount(amount, editing = false) {
    const format = new Intl.NumberFormat(locale(), { useGrouping: !editing, maximumFractionDigits: 10 });
    return amount === "" ? "" : format.format(Number(amount));
}

function renderAmount() {
    amountInput.value = formatAmount(state.amount, document.activeElement === amountInput);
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

/**
 * Each month the bank adds interest, then that month's inflation shrinks what it all can buy.
 * Everything is in the starting month's prices, so in every row: before + gained - lost - spent = remaining.
 */
function calculate() {
    const percent = new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 1 });
    const signedPercent = new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
    const money = moneyFormat();
    const signedMoney = moneyFormat({ signDisplay: "exceptZero" });
    const amount = Number(state.amount);
    let worth = amount;
    let prices = 1;
    let totalGained = 0;
    let totalLost = 0;
    let totalSpent = 0;
    chartMonths = [];
    for (const row of monthsBody.rows) {
        const rise = 1 + readInput(row, "rates") / 100;
        const monthlyInterest = (readInput(row, "interest") / 100 / 365) * 30;
        const gained = worth * monthlyInterest;
        const kept = (worth + gained) / rise;
        const lost = worth + gained - kept;
        prices *= rise;
        // Typed in that month's money, so it's converted too. Can't spend more than what's left.
        const spent = Math.min(readInput(row, "spending") / prices, kept);
        const next = kept - spent;
        row.cells[4].textContent = money.format(lost);
        row.cells[5].textContent = money.format(gained);
        row.cells[6].textContent = signedMoney.format(kept - worth);
        row.cells[6].className = differenceClass(kept - worth);
        row.cells[8].textContent = money.format(next);
        totalGained += gained;
        totalLost += lost;
        totalSpent += spent;
        chartMonths.push({ name: row.cells[1].textContent ?? "", start: worth, gained, spent, lost, end: next });
        worth = next;
    }
    monthCountText.textContent = TEXTS[language].months(monthsBody.rows.length);
    totalText.textContent = money.format(totalLost);
    gainedText.textContent = money.format(totalGained);
    remainingText.textContent = money.format(worth);
    const difference = totalGained - totalLost;
    differenceCell.className = differenceClass(difference);
    differenceText.textContent = signedMoney.format(difference);
    differenceShareText.textContent = signedPercent.format(amount > 0 ? difference / amount : 0);
    spentText.textContent = money.format(totalSpent);
    spentShareText.textContent = percent.format(amount > 0 ? totalSpent / amount : 0);
    lostShareText.textContent = percent.format(amount > 0 ? totalLost / amount : 0);
    gainedShareText.textContent = percent.format(amount > 0 ? totalGained / amount : 0);
    inflationText.textContent = percent.format(prices - 1);
    const amounts = [...document.querySelectorAll("tbody td:nth-child(n + 5), tfoot td div")];
    const longest = Math.max(...amounts.map((element) => element.textContent?.length ?? 0));
    monthsScroller.style.setProperty("--amount-length", String(longest));
    renderChart();
}

/** Points at the whole month under the pointer, through its end points. */
Chart.Interaction.modes.month = (chart, event) => {
    const month = Math.floor(chart.scales.x.getValueForPixel(event.x));
    if (!chartMonths[month]) {
        return [];
    }
    const index = month * 2 + 1;
    return chart.getSortedVisibleDatasetMetas().map((meta) => ({ element: meta.data[index], datasetIndex: meta.index, index }));
};

// Each month is a slope from its start (left) to its end (right), so a month has two points.
// The areas aren't stacked by Chart.js, which can't have two points in one place; each fills down to the one below.
const chart = new Chart(chartCanvas, {
    type: "line",
    data: {
        datasets: [
            { data: [], fill: "origin" },
            { data: [], fill: "-1" },
            { data: [], fill: "-1" },
            { data: [], fill: "-1" },
        ],
    },
    options: {
        animation: false,
        maintainAspectRatio: false,
        // The new size is only known after this.
        onResize: () => requestAnimationFrame(scrollChart),
        interaction: { mode: "month", intersect: false },
        elements: {
            line: { borderWidth: 0 },
            point: { radius: 0, hoverRadius: 0 },
        },
        scales: {
            x: {
                type: "linear",
                min: 0,
                // Lines between the months, over the areas.
                grid: { z: 1 },
                // Otherwise the plot changes width with the last label in view.
                afterFit: (scale) => {
                    scale.paddingRight = 0;
                },
                ticks: {
                    includeBounds: false,
                    stepSize: 1,
                    maxTicksLimit: 1000,
                    maxRotation: 0,
                    autoSkipPadding: 12,
                    align: "start",
                    callback: (value) => chartMonths[Number(value)]?.name ?? "",
                },
            },
            y: {
                ticks: {
                    maxTicksLimit: 8,
                    callback: (value) => moneyFormat({ notation: "compact", minimumFractionDigits: 0 }).format(Number(value)),
                },
            },
        },
        plugins: {
            tooltip: {
                callbacks: {
                    title: ([item]) => monthOf(item).name,
                    label: (item) => {
                        const { start, gained, spent, lost } = monthOf(item);
                        const texts = TEXTS[language];
                        const money = moneyFormat();
                        return [
                            ` ${texts.monthStart}: ${money.format(start)}`,
                            ` ${texts.gained}: ${money.format(gained)}`,
                            ` ${texts.spent}: ${money.format(spent)}`,
                            ` ${texts.lost}: ${money.format(lost)}`,
                        ][item.datasetIndex];
                    },
                    footer: ([item]) => `${TEXTS[language].monthEnd}: ${moneyFormat().format(monthOf(item).end)}`,
                },
            },
        },
    },
});

/** @param {{ dataIndex: number }} item */
function monthOf(item) {
    return chartMonths[Math.floor(item.dataIndex / 2)];
}

/** Over each month the interest (green) grows on top of the money while spending (purple) and the loss (red) eat into it. */
function renderChart() {
    const texts = TEXTS[language];
    const [rest, gained, spent, lost] = chart.data.datasets;
    /** @param {(month: Month) => number} end the area's top at the end of the month */
    const slopes = (end) => chartMonths.flatMap((month, i) => [{ x: i, y: month.start }, { x: i + 1, y: end(month) }]);
    rest.label = texts.chartRest;
    rest.data = slopes((month) => Math.max(0, month.end - month.gained));
    gained.label = texts.gained;
    gained.data = slopes((month) => month.end);
    spent.label = texts.spent;
    spent.data = slopes((month) => month.end + month.spent);
    lost.label = texts.lost;
    // Falling prices make the loss negative; that gain is already in what remains.
    lost.data = slopes((month) => month.end + month.spent + Math.max(0, month.lost));

    // A month changes only a few percent, so leave out most of what doesn't change.
    const low = Math.min(...rest.data.map(({ y }) => y));
    const high = Math.max(...lost.data.map(({ y }) => y));
    chart.options.scales.y.suggestedMin = high > low ? Math.max(0, low - (high - low) / 2) : 0;
    // Chart.js only looks at the months in view; this keeps the scale still while scrolling.
    chart.options.scales.y.suggestedMax = high;
    colorChart();
    scrollChart();
}

/** Shows the months at the scroll position. Only they move, so the amounts and the legend stay in view. */
function scrollChart() {
    const visible = Math.min(chartMonths.length, chart.chartArea.width / MIN_MONTH_WIDTH);
    const hidden = chartMonths.length - visible;
    chartTrack.style.width = `calc(100% + ${hidden * MIN_MONTH_WIDTH}px)`;
    const first = Math.min(hidden, chartScroller.scrollLeft / MIN_MONTH_WIDTH);
    chart.options.scales.x.min = first;
    chart.options.scales.x.max = first + visible;
    chart.update();
}

function colorChart() {
    const colors = CHART_COLORS[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
    const [rest, gained, spent, lost] = chart.data.datasets;
    rest.backgroundColor = colors.rest;
    gained.backgroundColor = colors.gained;
    spent.backgroundColor = colors.spent;
    lost.backgroundColor = colors.lost;
    chart.options.color = colors.text;
    chart.options.scales.x.ticks.color = colors.text;
    chart.options.scales.y.ticks.color = colors.text;
    chart.options.scales.x.grid.color = colors.line;
    chart.options.scales.y.grid.color = colors.line;
    chart.update();
}

chartScroller.addEventListener("scroll", scrollChart);

currencySelect.value = state.currency;
startInput.max = toKey(now.getFullYear(), now.getMonth());
startInput.value = state.start;
renderTexts();

amountInput.addEventListener("input", () => {
    state.amount = parseAmount(amountInput.value);
    calculate();
});
amountInput.addEventListener("focus", renderAmount);
amountInput.addEventListener("blur", renderAmount);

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
    for (let i = 0; i < Number(actionCountSelect.value); i++) {
        const next = new Date(year, month + i);
        state.end = toKey(next.getFullYear(), next.getMonth());
        // A removed month comes back with its values; a new one takes the top ones.
        state.rates[state.end] ??= state.rates[state.start] ?? "";
        state.interest[state.end] ??= state.interest[state.start] ?? "";
        state.spending[state.end] ??= state.spending[state.start] ?? "";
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
    const isAmount = input.dataset.kind === "spending";
    const values = state[input.dataset.kind];
    const value = isAmount ? parseAmount(input.value) : input.value;
    values[input.dataset.month] = value;
    const inputs = /** @type {NodeListOf<HTMLInputElement>} */ (monthsBody.querySelectorAll(`.${input.dataset.kind}`));
    if (input === inputs[0]) {
        // The top value is copied to every month below it.
        for (const other of [...inputs].slice(1)) {
            other.value = isAmount ? formatAmount(value) : value;
            values[other.dataset.month] = value;
        }
        // Removed months too, so they don't come back with an outdated value.
        for (const key of Object.keys(values)) {
            if (key > state.end) {
                values[key] = value;
            }
        }
    }
    calculate();
});

for (const type of ["focusin", "focusout"]) {
    monthsBody.addEventListener(type, (event) => {
        const input = /** @type {HTMLInputElement} */ (event.target);
        if (input.dataset.kind === "spending") {
            input.value = formatAmount(state.spending[input.dataset.month] ?? "", type === "focusin");
        }
    });
}

// The wheel nudges a focused rate by 0.1 and spending by 100; otherwise the page scrolls as usual.
monthsBody.addEventListener("wheel", (event) => {
    const input = /** @type {HTMLElement} */ (event.target);
    if (!(input instanceof HTMLInputElement) || input !== document.activeElement || event.deltaY === 0) {
        return;
    }
    event.preventDefault();
    const isAmount = input.dataset.kind === "spending";
    const current = Number(state[input.dataset.kind][input.dataset.month] ?? 0);
    const value = current - Math.sign(event.deltaY) * (isAmount ? 100 : 0.1);
    const next = String(Math.max(Number(input.min), Number(value.toFixed(2))));
    input.value = isAmount ? formatAmount(next, true) : next;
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
