const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const PaymentQr = require("./payment-qr.js");

test("payment QR codes are selected by exact booking amount", () => {
  for (let amount = 10; amount <= 16; amount += 1) {
    assert.equal(
      PaymentQr.imageForAmount(amount),
      `assets/images/payment-qr-${amount}.png`
    );
    const imagePath = path.resolve(__dirname, "..", "..", PaymentQr.imageForAmount(amount));
    assert.deepEqual(
      fs.readFileSync(imagePath).subarray(0, 8),
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }
});

test("unsupported or invalid payment amounts do not select a fixed-amount QR", () => {
  assert.equal(PaymentQr.imageForAmount(9), "");
  assert.equal(PaymentQr.imageForAmount(17), "");
  assert.equal(PaymentQr.imageForAmount(10.01), "");
  assert.equal(PaymentQr.imageForAmount(Number.NaN), "");
});
