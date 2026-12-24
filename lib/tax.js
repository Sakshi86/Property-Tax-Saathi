// Tax estimators and penalty maths for FY 2026-27. The page's forms and the agent's
// actions both call these functions, so they always give the same figures.
// Each estimator checks its whole input first and returns {ok: false, reason, field}
// without working anything out when the input is not usable.
import { CITIES, today, parseD, fmtD, status } from "./cities.js";

/* ---------- Delhi: MCD Unit Area System ---------- */
export const DL_UAV = { A: 630, B: 500, C: 400, D: 320, E: 270, F: 230, G: 200, H: 100 };
export const DL_RATE = { A: 12, B: 12, C: 11, D: 11, E: 11, F: 7, G: 7, H: 7 };
// [band key, age factor, label]
export const DL_AGE = [["2000", 1, "2000 or later"], ["1990", 0.9, "1990–1999"], ["1980", 0.8, "1980–1989"], ["1970", 0.7, "1970–1979"], ["1960", 0.6, "1960–1969"], ["1959", 0.5, "Before 1960"]];
export const DL_STRUCTURE = { pucca: [1.2, "Pucca (RCC)"], semi_pucca: [1, "Semi-pucca"], kutcha: [0.9, "Kutcha"] };
export const DL_CONCESSION = {
  none: [0, "None"],
  senior_woman_exserviceman_disability: [30, "Senior citizen / woman / ex-serviceman / disability (30%)"],
  dda_cghs_flat: [10, "DDA or CGHS flat up to 100 sq m (10%)"],
};
export const OCCUPANCY = { self: [1, "Self-occupied"], rented: [2, "Rented out"] };
export const SQFT_TO_SQM = 0.092903;

/* ---------- Bengaluru: BBMP / GBA UAV formula ---------- */
// Self-occupied rupees per sq ft per month; rented out is double.
export const BL_UAV = {
  rcc_premium_floor: { A: 2.5, B: 2, C: 1.8, D: 1.6, E: 1.2, F: 1 },
  rcc_other_floor: { A: 2, B: 1.75, C: 1.5, D: 1.25, E: 0.8, F: 0.7 },
  tiled_or_sheet_roof: { A: 1.5, B: 1.25, C: 1, D: 0.8, E: 0.5, F: 0.4 },
};
export const BL_CLASS_LABEL = {
  rcc_premium_floor: "RCC roof, marble / granite / ceramic floor",
  rcc_other_floor: "RCC roof, cement / red-oxide / other floor",
  tiled_or_sheet_roof: "Tiled or sheet roof",
};
export const BL_ZONES = ["A", "B", "C", "D", "E", "F"];

/* ---------- How each estimate works, shown above the form ---------- */
export const INTROS = {
  delhi: "MCD's Unit Area System: annual value = unit area value × covered area × age × use × structure × occupancy factors, then the colony's tax rate. Residential use only here.",
  bengaluru: "BBMP/GBA formula: built-up area × UAV × 10 months, minus depreciation, × 20% tax, plus 24% cess. UAV rates are from the BBMP handbook. Use the depreciation shown in your SAS form.",
  mumbai: "Mumbai's Capital Value System depends on ready-reckoner value, building type, age and floor, which this page can't know. Check here whether you are exempt, then see the exact bill on the BMC portal.",
};

export const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");

/**
 * Find the Delhi age band for the year a building was built.
 *
 * :param year: The year of construction.
 * :return: The band key used by DL_AGE.
 */
export function delhiAgeBand(year) {
  if (year >= 2000) return "2000";
  if (year >= 1990) return "1990";
  if (year >= 1980) return "1980";
  if (year >= 1970) return "1970";
  if (year >= 1960) return "1960";
  return "1959";
}

const refuse = (field, reason) => ({ ok: false, field, reason });
const number = v => typeof v === "number" && Number.isFinite(v);

/**
 * Estimate Delhi house tax for one residential property.
 *
 * :param input: category (A to H), area, unit ("sqm" or "sqft"), ageBand (a DL_AGE key),
 *   construction (a DL_STRUCTURE key), occupancy ("self" or "rented"), concession (a
 *   DL_CONCESSION key) and paidEarly (true when the full year is paid in the rebate window).
 * :return: The working and the yearly estimate in rupees, or {ok: false, reason, field}.
 */
