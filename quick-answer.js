// The answer the chat gives when no AI model can answer (the free limit is used up, or the
// provider is busy). It comes straight from this site's own rules in lib/tax.js, without
// AI, so the visitor still gets the city's due date, rebate, concessions, papers and portal.

import { cityFacts, checkMumbai } from "./lib/tax.js";

/** City names a visitor may type, in English, Hindi or Marathi script. */
const CITY_WORDS = {
  delhi: /\b(delhi|new delhi|dilli|mcd)\b|दिल्ली/i,
  bengaluru: /\b(bengaluru|bangalore|bbmp)\b|बेंगलुरु|बैंगलोर|ಬೆಂಗಳೂರು/i,
  mumbai: /\b(mumbai|bombay|bmc|mcgm)\b|मुंबई/i,
};

/** Words that point to a concession the city rules mention. */
const CONCESSION_WORDS = /\b(senior|old|widow|woman|women|mother|ex-?servicem[ae]n|disab\w*|retired|\d{2}\s*(years?|yrs?)\s*old)\b|बुज़ुर्ग|विधवा|महिला/i;

/**
 * Find the city the visitor asked about.
 *
 * :param text: The visitor's message.
 * :return: "delhi", "bengaluru", "mumbai", or "" when none is named.
 */
export function cityFrom(text) {
  for (const [city, re] of Object.entries(CITY_WORDS)) if (re.test(text || "")) return city;
  return "";
}

/**
 * Find a carpet area in square feet, as in "450 sq ft" or "450 square feet".
 *
 * :param text: The visitor's message.
 * :return: The area as a number, or null.
 */
export function carpetAreaFrom(text) {
  const m = /(\d{2,5})\s*(sq\.?\s*ft|sqft|square\s*f(ee|oo)t)/i.exec(text || "");
  return m ? Number(m[1]) : null;
}

/**
 * One line on why this answer has no AI in it.
 *
 * :param error: The error the model call ended with.
 * :return: A plain sentence.
 */
export function reasonLine(error) {
  const msg = String(error?.message || "");
  if (error?.code === "no_key") {
    return "No AI provider is connected in this browser yet, so this answer comes straight from the site's own rules, without AI. Connect one in ⚙ AI model settings below for a fuller answer.";
  }
  if (/used up|per[- ]day|daily/i.test(msg)) {
    return "Today's free AI requests are used up (they usually reset at 5:30 AM in India), so this answer comes straight from the site's own rules, without AI.";
  }
  return "The free AI model is busy right now, so this answer comes straight from the site's own rules, without AI. Ask again in a minute for a fuller answer.";
}

/**
 * Write the answer for one message.
 *
 * :param text: The visitor's message.
 * :param error: The error the model call ended with.
 * :return: Markdown text.
 */
export function quickAnswer(text, error) {
  const lines = [`**Quick answer from Property Tax Saathi's own rules.** ${reasonLine(error)}`, ""];
  const city = cityFrom(text);
  if (!city) {
    lines.push("Which city is the property in? I cover these three:");
    for (const key of ["delhi", "bengaluru", "mumbai"]) {
      const f = cityFacts(key);
      lines.push(`- **${f.name}**: ${f.collectedBy}. Pay at ${f.portal}`);
    }
    lines.push("", "Name the city in your message, or use the calculator on this page for a yearly estimate.");
    return lines.join("\n");
  }
  const f = cityFacts(city);
  lines.push(`**${f.name}** (${f.collectedBy})`);
  if (f.status) lines.push(`- ${f.status}`);
  if (f.rebate?.open) lines.push(`- Early-payment rebate, open now: ${f.rebate.text}.`);
  if (f.lateFee) lines.push(`- Late fee: ${f.lateFee}.`);
  const notes = f.concessionsAndNotes || [];
  const wantsConcession = CONCESSION_WORDS.test(text || "");
  const shown = wantsConcession ? notes.filter((n) => /concession|exempt|senior|women|widow|disab/i.test(n)) : notes.slice(0, 2);
  shown.forEach((n) => lines.push(`- ${n.replace(/\.?$/, ".")}`));
  const area = carpetAreaFrom(text);
  if (city === "mumbai" && area) {
    const check = checkMumbai({ carpetArea: area, use: "residential" });
    if (check.ok) lines.push(`- For a ${area} sq ft home: ${check.verdict}`);
  }
  const wantsPapers = /paper|document|name change|mutation|transfer|inherit|father|husband|death|कागज़|दस्तावेज़/i.test(text || "");
  const docs = f.documents || [];
  const owner = docs.filter((g) => /owner|name/i.test(g.purpose));
  const groups = wantsPapers ? [...owner, ...docs.filter((g) => !owner.includes(g))] : docs.filter((g) => /pay/i.test(g.purpose));
  groups.slice(0, 2).forEach((g) => lines.push(`- ${g.purpose}: ${g.items.join("; ")}.`));
  lines.push(`- Pay at ${f.portal}. For a yearly estimate, use the calculator on this page.`);
  lines.push("", "Figures are estimates; the city's bill decides what you owe.");
  if (/[\u0900-\u097F]/.test(text || "")) lines.push("", "(हिंदी में पूरा जवाब AI के फिर से चालू होने पर मिलेगा।)");
  return lines.join("\n");
}

/**
 * The answer for the "Ask Saathi" box at the top of the page when the server has no AI
 * key or the AI call fails. The box shows plain text, so the Markdown marks are dropped.
 *
 * :param cityName: The city picked in the page's tabs, such as "Delhi".
 * :param question: The visitor's question.
 * :return: Plain text.
 */
export function plainQuickAnswer(cityName, question) {
  const md = quickAnswer(`${cityName} ${question || ""}`, {});
  const lines = md.split("\n");
  lines[0] = "Quick answer from this page's own rules (the AI answer isn't available just now):";
  return lines.join("\n").replace(/\*\*/g, "").trim();
}
