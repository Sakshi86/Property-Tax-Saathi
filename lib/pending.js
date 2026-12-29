// "What's pending": from what an old receipt shows (last year paid, amount, anything still due),
// work out which years are still unpaid, the late fee so far, the total to pay now and the next steps.
// Also builds a calendar reminder for the next deadline. Pure functions, shared by the page and tests.
import { CITIES, today as todayIST } from "./cities.js";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const longDate = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
export const fyLabel = (start) => `${start}-${pad((start + 1) % 100)}`;

// The financial year (April to March) that a date falls in, by its starting year.
export const fyStart = (d) => (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1);

// "2025-26", "2025-2026", "FY 2025-26" or "2025" -> 2025. Anything else -> null.
export function parseFY(s) {
  const m = String(s || "").match(/(20\d\d)\s*[-–/]\s*(\d{2,4})/) || String(s || "").match(/^\s*(?:FY\s*)?(20\d\d)\s*$/i);
  if (!m) return null;
  const y = Number(m[1]);
  if (m[2]) { const e = Number(m[2]) % 100; if (e !== (y + 1) % 100) return null; }
  return y;
}

// The date after which a year's tax counts as late, as this page's rules have it.
// The current year uses the city's announced date; earlier years use 30 June, a simple stand-in.
export function dueDate(city, start, now = todayIST()) {
  const c = CITIES[city];
  if (start === fyStart(now)) {
    const s = c.rebate ? c.rebate.until : c.due;
    if (s && Number(s.slice(0, 4)) === start) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
  }
  return new Date(start, 5, 30);
}

// Whole months from a due date to today (0 if not yet late).
export function monthsLate(due, now) {
  if (now <= due) return 0;
  let m = (now.getFullYear() - due.getFullYear()) * 12 + (now.getMonth() - due.getMonth());
  if (now.getDate() < due.getDate()) m -= 1;
  return Math.max(0, m);
}

const amount = (v) => { const n = Number(String(v ?? "").replace(/[₹,\s]/g, "")); return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN; };

/**
 * Work out what's pending from one receipt.
 * :param input: {city, lastFY: "2025-26", paid: amount for that year, stillDue: amount the receipt shows unpaid, propertyId}
 * :return: {ok, paidUpTo, pending:[{fy, tax, months, fee, kind}], total, upToDate, steps, note} or {ok:false, reason, field}
 */
export function checkPending(input, now = todayIST()) {
  const c = CITIES[input && input.city];
  if (!c) return { ok: false, field: "city", reason: "Pick Delhi, Bengaluru or Mumbai first." };
  const last = parseFY(input.lastFY);
  const cur = fyStart(now);
  if (last == null) return { ok: false, field: "lastFY", reason: "Pick the financial year the receipt is for." };
  if (last > cur) return { ok: false, field: "lastFY", reason: `That year hasn't started yet. The current year is ${fyLabel(cur)}.` };
  const paid = amount(input.paid);
  if (!(paid > 0)) return { ok: false, field: "paid", reason: "Type the amount paid, as the receipt shows it." };
  const stillDue = input.stillDue === "" || input.stillDue == null ? 0 : amount(input.stillDue);
  if (Number.isNaN(stillDue)) return { ok: false, field: "stillDue", reason: "Still due must be an amount in rupees, or 0." };
  if (cur - last > 6) return { ok: false, field: "lastFY", reason: "That receipt is over six years old. Please check the portal or visit the ward office for the full arrears." };

  const rate = c.penalty.rate;
  const fee = (tax, months) => Math.round(tax * rate * months / 100);
  const pending = [];
  if (stillDue > 0) {
    const months = monthsLate(dueDate(input.city, last, now), now);
    pending.push({ fy: fyLabel(last), kind: "left unpaid on the receipt", tax: stillDue, months, fee: fee(stillDue, months) });
  }
  for (let y = last + 1; y <= cur; y++) {
    const months = monthsLate(dueDate(input.city, y, now), now);
    pending.push({ fy: fyLabel(y), kind: "no receipt yet (estimate from your last bill)", tax: paid, months, fee: fee(paid, months) });
  }
  const total = pending.reduce((s, p) => s + p.tax + p.fee, 0);
  const id = String(input.propertyId || "").replace(/[^\w\-\/ ]/g, "").trim().slice(0, 40);
  const idText = id ? `your ${c.idName.split(" (")[0]} ${id}` : `your ${c.idName.split(" (")[0]} (printed on the receipt)`;
  const steps = pending.length
    ? [
        `Open ${c.portalName} and search with ${idText}.`,
        `Check the amount the portal shows for ${pending.map((p) => p.fy).join(" and ")}. It is final; the figures here are estimates.`,
        `Pay by UPI, card or net banking and download the new receipt.`,
        `Save the new receipt in your Jan Saathi documents, so it's ready next time.`,
      ]
    : [`Keep this receipt safe. ${c.name}'s ${fyLabel(cur + 1)} bill starts on 1 April ${cur + 1}.`];
  return {
    ok: true,
    city: input.city,
    propertyId: id,
    lastFY: fyLabel(last),
    paidUpTo: stillDue > 0 ? null : fyLabel(last),
    pending,
    total,
    upToDate: pending.length === 0,
    rule: c.penalty.text,
    steps,
    checkedOn: iso(now),
    note: "Late fees here are simple estimates at the city's monthly rate. The portal's amount is final.",
  };
}

// The next deadline worth a reminder: today's pending payment, or next year's due date if paid up.
export function nextReminder(result, now = todayIST()) {
  const c = CITIES[result.city];
  const cur = fyStart(now);
  if (!result.upToDate) {
    const d = new Date(now); d.setDate(d.getDate() + 7);
    return { date: d, title: `Pay ${c.name} property tax (${result.pending.map((p) => p.fy).join(", ")})`, why: "Late fees grow every month. Pay on the portal and save the receipt." };
  }
  const next = cur + 1;
  const d = c.rebate ? new Date(next, Number(c.rebate.until.slice(5, 7)) - 2, 1) : new Date(next, 5, 1);
  const by = c.rebate ? `Pay the full year early for the rebate (it was ${c.rebate.pct}% in ${fyLabel(cur)}).` : `Bills are due by 30 June.`;
  return { date: d, title: `${c.name} property tax ${fyLabel(next)}`, why: `The ${fyLabel(next)} bill is out from 1 April ${next}. ${by}` };
}

// A calendar file (.ics) for one all-day reminder, with an alert at 9 AM that day.
export function icsFor(rem, url = "https://property-tax-saathi.vercel.app/") {
  const d = rem.date, ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const end = new Date(d); end.setDate(end.getDate() + 1);
  const ymd2 = `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}`;
  const esc = (s) => String(s).replace(/[\\;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Property Tax Saathi//EN", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", `UID:pts-${ymd}-${Math.abs(hash(rem.title))}@property-tax-saathi`, `DTSTAMP:${ymd}T000000Z`,
    `DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${ymd2}`,
    `SUMMARY:${esc(rem.title)}`, `DESCRIPTION:${esc(rem.why + "\nOpen Property Tax Saathi: " + url)}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(rem.title)}`, "TRIGGER;RELATED=START:PT9H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
function hash(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; }

export { longDate };
