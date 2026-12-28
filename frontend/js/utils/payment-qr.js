(function (root, factory) {
  const paymentQr = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = paymentQr;
  if (root) root.PaymentQr = paymentQr;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const IMAGE_BY_AMOUNT = Object.freeze({
    "10.00": "assets/images/payment-qr-10.png",
    "11.00": "assets/images/payment-qr-11.png",
    "12.00": "assets/images/payment-qr-12.png",
    "13.00": "assets/images/payment-qr-13.png",
    "14.00": "assets/images/payment-qr-14.png",
    "15.00": "assets/images/payment-qr-15.png",
    "16.00": "assets/images/payment-qr-16.png"
  });

  function imageForAmount(amount) {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount)) return "";
    const cents = Math.round(numericAmount * 100);
    if (Math.abs(numericAmount * 100 - cents) > 0.000001) return "";
    return IMAGE_BY_AMOUNT[(cents / 100).toFixed(2)] || "";
  }

  return { imageForAmount };
});
