import { callClaude, pick, receiptPrompt, MODEL_RECEIPT } from "../lib/claude.js";

export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const { city, lang, image } = req.body || {};
  const p = pick(city, lang);
  if (!p || typeof image !== "string" || !image) return res.status(400).json({ error: "Please choose a city and a photo." });
  if (image.length > 4_000_000 || !/^[A-Za-z0-9+/=]+$/.test(image)) return res.status(400).json({ error: "That photo is too large or not readable. Try a smaller one." });
  try {
    const text = await callClaude({
      model: MODEL_RECEIPT,
      maxTokens: 600,
      content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: receiptPrompt(p.c, p.L) },
      ],
    });
    res.status(200).json({ text });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
}
