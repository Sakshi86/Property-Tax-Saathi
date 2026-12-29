import test from "node:test";
import assert from "node:assert/strict";
import { checkPending, nextReminder, icsFor, parseFY, monthsLate, fyStart } from "../lib/pending.js";

const D = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const now = D("2026-12-29");

test("reads financial years the way receipts write them", () => {
  assert.equal(parseFY("2025-26"), 2025);
  assert.equal(parseFY("FY 2025-2026"), 2025);
  assert.equal(parseFY("2025/26"), 2025);
  assert.equal(parseFY("2025-27"), null);
  assert.equal(fyStart(D("2026-03-31")), 2025);
  assert.equal(fyStart(D("2026-04-01")), 2026);
});

test("Delhi receipt for last year: this year is pending, with the late fee since 31 July", () => {
  const r = checkPending({ city: "delhi", lastFY: "2025-26", paid: "8,000", stillDue: 0, propertyId: "MCD123" }, now);
  assert.equal(r.ok, true);
  assert.equal(r.upToDate, false);
  assert.equal(r.paidUpTo, "2025-26");
  assert.deepEqual(r.pending.map((p) => p.fy), ["2026-27"]);
  assert.equal(r.pending[0].months, 4); // 31 Jul to 29 Dec
  assert.equal(r.pending[0].fee, 320);  // 1% a month
  assert.equal(r.total, 8320);
  assert.match(r.steps[0], /mcdonline\.nic\.in/);
  assert.match(r.steps[0], /MCD123/);
});

test("money left unpaid on the receipt counts too", () => {
  const r = checkPending({ city: "mumbai", lastFY: "2026-27", paid: 12000, stillDue: 3000 }, now);
  assert.equal(r.pending.length, 1);
  assert.equal(r.pending[0].tax, 3000);
  assert.equal(r.pending[0].months, 5); // 30 Jun to 29 Dec, 2% a month
  assert.equal(r.total, 3300);
  assert.equal(r.paidUpTo, null);
});

test("paid up this year: nothing pending, and the reminder is for next year's bill", () => {
  const r = checkPending({ city: "bengaluru", lastFY: "2026-27", paid: 5000 }, now);
  assert.equal(r.upToDate, true);
  const rem = nextReminder(r, now);
  assert.equal(rem.date.getFullYear(), 2027);
  assert.equal(rem.date.getMonth(), 3); // April, ahead of the May rebate deadline
  const ics = icsFor(rem);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270401/);
  assert.match(ics, /TRIGGER;RELATED=START:PT9H/);
});

test("turns away years that haven't started, missing amounts and very old receipts", () => {
  assert.equal(checkPending({ city: "delhi", lastFY: "2027-28", paid: 1 }, now).field, "lastFY");
  assert.equal(checkPending({ city: "delhi", lastFY: "2025-26", paid: "" }, now).field, "paid");
  assert.equal(checkPending({ city: "delhi", lastFY: "2018-19", paid: 100 }, now).field, "lastFY");
  assert.equal(checkPending({ city: "pune", lastFY: "2025-26", paid: 100 }, now).field, "city");
  assert.equal(monthsLate(D("2026-07-31"), D("2026-07-30")), 0);
});
