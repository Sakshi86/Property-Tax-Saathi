// "Pick from my Jan Saathi documents": opens Jan Saathi's Send a paper page in a new tab, asks for one
// paper, and takes back only the file the visitor picks there. The two pages talk with postMessage;
// nothing goes through a server. Pure checks here so they can be tested in Node.
export const JAN_SAATHI = "https://yojana-saathi-rho.vercel.app";

export function shareUrl(base = JAN_SAATHI) {
  return base.replace(/\/$/, "") + "/share.html";
}

// What we ask for: the paper ids Jan Saathi's wallet uses, photos only, and why (shown to the visitor).
export function buildRequest({ want = ["proptax"], purpose = "to read an old property tax receipt" } = {}) {
  return { type: "jansaathi:request", want, accept: "image", purpose };
}

// Accept a message only from the Jan Saathi tab we opened, and only a photo of a sensible size.
export function readDocMessage(event, { origin = JAN_SAATHI, source } = {}) {
  if (!event || event.origin !== origin) return null;
  if (source && event.source !== source) return null;
  const d = event.data;
  if (!d || typeof d !== "object") return null;
  if (d.type === "jansaathi:ready") return { kind: "ready" };
  if (d.type === "jansaathi:cancel") return { kind: "cancel" };
  if (d.type !== "jansaathi:doc") return null;
  if (!(d.buf instanceof ArrayBuffer) || d.buf.byteLength === 0) return { kind: "error", reason: "The file arrived empty." };
  if (d.buf.byteLength > 12 * 1024 * 1024) return { kind: "error", reason: "That file is too big (over 12 MB)." };
  const mime = typeof d.mime === "string" ? d.mime : "";
  if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(mime)) return { kind: "error", reason: "The receipt reader needs a photo. Pick a photo, not a PDF." };
  const name = (typeof d.name === "string" ? d.name : "receipt").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 80) || "receipt";
  return { kind: "doc", name, mime, buf: d.buf };
}
