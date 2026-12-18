# Inflation loss calculator

See how much buying power your money loses to inflation, month by month.

- Enter an amount, a starting month and each month's inflation rate
- The first month's rate is copied to the months below; change any of them after
- Or fill in Turkey's official rates, from 2005 on
- Enter a yearly deposit interest rate to see how much of the loss it makes up for
- Enter what you spend each month to see why interest isn't extra money: spend it and the loss is back
- Add future months to see what's ahead
- A chart of how each month goes, from what you start with to what you end with
- ₺, $, €, £
- English and Turkish, light and dark

## Setup

None. Download the files and open `index.html` in a browser.

## Updating the official rates

New figures come out early each month. To fetch them (needs [Node.js](https://nodejs.org)):

```
node scrape-inflation.mjs
```

The data is TÜİK's consumer inflation, taken from the
[central bank's table](https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Enflasyon+Verileri/Tuketici+Fiyatlari).

## How it's calculated

Losses compound: with 3% inflation, 100,000 is worth 100,000 / 1.03 = 97,087.38 after one month, and the next month
starts from there.

Interest is entered yearly and paid monthly: 35% gives 35 / 365 × 30 = 2.88% a month. It's added before that month's
inflation is taken off. Enter the rate after tax to see what you'd really keep.

Spending is taken off at the end of each month. You enter it in that month's money.

All calculated amounts are in the starting month's prices, so 1,000 spent later takes off less than 1,000.

## Screenshot

![Inflation loss calculator](screenshot.png)
