// Collects Turkey's monthly consumer inflation (TÜFE) into inflation-tr.js.
// Run after new figures come out, early each month: node scrape-inflation.mjs

import { writeFile } from "node:fs/promises";

const SOURCE = "https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Enflasyon+Verileri/Tuketici+Fiyatlari";
const OUTPUT = new URL("inflation-tr.js", import.meta.url);

/**
 * Reads the table rows: month ("11-2026"), yearly %, monthly %.
 * @param {string} html
 * @returns {[string, number][]} oldest first, e.g. ["2026-11", 1.11]
 */
function parse(html) {
    const rates = [];
    for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)]
            .map(([, cell]) => cell.replace(/<[^>]+>|&nbsp;|\s/g, "").replace(",", "."));
        const month = cells[0]?.match(/^(\d{2})-(\d{4})$/);
        if (month) {
            rates.push([`${month[2]}-${month[1]}`, cells[2] ? Number(cells[2]) : NaN]);
        }
    }
    return rates.sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Throws if the page changed and the numbers can't be trusted.
 * @param {[string, number][]} rates
 */
function check(rates) {
    if (rates.length < 200) {
        throw new Error(`Only ${rates.length} months found; has the page changed?`);
    }
    rates.forEach(([key, rate], i) => {
        if (!(Math.abs(rate) < 50)) {
            throw new Error(`Bad rate for ${key}: ${rate}`);
        }
        const [year, month] = rates[0][0].split("-").map(Number);
        const expected = new Date(Date.UTC(year, month - 1 + i)).toISOString().slice(0, 7);
        if (key !== expected) {
            throw new Error(`Expected ${expected}, found ${key}`);
        }
    });
}

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) {
    throw new Error(`The page answered ${response.status}`);
}
const rates = parse(await response.text());
check(rates);

const lines = rates.map(([key, rate]) => `    "${key}": ${rate},\n`).join("");
await writeFile(OUTPUT, `// Made by scrape-inflation.mjs; don't edit by hand.
// Turkey's monthly consumer inflation (TÜFE), %. Source: TCMB / TÜİK.
const TURKEY_INFLATION = {
${lines}};
`);
console.log(`${rates.length} months, ${rates[0][0]} to ${rates.at(-1)[0]}`);
