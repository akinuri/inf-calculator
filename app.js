"use strict";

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

const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const monthName = new Intl.DateTimeFormat(undefined, { month: "short" });

const now = new Date();

const state = {
    amount: "100000",
    currency: "TRY",
    start: toKey(now.getFullYear(), 0),
    end: toKey(now.getFullYear(), now.getMonth()),
    /** Rates as typed, by month: { "2026-01": "4.84" }. Kept when the starting month changes. @type {Record<string, string>} */
    rates: {},
};

/**
 * @param {number} year
 * @param {number} month 0-based
 */
function toKey(year, month) {
    return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}`;
}

/** One row per month, from the starting month to the end month. */
function renderMonths() {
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
        input.setAttribute("aria-label", `Inflation % for ${name}`);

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
    calculate();
}

/** The money stays the same while prices rise, so each month's loss is the drop in what it can buy. */
function calculate() {
    const money = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: state.currency,
        currencyDisplay: "narrowSymbol",
    });
    const amount = Math.max(0, Number(state.amount));
    let worth = amount;
    let prices = 1;
    for (const row of monthsBody.rows) {
        const input = /** @type {HTMLInputElement} */ (row.querySelector("input"));
        const rate = input.validity.valid ? Number(input.value) : 0;
        prices *= 1 + rate / 100;
        const next = amount / prices;
        row.cells[3].textContent = money.format(worth - next);
        row.cells[4].textContent = money.format(next);
        worth = next;
    }
    const count = monthsBody.rows.length;
    monthCountText.textContent = count === 1 ? "1 month" : `${count} months`;
    totalText.textContent = money.format(amount - worth);
    remainingText.textContent = money.format(worth);
    lostShareText.textContent = percent.format(1 - 1 / prices);
    inflationText.textContent = percent.format(prices - 1);
}

amountInput.value = state.amount;
currencySelect.value = state.currency;
startInput.max = toKey(now.getFullYear(), now.getMonth());
startInput.value = state.start;
renderMonths();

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

actionCountSelect.addEventListener("change", () => {
    const noun = actionCountSelect.value === "1" ? "month" : "months";
    addMonthButton.textContent = `Add ${noun}`;
    removeMonthButton.textContent = `Remove ${noun}`;
});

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

const themeButton = /** @type {HTMLButtonElement} */ (document.getElementById("theme"));
const root = document.documentElement;
themeButton.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));

themeButton.addEventListener("click", () => {
    const dark = root.dataset.theme !== "dark";
    root.dataset.theme = dark ? "dark" : "light";
    themeButton.setAttribute("aria-pressed", String(dark));
    try {
        localStorage.setItem("inf-calculator-theme", root.dataset.theme);
    } catch {
        // Storage unavailable: the theme just won't be remembered.
    }
});
