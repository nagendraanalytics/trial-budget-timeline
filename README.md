# Trial budget and timeline

Plans a clinical trial's timeline and budget, shows when the money goes out, and tests what happens if things change.

- **Timeline:** steps that follow one another or run alongside, with the critical path marked — the steps where a delay moves the end date.
- **Budget:** built up from patients, visits, sites, monitoring, labs, drug, staff and one-off costs, plus overhead and a reserve.
- **Money over time:** spending each month and the running total, with a yearly table.
- **What if:** slower enrolment, more or fewer sites or patients, a later database lock — each costed and dated.
- **Against what you have spent:** where the final cost is heading at the rate so far.

Everything runs in the browser. There is no server, no key and no network access. **The rates you see first are made up, not market prices.** Replace every one with your own. The currency setting changes the symbol only; it does not convert.

## Checks

The tests compare the timeline, the critical path, the totals and the monthly spending with a separate calculation written in Python at day level.

## Limits

Proof of concept, not validated. No holidays or gaps between steps, no inflation or exchange rates, no per-country rates, no tax, and no cash-flow timing such as invoices or milestone payments.

## Change it

    python3 build.py                 # joins src/ into index.html
    node --test "tests/*.mjs"        # runs the checks
    python3 tests/make_reference.py  # rebuilds the reference numbers

GitHub Pages serves `index.html` from the main branch.
