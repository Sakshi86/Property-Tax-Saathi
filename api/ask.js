import { callClaude, pick, askPrompt, MODEL_ASK } from "../lib/claude.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const { city, lang, question } = req.body || {};
  const p = pick(city, lang);
  const q = typeof question === "string" ? question.trim() : "";
  if (!p || !q) return res.status(400).json({ error: "Please choose a city and type a question." });
  if (q.length > 500) return res.status(400).json({ error: "Please keep the question under 500 characters." });
  try {
    const text = await callClaude({ model: MODEL_ASK, content: askPrompt(p.c, p.L, q), maxTokens: 500 });
    res.status(200).json({ text });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
}
