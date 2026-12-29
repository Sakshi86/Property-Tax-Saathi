// The answer the chat gives when no AI model can answer: it must come from lib/tax.js alone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cityFrom, carpetAreaFrom, quickAnswer, reasonLine } from "../quick-answer.js";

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

test("with no AI connected yet, the quick answer says so and how to connect one", () => {
  const error = Object.assign(new Error("No AI provider is connected in this browser yet."), { code: "no_key" });
  assert.match(reasonLine(error), /No AI provider is connected/);
  assert.match(quickAnswer("What is the late fee in Delhi?", error), /AI model settings/);
});

test("the chat answers from the site's own rules before asking for a key", async () => {
  const ui = await readFile(new URL("../runtime/ui.js", import.meta.url), "utf8");
  const turn = ui.slice(ui.indexOf("async function runUserTurn"));
  assert.ok(turn.indexOf('code: "no_key"') > 0 && turn.indexOf('code: "no_key"') < turn.indexOf("validateConfiguredModel()"));
});

test("the top Ask box gets a plain-text answer from the rules when the server has no AI key", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const { default: handler } = await import("../api/ask.js");
  let status = 0, body = null;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; } };
  await handler({ method: "POST", body: { city: "delhi", lang: "en", question: "Late fee kitna lagega?" } }, res);
  assert.equal(status, 200);
  assert.match(body.text, /^Quick answer from this page's own rules/);
  assert.match(body.text, /1% a month/);
  assert.doesNotMatch(body.text, /\*\*|ANTHROPIC/);
});

test("a saved property banner really hides when forgotten", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /\.myprop\[hidden\]\{display:none\}/);
});
