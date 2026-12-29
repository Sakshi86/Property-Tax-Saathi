import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JAN_SAATHI, shareUrl, buildRequest, readDocMessage } from "../lib/jansaathi-docs.js";

const tab = {};
const msg = (data, extra = {}) => ({ origin: JAN_SAATHI, source: tab, data, ...extra });
const photo = (n = 10) => new Uint8Array(n).buffer;

test("opens Jan Saathi's Send a paper page and asks for a property tax receipt photo", () => {
  assert.equal(shareUrl(), "https://yojana-saathi-rho.vercel.app/share.html");
  const r = buildRequest();
  assert.equal(r.type, "jansaathi:request");
  assert.deepEqual(r.want, ["proptax"]);
  assert.equal(r.accept, "image");
});

test("takes a photo only from the Jan Saathi tab it opened", () => {
  const ok = readDocMessage(msg({ type: "jansaathi:doc", name: "receipt.jpg", mime: "image/jpeg", buf: photo() }), { source: tab });
  assert.equal(ok.kind, "doc");
  assert.equal(readDocMessage(msg({ type: "jansaathi:doc", mime: "image/jpeg", buf: photo() }, { origin: "https://evil.example" }), { source: tab }), null);
  assert.equal(readDocMessage(msg({ type: "jansaathi:doc", mime: "image/jpeg", buf: photo() }, { source: {} }), { source: tab }), null);
  assert.equal(readDocMessage(msg({ type: "jansaathi:ready" }), { source: tab }).kind, "ready");
  assert.equal(readDocMessage(msg({ type: "jansaathi:cancel" }), { source: tab }).kind, "cancel");
});

test("turns away PDFs, empty and huge files, and cleans the file name", () => {
  assert.equal(readDocMessage(msg({ type: "jansaathi:doc", mime: "application/pdf", buf: photo() }), { source: tab }).kind, "error");
  assert.equal(readDocMessage(msg({ type: "jansaathi:doc", mime: "image/jpeg", buf: photo(0) }), { source: tab }).kind, "error");
  assert.equal(readDocMessage(msg({ type: "jansaathi:doc", mime: "image/jpeg", buf: photo(13 * 1024 * 1024) }), { source: tab }).kind, "error");
  const d = readDocMessage(msg({ type: "jansaathi:doc", name: "../a<b>.jpg", mime: "image/png", buf: photo() }), { source: tab });
  assert(!/[\/<>]/.test(d.name));
});

test("the receipt section has the Jan Saathi button", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="jsDocsBtn"/);
  assert.match(html, /from "\.\/lib\/jansaathi-docs\.js"/);
});