export function estimateDelhi(input) {
  const { category, area, unit = "sqm", ageBand, construction, occupancy, concession = "none", paidEarly = false } = input || {};
  if (!Object.hasOwn(DL_UAV, category)) return refuse("category", "Colony category must be one of A to H.");
  if (!number(area) || area < 0) return refuse("area", "Covered area must be a number of square metres or square feet.");
  if (unit !== "sqm" && unit !== "sqft") return refuse("unit", "Area unit must be sq m or sq ft.");
  const age = DL_AGE.find(a => a[0] === ageBand);
  if (!age) return refuse("ageBand", "Year of construction is missing.");
  if (!Object.hasOwn(DL_STRUCTURE, construction)) return refuse("construction", "Construction must be pucca, semi-pucca or kutcha.");
  if (!Object.hasOwn(OCCUPANCY, occupancy)) return refuse("occupancy", "Say whether the home is self-occupied or rented out.");
  if (!Object.hasOwn(DL_CONCESSION, concession)) return refuse("concession", "Unknown concession.");
  const areaSqm = unit === "sqft" ? area * SQFT_TO_SQM : area;
  const occ = OCCUPANCY[occupancy][0];
  const con = DL_CONCESSION[concession][0];
  const annualValue = DL_UAV[category] * areaSqm * age[1] * DL_STRUCTURE[construction][0] * occ;
  const tax = annualValue * DL_RATE[category] / 100;
  let concessionAmount = 0;
  if (con === 30) {
    const cap = Math.min(areaSqm, 200) / (areaSqm || 1);
    concessionAmount = occ === 1 ? tax * 0.3 * cap : 0;
  }
  if (con === 10) {
    concessionAmount = (occ === 1 && areaSqm <= 100) ? tax * 0.1 : 0;
  }
  const afterConcession = tax - concessionAmount;
  const rebate = paidEarly ? afterConcession * 0.1 : 0;
  const net = afterConcession - rebate;
  return {
    ok: true,
    city: "delhi",
    areaSqm: Math.round(areaSqm * 10) / 10,
    annualValue,
    taxRatePct: DL_RATE[category],
    tax,
    concessionAmount,
    rebate,
    net,
    verdict: con && !concessionAmount
      ? "The concession applies only to self-occupied homes within the area limit."
      : "Compare this with the amount the portal shows after you enter your UPIC.",
    note: "Age and structure factors are MCD's standard multipliers; flat factor and education cess are left out. MCD's own calculation is final.",
  };
}

/**
 * Estimate Bengaluru property tax for one property.
 *
 * :param input: zone (A to F), area (built-up sq ft), construction (a BL_UAV key),
 *   occupancy ("self" or "rented"), depreciationPct (0 to 40) and paidEarly.
 * :return: The working and the yearly estimate in rupees, or {ok: false, reason, field}.
 */
export function estimateBengaluru(input) {
  const { zone, area, construction, occupancy, depreciationPct = 0, paidEarly = false } = input || {};
  if (!BL_ZONES.includes(zone)) return refuse("zone", "Zone must be one of A to F.");
  if (!number(area) || area < 0) return refuse("area", "Built-up area must be a number of square feet.");
  if (!Object.hasOwn(BL_UAV, construction)) return refuse("construction", "Construction type is missing.");
  if (!Object.hasOwn(OCCUPANCY, occupancy)) return refuse("occupancy", "Say whether the home is self-occupied or rented out.");
  if (!number(depreciationPct)) return refuse("depreciationPct", "Depreciation must be a percentage.");
  const occ = OCCUPANCY[occupancy][0];
  const dep = Math.min(Math.max(depreciationPct, 0), 40);
  const uav = BL_UAV[construction][zone] * occ;
  const gross = area * uav * 10;
  const depreciation = gross * dep / 100;
  const tax = (gross - depreciation) * 0.2;
  const cess = tax * 0.24;
  const rebate = paidEarly ? (tax + cess) * 0.05 : 0;
  const net = tax + cess - rebate;
  return {
    ok: true,
    city: "bengaluru",
    uavPerSqftMonth: uav,
    gross,
    depreciationPct: dep,
    depreciation,
    tax,
    cess,
    rebate,
    net,
    verdict: occ === 2
      ? "Rented-out property is taxed at double the self-occupied rate."
      : "Self-occupied rate applied. If you let out part of the house, that part is charged at double.",
    note: "Parking, vacant land and non-residential use are charged differently. The SAS form on the portal gives the final figure.",
  };
}

