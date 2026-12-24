// Checks the shared tax maths and the agent's read actions that wrap it.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { estimateDelhi, estimateBengaluru, checkMumbai, lateFee, cityFacts, delhiAgeBand } from "../lib/tax.js";
import { registerActions as registerPage } from "../site-actions.js";
import { registerActions as registerBridge } from "../bridge/bridge-actions.js";

const SCOPE = { base: "http://localhost:8080", network: "property_tax_saathi" };

/**
 * Register the page's actions and run one by name.
 *
 * :param name: The action name.
 * :param args: Its arguments.
 * :return: The receipt.
 */
async function run(name, args) {
  const registry = new ActionRegistry();
  registerPage({ register: registry.register.bind(registry, SCOPE) });
  const entry = registry.catalog(SCOPE).find(e => e.name === name);
  assert.ok(entry, `${name} is not registered.`);
  const plan = registry.prepare({ kind: "action", action: entry.ref, arguments: args });
  const receipts = await registry.execute(plan, async () => true, "test");
  return receipts[0];
}

test("Delhi estimate follows the Unit Area System, with the 30% concession capped at 200 sq m", () => {
  const r = estimateDelhi({ category: "C", area: 90, unit: "sqm", ageBand: "2000", construction: "pucca", occupancy: "self", concession: "senior_woman_exserviceman_disability", paidEarly: false });
  assert.equal(r.ok, true);
  // 400 x 90 x 1 x 1.2 x 1 = 43,200 annual value; 11% = 4,752; 30% off = 3,326.4
  assert.equal(r.annualValue, 43200);
  assert.ok(Math.abs(r.tax - 4752) < 1e-9);
  assert.ok(Math.abs(r.net - 3326.4) < 1e-9);
  const big = estimateDelhi({ category: "C", area: 400, unit: "sqm", ageBand: "2000", construction: "pucca", occupancy: "self", concession: "senior_woman_exserviceman_disability" });
  assert.ok(Math.abs(big.concessionAmount - big.tax * 0.3 * 0.5) < 1e-9, "Only the first 200 sq m get the concession.");
  const rented = estimateDelhi({ category: "C", area: 90, unit: "sqm", ageBand: "2000", construction: "pucca", occupancy: "rented", concession: "senior_woman_exserviceman_disability" });
  assert.equal(rented.concessionAmount, 0);
  assert.match(rented.verdict, /only to self-occupied/);
});

test("Delhi age bands and refusals", () => {
  assert.equal(delhiAgeBand(2004), "2000");
  assert.equal(delhiAgeBand(1999), "1990");
  assert.equal(delhiAgeBand(1955), "1959");
  const bad = estimateDelhi({ category: "Z", area: 90, unit: "sqm", ageBand: "2000", construction: "pucca", occupancy: "self" });
  assert.deepEqual([bad.ok, bad.field], [false, "category"]);
});

test("Bengaluru estimate adds 24% cess and doubles the rate for rented homes", () => {
  const r = estimateBengaluru({ zone: "A", area: 1000, construction: "rcc_other_floor", occupancy: "self", depreciationPct: 0 });
  // 1000 x 2 x 10 = 20,000; 20% = 4,000; cess 960
  assert.equal(r.net, 4960);
  const rented = estimateBengaluru({ zone: "A", area: 1000, construction: "rcc_other_floor", occupancy: "rented" });
  assert.equal(rented.net, 9920);
  assert.equal(estimateBengaluru({ zone: "A", area: 1000, construction: "rcc_other_floor", occupancy: "self", depreciationPct: 90 }).depreciationPct, 40);
});

test("Mumbai exemption bands", () => {
  assert.equal(checkMumbai({ carpetArea: 480 }).exemptUpTo500, true);
  assert.match(checkMumbai({ carpetArea: 650 }).verdict, /60% concession/);
  assert.match(checkMumbai({ carpetArea: 480, use: "commercial" }).verdict, /full tax/);
});

test("late fee is simple monthly interest at the city's rate", () => {
  assert.equal(Math.round(lateFee("bengaluru", 12000, 5).total), 13200);
  assert.equal(lateFee("delhi", 8000, 6).penalty, 480);
  assert.equal(lateFee("pune", 100, 1).ok, false);
});

test("city facts give today's date and whether the rebate window is open", () => {
  const f = cityFacts("delhi");
  assert.equal(f.ok, true);
  assert.match(f.today, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(f.rebate.open, f.today <= f.rebate.until);
  assert.ok(f.documents.some(d => d.items.some(i => i.includes("Death certificate"))));
  assert.match(f.portal, /^https:\/\/mcdonline\.nic\.in/);
  assert.equal(cityFacts("mumbai").rebate, null);
});

test("the estimate actions return rupee labels and refuse bad input through the schema", async () => {
  const ok = await run("estimate_delhi_tax", { category: "C", area: 90, areaUnit: "sqm", yearBuilt: 2004, construction: "pucca", occupancy: "self", concession: "senior_woman_exserviceman_disability" });
  assert.equal(ok.status, "succeeded");
  assert.equal(ok.result.net, 3326);
  assert.equal(ok.result.netLabel, "₹3,326");
  const late = await run("late_fee", { city: "bengaluru", taxDue: 12000, monthsLate: 5 });
  assert.equal(late.result.totalLabel, "₹13,200");
  await assert.rejects(run("estimate_delhi_tax", { category: "C", area: 90 }), /required|missing/i);
});

test("the bridge shares the same reads, only with the listed callers, and no writes", () => {
  const page = [];
  const shared = [];
  registerPage({ register: d => page.push(d) });
  registerBridge({ register: d => shared.push(d) });
  assert.deepEqual(shared.map(d => d.name), page.map(d => d.name));
  for (const d of shared) {
    assert.equal(d.effect, "read");
    assert.equal(d.availability, "bridge");
    assert.deepEqual(d.callerOrigins, ["https://yojana-saathi-rho.vercel.app"]);
  }
});
