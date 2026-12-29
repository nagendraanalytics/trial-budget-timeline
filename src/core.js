// Trial budget and timeline. Money is in whole currency units; time in months from a start of 0.
export const DAYS = 30.4375;
export const toM = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso ?? ""); if (!m) return NaN; const d = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(d).getUTCMonth() === m[2] - 1 && +m[1] > 1999 && +m[1] < 2100 ? d / 864e5 / DAYS : NaN; };
export const toDate = (m) => new Date(Math.round(m * DAYS) * 864e5);

// Steps run one after another unless they are told to start with an earlier one.
// after: index of the step this one follows; mode "end" starts when it ends, "start" starts with it.
export const STEPS = [
  { id: "protocol", name: "Protocol and approvals", months: 5, after: null, mode: "end", cost: "setup" },
  { id: "startup", name: "Opening the sites", months: 6, after: 0, mode: "end", cost: "site" },
  { id: "enrol", name: "Enrolment", months: 14, after: 1, mode: "start", cost: "patient", grow: true },
  { id: "treat", name: "Treatment and follow-up", months: 6, after: 2, mode: "end", cost: null },
  { id: "clean", name: "Cleaning and database lock", months: 2.5, after: 3, mode: "end", cost: "data" },
  { id: "report", name: "Analysis and report", months: 3, after: 4, mode: "end", cost: "report" },
];
export const UNITS = [
  { id: "patient", name: "Per patient", by: "patients", per: "a patient", v: 14000, note: "Site fees, procedures and payments for one patient through the whole study" },
  { id: "visit", name: "Per visit", by: "visits", per: "a visit", v: 420, note: "Visit costs on top of the per-patient fee" },
  { id: "site", name: "Per site", by: "sites", per: "a site", v: 22000, note: "Starting up and closing one site, including its ethics fees" },
  { id: "monitor", name: "Monitoring visits", by: "monvisits", per: "a visit", v: 2600, note: "Travel and time for one monitoring visit" },
  { id: "lab", name: "Central lab", by: "samples", per: "a sample", v: 240, note: "Analysis of one sample" },
  { id: "drug", name: "Drug and supplies", by: "patients", per: "a patient", v: 3100, note: "Study drug, packaging and shipping for one patient" },
];
export const ROLES = [{ id: "pm", name: "Project manager", fte: 1, rate: 13000 }, { id: "cra", name: "Monitors (CRAs)", fte: 2.5, rate: 10500 }, { id: "dm", name: "Data management", fte: 1.2, rate: 9000 }, { id: "stat", name: "Statistics and programming", fte: 0.8, rate: 12000 }, { id: "med", name: "Medical and safety", fte: 0.5, rate: 16000 }];
export const ONEOFF = [{ id: "edc", name: "EDC build and licence", v: 95000 }, { id: "ins", name: "Insurance and registration", v: 40000 }, { id: "meet", name: "Investigator meeting", v: 60000 }];

export function schedule(steps) {   // earliest start and end of every step
  const out = steps.map((s) => ({ ...s, start: 0, end: 0 })); let guard = 0;
  for (let pass = 0; pass < out.length + 1; pass++) { let moved = false; out.forEach((s, i) => { const p = s.after !== null && s.after < i ? out[s.after] : null, st = !p ? 0 : s.mode === "start" ? p.start : p.end, en = st + Math.max(0, s.months); if (st !== s.start || en !== s.end) { s.start = st; s.end = en; moved = true; } }); if (!moved) break; guard = pass; }
  const end = Math.max(...out.map((s) => s.end)); return { steps: out, end, passes: guard };
}
// A step is on the critical path when making it one month longer makes the study one month longer.
export function critical(steps) { const base = schedule(steps).end; return steps.map((_, i) => { const t = steps.map((s, j) => j === i ? { ...s, months: s.months + 1 } : s); return schedule(t).end > base + 1e-9; }); }

