# CIN & LLPIN Check

Paste Indian Corporate Identity Numbers and LLP Identification Numbers, one per line, and get a per-line result with the failing rule or the decoded parts. Static site: plain HTML, CSS and JavaScript. No framework, build step, backend, sign-in or network calls (a Content Security Policy sets `connect-src 'none'`).

## Run

Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8000      # then http://localhost:8000

Tests (Node 18+, no dependencies):

    node --test

## Deploy (free)

- **GitHub Pages:** push this folder to a repository's `main` branch. In Settings → Pages, set Source to **GitHub Actions**. The included workflow runs the tests, then deploys. Include the hidden `.github` folder.
- **Netlify:** drag the folder onto app.netlify.com/drop, or import the repository. `netlify.toml` is included.
- **Vercel:** import the repository, framework preset **Other**. `vercel.json` is included.

## Files

| File | Purpose |
|---|---|
| `index.html`, `css/styles.css` | Page and design |
| `js/tables.js` | State, category and industry tables |
| `js/validator.js` | All validation rules; pure and unit-tested |
| `js/app.js` | Interface only |
| `tests/validator.test.js` | Valid, invalid, edge and long-input cases |
| `CHECKLIST.md` | How to verify each requirement |

Plain scripts are used instead of ES modules so the page also works when opened directly from disk.

## Format notes

**CIN, 21 characters**

| Positions | Part | Rule applied |
|---|---|---|
| 1 | Listing | `L` or `U` |
| 2–6 | Industry (NIC) | 5 digits; division looked up |
| 7–8 | State / Registrar | In the table |
| 9–12 | Year | 4 digits, 1850 to the current year |
| 13–15 | Category | In the table |
| 16–21 | Registration | 6 digits |

**LLPIN:** exactly `AAA-1234`. It encodes no state, year or type, so none is shown. The letter series and serial are displayed as written and given no meaning.

## Code tables, and how far to trust them

No single official, consolidated MCA table of CIN codes was found. The tables are compiled from secondary sources (company-data sites and guides) and general knowledge of the NIC. Before production use, check them against MCA notifications and master data.

- **State codes.** `OD`, `TS`, `UT` are accepted with the older `OR`, `TG`, `UR`. `PN` (Pune) and `TZ` (Coimbatore) are registrar codes. `DC`, `UW`, `MR`, `ME`, `WR` belong to the registrar offices operating from 16 February 2026 (reported as S.O. 4850(E) of 23 October 2025; the notification itself was not read).
- **Ladakh.** `LH` is accepted and `LA` rejected with a hint. This rests on limited evidence.
- **Chhattisgarh.** `CT` is accepted. One source lists `CG`; it is rejected with a hint.
- **Category codes.** PLC, PTC, OPC, GOI, SGC, FTC, FLC, NPL, GAP, GAT, ULL, ULT.
- **Industry codes.** Only the 2-digit division is checked, against NIC 2004 and NIC 2008. The full 5-digit tables are not bundled. A CIN does not say which edition it used, and the same digits can mean different things (17 is textiles in 2004, paper in 2008).

## Ambiguities and assumptions

| Point | Decision |
|---|---|
| FLC is described as "financial lease company" and as "public foreign subsidiary" | Accepted as public, with a note |
| GAP / GAT meaning varies between sources | Accepted, with a note |
| "Foreign company" | FTC is an Indian subsidiary of a foreign company. Foreign companies hold an FCRN; `F12345` is recognised and reported as unsupported |
| Government and Section 8 codes | Do not say public or private, so neither is claimed |
| Industry division in neither NIC edition | Valid with a note, because older classifications may apply |
| Registration number `000000` | Valid with a note; no published rule forbids it |
| Listed private / OPC, OPC dated before 2014, new registrar code with old year | Valid with a note; conversions and re-issues can produce these |
| Lower case, outer spaces, tabs, quotes, trailing commas, long dashes | Cleaned silently |
| Spaces inside a number | Invalid, with a one-click fix |
| "Valid" | Format only. Existence and status are not checked |

The "Load example" numbers are illustrative test strings. Apart from the example in the brief, do not assume they belong to real entities.

## Design

**Palette.** Deep navy with cool white text, a cyan accent and a violet partner for gradients. Green and red appear only for valid and invalid, always with a symbol and a word.

**Type.** System sans for headings and text, system monospace with slashed zero for identifiers. No web fonts, so nothing is fetched.

**Motion.** A dot grid that lights up near the cursor, scroll reveals and light hover lifts, in `js/effects.js`. Reduced-motion settings turn the movement off.

**Performance.** Validation is linear. Only 50 result cards are in the page at once.