/**
 * Check whether a Mumbai home is exempt from property tax.
 *
 * :param input: carpetArea (sq ft) and use ("residential" or "commercial").
 * :return: The exemption check, or {ok: false, reason, field}.
 */
export function checkMumbai(input) {
  const { carpetArea, use = "residential" } = input || {};
  if (!number(carpetArea) || carpetArea < 0) return refuse("carpetArea", "Carpet area must be a number of square feet.");
  if (use !== "residential" && use !== "commercial") return refuse("use", "Use must be residential or commercial.");
  const res = use === "residential";
  let verdict;
  if (!res) verdict = "Commercial and other non-residential property pays full tax. Check the bill on the portal.";
  else if (carpetArea <= 500) verdict = "Exempt: residential homes up to 500 sq ft carpet area pay no property tax. Your bill should show nil general tax.";
  else if (carpetArea <= 700) verdict = "You may get a 60% concession today, and full exemption if the state notifies the 700 sq ft proposal. Check your current bill.";
  else verdict = "Standard tax applies. The amount depends on your building's capital value: see the exact bill on the BMC portal.";
  return {
    ok: true,
    city: "mumbai",
    carpetArea,
    use,
    exemptUpTo500: res && carpetArea <= 500,
    proposal700: "Awaiting state notification",
    verdict,
    note: "Carpet area means the usable floor area inside the walls, as in your agreement under RERA.",
  };
}

/**
 * Work out unpaid tax plus the city's late-payment penalty.
 *
 * :param city: A CITIES key.
 * :param tax: The unpaid tax in rupees.
 * :param months: Whole months late.
 * :return: The penalty and the total, or {ok: false, reason, field}.
 */
export function lateFee(city, tax, months) {
  const c = CITIES[city];
  if (!c) return refuse("city", "City must be Delhi, Bengaluru or Mumbai.");
  if (!number(tax) || tax < 0) return refuse("tax", "Tax due must be an amount in rupees.");
  if (!number(months) || months < 0) return refuse("months", "Months late must be zero or more.");
  const total = tax * (1 + c.penalty.rate * months / 100);
  return {
    ok: true,
    city,
    ratePctPerMonth: c.penalty.rate,
    rule: c.penalty.text,
    tax,
    months,
    penalty: total - tax,
    total,
  };
}

const weekday = d => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Collect one city's public rules, as the page shows them, with today's date (India).
 *
 * :param city: A CITIES key.
 * :return: The city's facts, or {ok: false, reason, field}.
 */
export function cityFacts(city) {
  const c = CITIES[city];
  if (!c) return refuse("city", "City must be Delhi, Bengaluru or Mumbai.");
  const t = today();
  const deadline = c.rebate ? c.rebate.until : c.due;
  return {
    ok: true,
    city,
    today: iso(t),
    todayLabel: weekday(t),
    name: c.name,
    collectedBy: c.body,
    method: c.method,
    propertyId: c.idName,
    portal: c.portal,
    rebate: c.rebate ? { pct: c.rebate.pct, until: c.rebate.until, untilLabel: fmtD(c.rebate.until), text: c.rebate.text, open: t <= parseD(c.rebate.until) } : null,
    due: c.due ? { date: c.due, label: fmtD(c.due), passed: t > parseD(c.due) } : null,
    status: status(c),
    deadline,
    lateFee: c.penalty.text,
    concessionsAndNotes: c.extra,
    howToPay: c.steps,
    documents: c.docs.map(([purpose, items]) => ({ purpose, items })),
    estimateMethod: INTROS[city],
    sources: c.sources,
    checked: "Rules checked in December 2026 for financial year 2026-27. The official portal and the bill always decide the amount.",
  };
}
