const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize } = require("./analytics.js");

test("analytics totals include only confirmed ticket revenue", () => {
  const result = summarize({
    bookings: [
      { status: "Ticket Issued", total: "20", seats: ["A1", "A2"], date: "2026-06-12", movieId: 1, cinemaId: "MC1" },
      { status: "Pending Payment", total: 50, seats: ["B1"], date: "2026-06-12", movieId: 1, cinemaId: "MC1" },
      { status: "Payment Rejected", total: 30, seats: ["C1"], date: "2026-06-12", movieId: 1, cinemaId: "MC1" }
    ],
    reviews: [{ movieId: 1, rating: 4 }, { movieId: 1, rating: 5 }]
  }, [{ id: 1, title: "Movie" }], [{ id: "MC1", name: "Cinema" }], new Date(2026, 5, 12, 12));

  assert.equal(result.totalBookings, 3);
  assert.equal(result.confirmedBookings, 1);
  assert.equal(result.pendingBookings, 1);
  assert.equal(result.cancelledBookings, 1);
  assert.equal(result.totalTicketsSold, 2);
  assert.equal(result.totalRevenue, 20);
  assert.equal(result.movies[0].averageRating, 4.5);
});

test("analytics handles missing optional datasets", () => {
  const result = summarize({}, [], [], new Date(2026, 5, 12));
  assert.equal(result.totalRevenue, 0);
  assert.equal(result.totalReviews, 0);
  assert.equal(result.movies.length, 0);
});
