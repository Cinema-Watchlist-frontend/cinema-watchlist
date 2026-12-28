(function (root, factory) {
  const analytics = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = analytics;
  if (root) root.CinemaAnalytics = analytics;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const PAID_STATUSES = new Set(["Payment Confirmed", "Ticket Issued", "Ticket Used"]);
  const PENDING_STATUSES = new Set(["Pending Payment", "Pending Verification"]);
  const CANCELLED_STATUSES = new Set(["cancelled", "Cancelled", "Payment Rejected", "Booking Expired"]);
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  function summarize(dataset, movies, cinemas, now = new Date()) {
    const bookings = dataset.bookings || [];
    const reviews = dataset.reviews || [];
    const paid = bookings.filter(booking => PAID_STATUSES.has(booking.status));
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dateDaysAgo = (date, days) => {
      const cutoff = new Date(today);
      cutoff.setDate(cutoff.getDate() - days);
      return date >= dateKey(cutoff);
    };
    const revenueOf = items => Number(items.reduce((sum, item) => sum + Number(item.total || 0), 0).toFixed(2));
    const ticketsOf = items => items.reduce((sum, item) => sum + (Array.isArray(item.seats) ? item.seats.length : 0), 0);

    const monthly = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const monthBookings = bookings.filter(item => item.date.startsWith(key));
      const monthPaid = paid.filter(item => item.date.startsWith(key));
      return { label: date.toLocaleDateString("en", { month: "short" }), bookings: monthBookings.length, revenue: revenueOf(monthPaid) };
    });

    const branches = (cinemas || []).map(cinema => {
      const branchBookings = bookings.filter(item => item.cinemaId === cinema.id);
      const branchPaid = paid.filter(item => item.cinemaId === cinema.id);
      const ticketsSold = ticketsOf(branchPaid);
      return {
        id: cinema.id,
        name: cinema.name,
        bookings: branchBookings.length,
        ticketsSold,
        revenue: revenueOf(branchPaid)
      };
    });

    const movieMetrics = (movies || []).map(movie => {
      const movieBookings = bookings.filter(item => item.movieId === movie.id);
      const moviePaid = paid.filter(item => item.movieId === movie.id);
      const movieReviews = reviews.filter(item => item.movieId === movie.id);
      const averageRating = movieReviews.length
        ? Number((movieReviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / movieReviews.length).toFixed(1))
        : 0;
      return {
        id: movie.id,
        title: movie.title,
        bookings: movieBookings.length,
        ticketsSold: ticketsOf(moviePaid),
        revenue: revenueOf(moviePaid),
        averageRating,
        reviewCount: movieReviews.length
      };
    }).sort((a, b) => b.ticketsSold - a.ticketsSold);

    const currentMonth = dateKey(today).slice(0, 7);
    const dailyPaid = paid.filter(item => item.date === dateKey(today));
    const weeklyPaid = paid.filter(item => dateDaysAgo(item.date, 6));
    const monthlyPaid = paid.filter(item => item.date.startsWith(currentMonth));

    return {
      totalBookings: bookings.length,
      confirmedBookings: paid.length,
      pendingBookings: bookings.filter(item => PENDING_STATUSES.has(item.status)).length,
      cancelledBookings: bookings.filter(item => CANCELLED_STATUSES.has(item.status)).length,
      totalTicketsSold: ticketsOf(paid),
      totalRevenue: revenueOf(paid),
      dailyRevenue: revenueOf(dailyPaid),
      weeklyRevenue: revenueOf(weeklyPaid),
      monthlyRevenue: revenueOf(monthlyPaid),
      totalReviews: reviews.length,
      monthly,
      branches,
      movies: movieMetrics,
      popularMovies: movieMetrics.slice(0, 8),
      recentActivities: []
    };
  }

  return { summarize };
});
