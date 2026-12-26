# Company story

A web page that turns one made-up company's filings into a story a business owner can follow in a minute. It shows what happened year by year, how revenue and profit changed, and which figures should be checked before anyone relies on them.

The company, Tarangini Packaging Private Limited, and every figure are fictional.

Built with plain HTML, CSS and JavaScript. There is nothing to install and no build step.

## Open it

- **On your computer:** double-click `index.html`.
- **Through a local server (optional):** run `python -m http.server 8000` in this folder, then visit `http://localhost:8000`.

## Put it online with GitHub Pages

1. Create a public repository and upload everything in this folder, so that `index.html` sits at the top level.
2. In the repository, go to **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
4. GitHub shows the public address on the same page once it is ready.

It also works on Netlify or Vercel as a static site with no build command.

## What is on the page

| Section | What it does |
|---|---|
| Overview | Headline, short summary, revenue by year and key figures |
| Year by year | A timeline of every event. Select one to see its details and source filing |
| Revenue and profit | Five charts, exact values on hover or tap, and the same figures as a table |
| What the numbers say | Calculated findings, each with its working and source filings |
| Data Quality & Filing Insights | Every problem found, what was done about it and what to check |
| Every filing | Search, filters, original records and a CSV download |

The footer lets you open your own file, or try test files that are empty, wrong, messy or very long. You can also link to a test file directly: `?sample=empty`, `?sample=wrong`, `?sample=messy` or `?sample=long`. Files you open stay on your device.

## How the data is cleaned

1. **Read** (`js/1-ingest.js`). Checks that the file is valid and has filings, then locks the source so nothing can change it.
2. **Normalise** (`js/2-normalise.js`). Dates become one format, and impossible dates are rejected. Amounts become ₹ lakh: rupees ÷ 1,00,000, crores × 100, lakhs unchanged. A missing value or unknown unit stays empty and is never turned into zero.
3. **Calculate** (`js/3-finance.js`). Picks one set of accounts per year, then works out margin and growth.
4. **Check** (`js/4-checks.js`). Looks for problems and marks each as *handled* or *needs checking*.
5. **Explain** (`js/5-story.js`). Builds the sentences from the calculated values.

## What was found in this file

| Issue | Filings | Treatment |
|---|---|---|
| 2023-24 revenue drops 98.6%, then rebounds | S1239 | **Needs checking.** Shown as filed. Read in crores it would be ₹891 lakh, in line with the years around it. A switch shows that view, clearly marked as unconfirmed |
| Loan repaid (June 2019) before it was registered (January 2020) | S1190, S1102 | **Needs checking.** Both dates shown as filed. S1190's number falls among filings from 2022-23, which is a clue but not proof |
| No accounts for 2020-21 | None | **Needs checking.** Shown as a gap, not zero |
| Annual returns for only 3 of 9 years | S1015, S1043, S1205 | **Needs checking.** Shareholder numbers are not filled in |
| 2019-20 accounts filed later than usual | S1129 | **Needs checking.** No effect on figures |
| Rupees, lakhs and crores mixed | S1014, S1204 | Handled. Converted to ₹ lakh |
| 2021-22 accounts revised | S1166, S1171 | Handled. Revised figures used, original kept |
| Same filing listed twice, with two date formats | S1081 | Handled. Counted once |
| Filing number and date out of order | S1129 | Handled. Timeline uses dates |

### Rules worth knowing

- **Unusual revenue:** a fall to a fifth or less, a rise to ten times or more, or a jump of five times that reverses the next year.
- **Unit suggestion:** offered only if reading the same number in another unit lands between half and double the typical level of the years on either side. It is never applied to the figures by default.
- **Late accounts:** more than 45 days later in the cycle than the company's own usual timing. This is not a legal deadline test.
- **Performance label:** compares the latest year with the last earlier year that has no open question.
- **Growth:** shown only when both years have accounts.

## Results after cleaning (₹ lakh)

| Year | Revenue | Profit | Margin | Growth |
|---|---:|---:|---:|---:|
| 2016-17 | 18.4 | -3.1 | -16.8% | |
| 2017-18 | 96.4 | 4.1 | 4.3% | +423.9% |
| 2018-19 | 214.7 | 18.2 | 8.5% | +122.7% |
| 2019-20 | 198.3 | -22.6 | -11.4% | -7.6% |
| 2020-21 | No accounts | | | |
| 2021-22 (revised) | 412.9 | 29.8 | 7.2% | |
| 2022-23 | 638 | 54 | 8.5% | +54.5% |
| 2023-24 (needs checking) | 8.91 | 0.77 | 8.6% | -98.6% |
| 2024-25 | 1,124.6 | 102.3 | 9.1% | +12,521.8% |

## Tests

Open `tests/index.html`. It compares the calculations with values worked out by hand and tries empty, broken and messy input.

## Changing things

- **Colours and fonts:** the first block of `css/styles.css`. Each palette colour has one job there: blue for revenue, teal for profit, coral for losses, amber for anything that needs checking, purple for people, green for money raised and slate for loans.
- **Wording:** `index.html` for fixed text, `js/5-story.js` and `js/4-checks.js` for generated text.
- **Data:** replace `data/filings.json`, then paste the same content into `data/filings-offline.js`. The second file is only used when the page is opened by double-clicking, because browsers don't let a local page read a `.json` file.

The page loads the Bricolage Grotesque and Geist typefaces from Google Fonts. Without a connection it falls back to the system font.
