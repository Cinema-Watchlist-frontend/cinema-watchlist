const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getEntryTicketStatus } = require("./helpers.js");

test("issued tickets expire after their showtime, but used tickets stay used", () => {
  const now = new Date(2027, 0, 1, 12);
  assert.deepEqual(
    getEntryTicketStatus("Ticket Issued", "2026-12-29", "18:00", now),
    { label: "EXPIRED", className: "expired", isValid: false }
  );
  assert.deepEqual(
    getEntryTicketStatus("Ticket Used", "2026-12-29", "18:00", now),
    { label: "USED", className: "used", isValid: false }
  );
});

test("issued tickets remain valid until their showtime", () => {
  assert.deepEqual(
    getEntryTicketStatus("Ticket Issued", "2027-01-01", "18:00", new Date(2027, 0, 1, 17)),
    { label: "READY TO SHOW", className: "ready", isValid: true }
  );
});
