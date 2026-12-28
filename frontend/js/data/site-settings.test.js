const test = require("node:test");
const assert = require("node:assert/strict");
const settings = require("./site-settings.js");

test("site settings merge uses safe defaults and sanitizes supplied values", () => {
  const merged = settings.mergeSiteSettings({
    siteName: "  Cinema  ",
    appearance: { accentColor: "red", defaultTheme: "unknown" },
    hero: { interval: 10, slides: [{ title: "<b>Film</b>", backdrop: "javascript:alert(1)" }] },
    footer: { social: { facebook: "javascript:alert(1)" } }
  }, []);

  assert.equal(merged.siteName, "Cinema");
  assert.equal(merged.appearance.accentColor, "#C9182B");
  assert.equal(merged.appearance.defaultTheme, "dark");
  assert.equal(merged.hero.interval, 1000);
  assert.equal(merged.hero.slides[0].backdrop, "");
  assert.equal(merged.footer.social.facebook, "");
});

test("ticket prices account for weekend, special-time, service fee, and tax", () => {
  const result = settings.calculateTicketPrice(
    ["A1", "C1"],
    { date: "2026-06-13", time: "19:00" },
    { pricing: { standard: 10, vip: 20, weekendMultiplier: 1.5, specialSurcharge: 2, specialAfter: "18:00", taxRate: 10, serviceFee: 1 } }
  );

  assert.equal(result.subtotal, 48);
  assert.equal(result.weekendPremium, 15);
  assert.equal(result.specialPremium, 4);
  assert.equal(result.serviceFee, 2);
  assert.equal(result.tax, 4.8);
  assert.equal(result.total, 54.8);
});
