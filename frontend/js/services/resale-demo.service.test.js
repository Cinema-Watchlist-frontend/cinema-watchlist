const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const serviceSource = fs.readFileSync(path.join(__dirname, "resale-demo.service.js"), "utf8");

function createService(storage = new Map()) {
  const localStorage = {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value)
  };
  const window = {};
  vm.runInNewContext(serviceSource, { window, localStorage, Date, Math, globalThis: {} });
  return window.ResaleDemoService;
}

function context() {
  return {
    bookings: [{
      code: "CW-DEMO1",
      status: "Ticket Issued",
      userId: "seller",
      movieId: 7,
      cinemaId: "MC1",
      date: "2099-01-01",
      time: "19:30",
      seats: ["A1"],
      total: 10
    }],
    movies: [{ id: 7, title: "Sample Movie", poster: "poster.jpg" }],
    cinemas: [{ id: "MC1", name: "Mythic Central" }],
    users: [
      { id: "seller", name: "Seller", email: "seller@example.com" },
      { id: "buyer", name: "Buyer", email: "buyer@example.com" }
    ]
  };
}

test("demo resale uses integer cents for the fixed 5% and 95% split", () => {
  const resale = createService();
  assert.equal(resale.parseMoneyCents("10.00"), 1000);
  assert.deepEqual({ ...resale.calculatePayout(1000) }, {
    commissionCents: 50,
    sellerPayoutCents: 950
  });
  assert.throws(() => resale.parseMoneyCents("1.005"));
  assert.throws(() => resale.parseMoneyCents("0"));
});

test("resale requests require buyer proof and seller payout before transferring the ticket", () => {
  const storage = new Map();
  const resale = createService(storage);
  const seller = { id: "seller", name: "Seller" };
  const buyer = { id: "buyer", name: "Buyer" };
  const data = context();
  const ticket = resale.getEligibleTickets(seller, data)[0];
  assert.ok(ticket);

  assert.throws(() => resale.createListing(seller, ticket.id, "10.00", "", data), /payout QR/);
  const listing = resale.createListing(seller, ticket.id, "10.00", "payout-qr-key", data);
  assert.equal(listing.payoutQrKey, undefined);
  assert.throws(() => resale.createListing(seller, ticket.id, "11.00", "payout-qr-key", data), /active resale listing/);
  assert.throws(() => resale.requestPurchase(seller, listing.id, data), /own resale ticket/);
  assert.throws(() => resale.createListing(buyer, ticket.id, "10.00", "payout-qr-key", data), /currently own/);

  const request = resale.requestPurchase(buyer, listing.id, data);
  assert.equal(request.status, "pending_payment");
  const notificationsAfterRequest = JSON.parse(storage.get("mc_admin_notifications"));
  assert.equal(notificationsAfterRequest.length, 1);
  assert.equal(notificationsAfterRequest[0].title, "New resale listing");
  assert.equal(resale.getEligibleTickets(seller, data).length, 0);
  assert.equal(resale.getEligibleTickets(buyer, data).length, 0);
  assert.equal(resale.getListings({}, data).length, 1);
  assert.equal(resale.getAdminTransactions({}, data).length, 0);
  assert.throws(() => resale.completeSellerPayout(request.id, data), /Verify the buyer's payment/);
  assert.throws(() => resale.confirmBuyerPayment(request.id, data), /not awaiting receipt verification/);

  resale.submitBuyerPayment(buyer, request.id, "receipt-image-key", data);
  const buyerTransaction = resale.getTransactions(buyer, "buyer", data)[0];
  assert.equal(buyerTransaction.status, "pending_verification");
  assert.equal(buyerTransaction.paymentReceiptKey, undefined);
  assert.equal(buyerTransaction.payoutQrKey, undefined);
  assert.equal(resale.getAdminTransactions({}, data)[0].payoutQrKey, "payout-qr-key");
  assert.equal(resale.getAdminTransactions({}, data)[0].paymentReceiptKey, "receipt-image-key");
  resale.confirmBuyerPayment(request.id, data);
  assert.equal(resale.getTransactions(seller, "seller", data)[0].status, "pending_seller_payout");
  assert.equal(resale.completeSellerPayout(request.id, data).status, "completed");
  assert.equal(resale.getListings({}, data).length, 0);
  assert.equal(resale.getEligibleTickets(buyer, data)[0].id, ticket.id);
  assert.equal(resale.getTransactions(seller, "seller", data)[0].sellerPayout, "9.50");
  assert.equal(resale.getAdminOverview(data).ownershipHistory.length, 1);

  const refreshed = createService(storage);
  assert.equal(refreshed.getMyListings(seller, data)[0].status, "sold");
  assert.equal(refreshed.getEligibleTickets(buyer, data)[0].id, ticket.id);
});

test("rejecting buyer payment releases the listing without transferring the ticket", () => {
  const resale = createService();
  const seller = { id: "seller", name: "Seller" };
  const buyer = { id: "buyer", name: "Buyer" };
  const data = context();
  const ticket = resale.getEligibleTickets(seller, data)[0];
  const listing = resale.createListing(seller, ticket.id, "10.00", "payout-qr-key", data);
  const request = resale.requestPurchase(buyer, listing.id, data);
  resale.submitBuyerPayment(buyer, request.id, "receipt-image-key", data);

  assert.throws(() => resale.rejectBuyerPayment(request.id, "", data), /reason/);
  resale.rejectBuyerPayment(request.id, "Receipt amount does not match.", data);

  assert.equal(resale.getListings({}, data).length, 1);
  assert.equal(resale.getAdminListings({}, data)[0].status, "available");
  assert.equal(resale.getEligibleTickets(seller, data).length, 0);
  assert.equal(resale.getEligibleTickets(buyer, data).length, 0);
  assert.equal(resale.getTransactions(buyer, "buyer", data)[0].status, "payment_rejected");
});

test("only future issued tickets with complete resale information are eligible", () => {
  const resale = createService();
  const seller = { id: "seller", name: "Seller" };
  const data = context();
  data.bookings.push({
    ...data.bookings[0],
    code: "CW-PAST",
    date: "2000-01-01",
    seats: ["A2"]
  });
  data.bookings.push({
    ...data.bookings[0],
    code: "CW-PENDING",
    status: "Pending Payment",
    seats: ["A3"]
  });
  assert.deepEqual(Array.from(resale.getEligibleTickets(seller, data), ticket => ticket.seatLabel), ["A1"]);
});
