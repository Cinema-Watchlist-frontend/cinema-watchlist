async function bookingRoute(showtimeId) {
  if (!(await requireAuth())) { location.hash = "#/showtimes"; return; }
  if (!state.siteSettings.bookingEnabled) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Online bookings are paused</h3><p>Please check back later.</p><a class="button primary" href="#/showtimes">Browse showtimes</a></div></div>`;
    return;
  }
  const showtimes = await api("/api/showtimes");
  const show = showtimes.find(item => item.id === Number(showtimeId));
  if (!show) { app.innerHTML = `<div class="page"><div class="empty-state"><h3>Showtime unavailable</h3><a class="button primary" href="#/showtimes">View showtimes</a></div></div>`; return; }
  const formattedShowtime = ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language);
  if (!formattedShowtime) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>${escapeHtml(t("invalidShowtimeData"))}</h3><a class="button primary" href="#/showtimes">${escapeHtml(t("navShowtimes"))}</a></div></div>`;
    return;
  }
  if (!ShowtimeDateTime.isUpcomingShowtime(show.date, show.time)) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>${escapeHtml(t("pastShowtimeError"))}</h3><a class="button primary" href="#/showtimes">${escapeHtml(t("navShowtimes"))}</a></div></div>`;
    return;
  }
  const selected = new Set();
  const availability = await api(`/api/bookings/availability/${show.id}`);
  if (!window.CinemaAPI.demoMode && !availability.seats?.length) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>No seats are configured for this showtime</h3><p>Ask an administrator to add seats before bookings open.</p><a class="button primary" href="#/showtimes">Browse showtimes</a></div></div>`;
    return;
  }
  const booked = new Set([...availability.booked, ...availability.reserved]);
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Secure checkout</div><h2 style="font-size:32px;margin-top:8px">Select your seats</h2></div></div>
    <div class="booking-layout">
      <section class="booking-panel">
        <div class="booking-steps"><div class="booking-step active"></div><div class="booking-step active"></div><div class="booking-step active"></div></div>
        <div class="booking-options">
          <button class="choice active"><strong>${escapeHtml(show.movie.title)}</strong><span>${show.format}</span></button>
          <button class="choice active"><strong>${escapeHtml(show.cinema.name)}</strong><span>${escapeHtml(show.cinema.location)}</span></button>
          <button class="choice active"><strong>${escapeHtml(formattedShowtime)}</strong><span>${escapeHtml(show.format)}</span></button>
        </div>
        <div class="seat-screen"></div>
        <div class="seat-layout" id="seatLayout"></div>
        <div class="seat-legend"><span><i class="legend-dot"></i>Available</span><span><i class="legend-dot selected"></i>Selected</span><span><i class="legend-dot booked"></i>Booked</span></div>
      </section>
      <aside class="booking-panel summary">
        <h3>Booking summary</h3>
        <div class="summary-line"><span>Movie</span><strong>${escapeHtml(show.movie.title)}</strong></div>
        <div class="summary-line"><span>Cinema</span><strong>${escapeHtml(show.cinema.name)}</strong></div>
        <div class="summary-line"><span>Showtime</span><strong>${escapeHtml(formattedShowtime)}</strong></div>
        <div class="summary-line"><span>Seats</span><strong id="selectedSeats">Select seats</strong></div>
        <div class="total-line"><span>Total</span><strong id="bookingTotal" class="is-pending">—</strong></div>
        <p class="booking-selection-hint" id="bookingSelectionHint" role="status" aria-live="polite">Select at least one available seat to calculate your total and continue.</p>
        <div class="form-grid">
          <div class="form-field"><label for="customerName">Name</label><input id="customerName" autocomplete="name" value="${escapeHtml(state.user.name)}"></div>
          <div class="form-field"><label for="customerPhone">Phone</label><input id="customerPhone" type="tel" autocomplete="tel" placeholder="+855 12 345 678"></div>
        </div>
        <button class="button primary full" id="confirmBooking" disabled>Confirm booking</button>
      </aside>
    </div>
  </div>`;
  const layout = document.getElementById("seatLayout");
  const seatRows = availability.seats?.length
    ? [...new Set(availability.seats.map(seat => seat.number.charAt(0)))].sort()
    : "ABCDEFGHIJ".split("");
  seatRows.forEach(row => {
    const rowElement = document.createElement("div");
    rowElement.className = "seat-row";
    const rowSeats = availability.seats?.length
      ? availability.seats.filter(seat => seat.number.charAt(0) === row)
      : Array.from({ length: 10 }, (_, index) => ({ number: `${row}${index + 1}`, available: !booked.has(`${row}${index + 1}`) }));
    rowElement.innerHTML = `<span class="seat-row-label">${row}</span>` + rowSeats.map(seat => {
      const status = seat.available && !booked.has(seat.number) ? "available" : "booked";
      return `<button class="seat ${status}" data-seat="${escapeHtml(seat.number)}" ${status === "booked" ? "disabled" : ""}>${escapeHtml(seat.number.slice(1))}</button>`;
    }).join("");
    layout.appendChild(rowElement);
  });
  function updateSummary() {
    const seatNames = [...selected].sort();
    const price = window.CinemaSiteSettings.calculateTicketPrice(seatNames, show, state.siteSettings);
    const hasSeats = seatNames.length > 0;
    document.getElementById("selectedSeats").textContent = hasSeats ? seatNames.join(", ") : "Select seats";
    const total = document.getElementById("bookingTotal");
    total.textContent = hasSeats ? `$${price.total.toFixed(2)}` : "—";
    total.classList.toggle("is-pending", !hasSeats);
    document.getElementById("bookingSelectionHint").textContent = hasSeats
      ? `${seatNames.length} seat${seatNames.length === 1 ? "" : "s"} selected. Review your total before confirming.`
      : "Select at least one available seat to calculate your total and continue.";
    document.getElementById("confirmBooking").disabled = seatNames.length === 0;
  }
  layout.querySelectorAll(".seat.available").forEach(seat => seat.addEventListener("click", () => {
    const id = seat.dataset.seat;
    if (selected.has(id)) { selected.delete(id); seat.classList.remove("selected"); }
    else { selected.add(id); seat.classList.add("selected"); }
    updateSummary();
  }));
  updateSummary();
  document.getElementById("confirmBooking").addEventListener("click", async () => {
    try {
      const booking = await api("/api/bookings", { method: "POST", body: JSON.stringify({
        showtimeId: show.id,
        seats: [...selected],
        customerName: document.getElementById("customerName").value,
        phone: document.getElementById("customerPhone").value
      }) });
      toast(`Booking ${booking.code} confirmed. The API recorded it in PostgreSQL.`);
      location.hash = "#/profile";
    } catch (error) { toast(error.message, "error"); }
  });
}