export const counts = (d) => ({ patients: d.patients, visits: d.patients * d.visits, sites: d.sites, samples: d.patients * d.visits * d.samples, monvisits: d.sites * Math.max(0, Math.ceil(schedule(d.steps).end / Math.max(0.25, d.monthsBetween))) });
export function budget(d) {
  const sc = schedule(d.steps), n = counts(d), lines = [];
  for (const u of UNITS) { const q = n[u.by], rate = d.unit[u.id] ?? 0; if (q && rate) lines.push({ group: "Sites and patients", name: u.name, q, rate, per: u.per, total: q * rate, step: u.id === "site" ? "startup" : u.id === "lab" || u.id === "visit" ? "visits" : u.id === "monitor" ? "monitor" : u.id === "drug" ? "patient" : u.id }); }
  for (const r of ROLES) { const fte = d.staff[r.id] ?? 0, rate = d.rate[r.id] ?? 0, mo = sc.end; if (fte && rate) lines.push({ group: "Staff", name: r.name, q: fte * mo, rate, per: "a person-month", total: fte * mo * rate, step: "spread" }); }
  for (const o of ONEOFF) { const v = d.once[o.id] ?? 0; if (v) lines.push({ group: "One-off", name: o.name, q: 1, rate: v, per: "", total: v, step: "setup" }); }
  const direct = lines.reduce((a, l) => a + l.total, 0), over = direct * d.overhead, reserve = (direct + over) * d.reserve;
  return { sc, n, lines, direct, over, reserve, total: direct + over + reserve };
}
const step = (sc, id) => sc.steps.find((s) => s.id === id);
// Spread one line's money over the months it is spent in.
export function curve(b, d, months) {
  const { sc } = b, out = new Float64Array(months);
  const F = (u, shape) => shape === "grow" ? 2 * u * u - 4 / 3 * u ** 3 + 0.25 * u : u;   // area under the shape, exactly
  const add = (from, to, amt, shape) => {
    const a = Math.max(0, from), z = Math.max(a + 1e-6, to), ws = new Float64Array(months); let w = 0;
    for (let m = 0; m < months; m++) { const lo = Math.max(a, m), hi = Math.min(z, m + 1); if (hi <= lo) continue; const v = F((hi - a) / (z - a), shape) - F((lo - a) / (z - a), shape); ws[m] = v; w += v; }
    if (w > 0) for (let m = 0; m < months; m++) out[m] += amt * ws[m] / w;
  };
  const at = { setup: step(sc, "protocol"), startup: step(sc, "startup"), patient: step(sc, "enrol"), visits: { start: step(sc, "enrol").start, end: step(sc, "treat").end }, monitor: { start: step(sc, "startup").start, end: step(sc, "clean").start }, data: step(sc, "clean"), report: step(sc, "report"), spread: { start: 0, end: sc.end } };
  for (const l of b.lines) { const w = at[l.step] ?? at.spread, grow = l.step === "patient" && d.steps.find((s) => s.id === "enrol")?.grow; add(w.start, w.end, l.total, grow ? "grow" : "flat"); }
  const extra = b.direct > 0 ? (b.over + b.reserve) / b.direct : 0; for (let m = 0; m < months; m++) out[m] *= 1 + extra;
  return out;
}
export const cumulative = (c) => { let s = 0; return Array.from(c, (v) => (s += v)); };

// Where the money is likely to land, from what has been spent so far.
export function forecast(b, d, spent, monthsIn) {
  const c = curve(b, d, Math.ceil(b.sc.end) + 1), cum = cumulative(c), plan = monthsIn <= 0 ? 0 : monthsIn >= cum.length ? b.total : cum[Math.floor(monthsIn) - 1] ?? 0, off = plan > 0 ? spent / plan : null;
  return { plan, spent, off, variance: spent - plan, final: off === null ? b.total : b.total * off, planPct: b.total ? plan / b.total : 0 };
}
export function whatIf(d, change) {
  const e = { ...d, steps: d.steps.map((s) => ({ ...s })) }, en = e.steps.find((s) => s.id === "enrol"), cl = e.steps.find((s) => s.id === "clean");
  if (change.slower) en.months *= 1 + change.slower; if (change.lock) cl.months += change.lock;
  if (change.sites) e.sites += change.sites; if (change.patients) e.patients += change.patients;
  if (change.sites && en.months) en.months *= d.sites / (d.sites + change.sites);   // more sites enrol faster
  if (change.patients) en.months *= (d.patients + change.patients) / d.patients;
  return budget(e);
}
export function problems(d) {
  const e = [], bad = (k, t) => e.push([k, t]), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  if (Number.isNaN(d.start)) bad("start", "Choose a start date."); if (!int(d.patients, 1, 100000)) bad("patients", "Patients should be a whole number from 1 to 100,000.");
  if (!int(d.sites, 1, 2000)) bad("sites", "Sites should be a whole number from 1 to 2,000."); if (!(d.visits > 0 && d.visits <= 200)) bad("visits", "Visits a patient should be from 1 to 200.");
  if (!(d.samples >= 0 && d.samples <= 50)) bad("samples", "Samples a visit should be from 0 to 50."); if (!(d.monthsBetween >= 0.25 && d.monthsBetween <= 24)) bad("monthsBetween", "Months between monitoring visits should be from 0.25 to 24.");
  if (!(d.overhead >= 0 && d.overhead <= 1)) bad("overhead", "Overhead should be from 0 to 100%."); if (!(d.reserve >= 0 && d.reserve <= 1)) bad("reserve", "The reserve should be from 0 to 100%.");
  d.steps.forEach((s, i) => { if (!s.name.trim()) bad(`sname${i}`, `Name step ${i + 1}.`); if (!(s.months >= 0 && s.months <= 180)) bad(`smonths${i}`, `Months for ${s.name.trim() || `step ${i + 1}`} should be from 0 to 180.`); });
  for (const u of UNITS) if (!(d.unit[u.id] >= 0 && d.unit[u.id] <= 1e9)) bad(`u-${u.id}`, `${u.name} should be an amount from 0 up.`);
  for (const r of ROLES) { if (!(d.staff[r.id] >= 0 && d.staff[r.id] <= 100)) bad(`f-${r.id}`, `People for ${r.name} should be from 0 to 100.`); if (!(d.rate[r.id] >= 0 && d.rate[r.id] <= 1e9)) bad(`r-${r.id}`, `The monthly cost for ${r.name} should be an amount from 0 up.`); }
  for (const o of ONEOFF) if (!(d.once[o.id] >= 0 && d.once[o.id] <= 1e9)) bad(`o-${o.id}`, `${o.name} should be an amount from 0 up.`);
  if (!(d.spent >= 0 && d.spent <= 1e12)) bad("spent", "Spent so far should be an amount from 0 up."); if (!(d.monthsIn >= 0 && d.monthsIn <= 240)) bad("monthsIn", "Months into the study should be from 0 to 240.");
  return e;
}
