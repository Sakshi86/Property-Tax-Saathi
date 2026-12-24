// The reads the agent can call, shared by site-actions.js (this page's assistant) and
// bridge/bridge-actions.js (other agent sites that call this network). Each one only
// wraps a function in lib/tax.js, so the page's own forms and the agent give the same
// figures. None of them changes anything.
import { CITIES } from "./cities.js";
import { DL_UAV, DL_STRUCTURE, DL_CONCESSION, OCCUPANCY, BL_UAV, BL_ZONES, inr, delhiAgeBand, estimateDelhi, estimateBengaluru, checkMumbai, lateFee, cityFacts } from "./tax.js";

const CITY_KEYS = Object.keys(CITIES);
const NOTHING_SENT = "Changes nothing.";

/**
 * Add a rupee label next to each amount, as the page shows it.
 *
 * :param result: A result from lib/tax.js.
 * :param keys: The amount fields to label.
 * :return: The result with "<key>Label" fields added, or the refusal unchanged.
 */
function withRupees(result, keys) {
  if (!result.ok) {
    return result;
  }
  const out = { ...result };
  for (const key of keys) {
    out[key] = Math.round(result[key]);
    out[`${key}Label`] = inr(result[key]);
  }
  return out;
}

const cityArg = {
  type: "string",
  enum: CITY_KEYS,
  description: "The city: delhi, bengaluru or mumbai.",
};
const occupancyArg = {
  type: "string",
  enum: Object.keys(OCCUPANCY),
  description: "self if the owner lives there, rented if it is let out. From the visitor.",
};
const earlyArg = {
  type: "boolean",
  description: "True only if the visitor says the full year was or will be paid within the rebate window, and website_get_city_rules shows the window open.",
};

/**
 * The definitions of every agent read, without availability, so each module can add its own.
 *
 * :return: A list of action definitions.
 */
export function readDefinitions() {
  return [
    {
      name: "get_city_rules",
      description: `Read one city's property tax rules for FY 2026-27 as this page shows them: today's date in India, who collects the tax, the property ID name, the rebate window and whether it is open, the due date, the late fee rule, concessions and exemptions, payment steps, document checklists (including for changing the owner's name after a death), the official portal link and sources. ${NOTHING_SENT} Call it before answering any question about a city's rules, dates, concessions or documents.`,
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["city"],
        properties: { city: cityArg },
      },
      execute: args => cityFacts(args.city),
    },
    {
      name: "estimate_delhi_tax",
      description: `Estimate the yearly MCD house tax for one residential property in Delhi, with this page's Unit Area System calculator. Returns the working and the estimate in rupees, or ok false with the reason. ${NOTHING_SENT} Ask the visitor for any value you do not have; never guess the colony category or area.`,
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["category", "area", "areaUnit", "yearBuilt", "construction", "occupancy"],
        properties: {
          category: { type: "string", enum: Object.keys(DL_UAV), description: "MCD colony category, A to H, from the visitor or their old bill." },
          area: { type: "number", minimum: 1, maximum: 100000, description: "Covered area, from the visitor." },
          areaUnit: { type: "string", enum: ["sqm", "sqft"], description: "Unit of area: sqm or sqft." },
          yearBuilt: { type: "integer", minimum: 1800, maximum: 2100, description: "Year the building was built, from the visitor." },
          construction: { type: "string", enum: Object.keys(DL_STRUCTURE), description: "pucca (RCC), semi_pucca or kutcha." },
          occupancy: occupancyArg,
          concession: { type: "string", enum: Object.keys(DL_CONCESSION), description: "senior_woman_exserviceman_disability for the 30% concession (owner is a senior citizen, a woman, an ex-serviceman or has a disability, and lives there), dda_cghs_flat for the 10% one, else none." },
          paidInRebateWindow: earlyArg,
        },
      },
      execute: args => withRupees(estimateDelhi({
        category: args.category,
        area: args.area,
        unit: args.areaUnit,
        ageBand: delhiAgeBand(args.yearBuilt),
        construction: args.construction,
        occupancy: args.occupancy,
        concession: args.concession || "none",
        paidEarly: args.paidInRebateWindow === true,
      }), ["annualValue", "tax", "concessionAmount", "rebate", "net"]),
    },
    {
      name: "estimate_bengaluru_tax",
      description: `Estimate the yearly property tax for one property in Bengaluru, with this page's BBMP/GBA UAV calculator (20% tax plus 24% cess). Returns the working and the estimate in rupees, or ok false with the reason. ${NOTHING_SENT} Ask the visitor for any value you do not have; never guess the zone or area.`,
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["zone", "builtUpSqft", "construction", "occupancy"],
        properties: {
          zone: { type: "string", enum: BL_ZONES, description: "GBA/BBMP zone, A to F, from the visitor or their SAS form." },
          builtUpSqft: { type: "number", minimum: 1, maximum: 1000000, description: "Built-up area in square feet." },
          construction: { type: "string", enum: Object.keys(BL_UAV), description: "rcc_premium_floor (RCC roof, marble, granite or ceramic floor), rcc_other_floor, or tiled_or_sheet_roof." },
          occupancy: occupancyArg,
          depreciationPct: { type: "number", minimum: 0, maximum: 40, description: "Depreciation shown in the visitor's SAS form; 0 if not known." },
          paidInRebateWindow: earlyArg,
        },
      },
      execute: args => withRupees(estimateBengaluru({
        zone: args.zone,
        area: args.builtUpSqft,
        construction: args.construction,
        occupancy: args.occupancy,
        depreciationPct: args.depreciationPct || 0,
        paidEarly: args.paidInRebateWindow === true,
      }), ["gross", "depreciation", "tax", "cess", "rebate", "net"]),
    },
    {
      name: "check_mumbai_exemption",
      description: `Check whether a Mumbai home is exempt from BMC property tax (up to 500 sq ft carpet area) and where the 700 sq ft proposal stands. Mumbai tax itself depends on capital value, which this site cannot work out: the bill on the BMC portal gives it. ${NOTHING_SENT}`,
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["carpetAreaSqft"],
        properties: {
          carpetAreaSqft: { type: "number", minimum: 1, maximum: 1000000, description: "Carpet area in square feet, from the visitor." },
          use: { type: "string", enum: ["residential", "commercial"], description: "residential (default) or commercial." },
        },
      },
      execute: args => checkMumbai({ carpetArea: args.carpetAreaSqft, use: args.use || "residential" }),
    },
    {
      name: "late_fee",
      description: `Work out unpaid property tax plus the city's late-payment penalty for a number of months. Returns the penalty and the total in rupees. ${NOTHING_SENT}`,
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["city", "taxDue", "monthsLate"],
        properties: {
          city: cityArg,
          taxDue: { type: "number", minimum: 0, maximum: 100000000, description: "Unpaid tax in rupees, from the visitor or an estimate." },
          monthsLate: { type: "integer", minimum: 0, maximum: 120, description: "Whole months since the due date." },
        },
      },
      execute: args => withRupees(lateFee(args.city, args.taxDue, args.monthsLate), ["tax", "penalty", "total"]),
    },
  ];
}
