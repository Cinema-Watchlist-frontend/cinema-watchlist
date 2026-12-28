const { test } = require("node:test");
const assert = require("node:assert/strict");
const QRCode = require("./qr-code.js");

test("ticket QR codes are self-contained SVG images", () => {
  const image = QRCode.toDataUrl("CW-QKXY4U");
  assert.match(image, /^data:image\/svg\+xml,/);
  assert.match(decodeURIComponent(image.slice(image.indexOf(",") + 1)), /viewBox="0 0 29 29"/);
});

test("ticket QR codes support website links", () => {
  const image = QRCode.toDataUrl("https://example.com/#/ticket/CW-QKXY4U");
  assert.match(decodeURIComponent(image.slice(image.indexOf(",") + 1)), /viewBox="0 0 37 37"/);
});

test("ticket QR codes reject values that exceed their supported capacity", () => {
  assert.throws(() => QRCode.toDataUrl("A".repeat(107)), /too long/);
});
