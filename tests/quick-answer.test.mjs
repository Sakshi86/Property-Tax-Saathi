// The answer the chat gives when no AI model can answer: it must come from lib/tax.js alone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cityFrom, carpetAreaFrom, quickAnswer } from "../quick-answer.js";

test("finds the city in English, Hindi and old names", () => {
  assert.equal(cityFrom("house tax in Bangalore"), "bengaluru");
  assert.equal(cityFrom("दिल्ली में टैक्स"), "delhi");
  assert.equal(cityFrom("my flat in Bombay"), "mumbai");
  assert.equal(cityFrom("property tax kitna hai"), "");
  assert.equal(carpetAreaFrom("a 450 sq ft flat"), 450);
});

test("a Delhi widow's question gets the concession, the owner-change papers and the portal", () => {
  const text = quickAnswer("My mother is 62, a widow in Delhi, in the flat my father owned. What house tax does she owe?", { status: 429, message: "busy" });
  assert.match(text, /Quick answer from Property Tax Saathi's own rules/);
  assert.match(text, /30% concession/);
  assert.match(text, /change the owner/i);
  assert.match(text, /mcdonline\.nic\.in/);
});

test("a small Mumbai flat is checked for the exemption, and a used-up limit is named", () => {
  const text = quickAnswer("450 sq ft flat in Mumbai", { message: "today's free AI requests are used up" });
  assert.match(text, /used up/);
  assert.match(text, /Exempt/);
});

test("with no city it lists the three cities", () => {
  const text = quickAnswer("property tax kitna hai", {});
  for (const name of ["Delhi", "Bengaluru", "Mumbai"]) assert.match(text, new RegExp(name));
});

test("the network has one agent that runs the calculators itself", async () => {
  const net = JSON.parse(await readFile(new URL("../property_tax_saathi.network.json", import.meta.url), "utf8"));
  const agents = (net.tools || []).filter((t) => t.instructions);
  assert.deepEqual(agents.map((a) => a.name), ["tax_desk"]);
  assert.ok(agents[0].tools.includes("website_estimate_delhi_tax"));
});

test("site.js answers from the site's rules when the model is unavailable", async () => {
  const site = await readFile(new URL("../site.js", import.meta.url), "utf8");
  assert.match(site, /onModelUnavailable/);
});
