async function profileRoute() {
  if (!(await requireAuth())) return;
  await loadPersonalData();
  let tickets = [];
  if (!window.CinemaAPI.demoMode) tickets = await api("/api/tickets").catch(() => []);
  const myBookings = state.bookings.filter(booking => String(booking.userId) === String(state.user.id) && booking.status !== "cancelled");
  let soldResaleBookingCodes = new Set();
  let transferredResaleTickets = [];
  if (window.CinemaAPI.demoMode && window.ResaleDemoService) {
    const resaleContext = getDemoResaleContext();
    const sellerTransactions = window.ResaleDemoService.getTransactions(state.user, "seller", resaleContext)
      .filter(transaction => transaction.status === "completed");
    const buyerTransactions = window.ResaleDemoService.getTransactions(state.user, "buyer", resaleContext)
      .filter(transaction => transaction.status === "completed");
    soldResaleBookingCodes = new Set(sellerTransactions.flatMap(transaction =>
      myBookings.filter(booking => transaction.ticketId.startsWith(`${booking.code}-`)).map(booking => booking.code)
    ));
    transferredResaleTickets = buyerTransactions.map(transaction => ({
      code: transaction.ticketId,
      movieId: transaction.movieId,
      cinemaId: transaction.cinemaId,
      date: transaction.showDate,
      time: transaction.showTime,
      seats: [transaction.seatLabel],
      status: "Ticket Issued",
      customerName: state.user.name
    }));
  }
  const demoTickets = [
    ...myBookings.filter(booking =>
      ["Ticket Issued", "Ticket Used"].includes(booking.status) &&
      !soldResaleBookingCodes.has(booking.code)
    ),
    ...transferredResaleTickets
  ];
  const visibleMyBookings = myBookings.filter(booking => !soldResaleBookingCodes.has(booking.code));
  const ticketCount = window.CinemaAPI.demoMode ? demoTickets.length : tickets.length;
  const pendingVerificationCount = visibleMyBookings.filter(booking => booking.status === "Pending Verification").length;
  const ticketEmptyState = pendingVerificationCount
    ? `<div class="profile-ticket-state" role="status"><span class="profile-ticket-state-icon" aria-hidden="true">◷</span><div class="profile-ticket-state-copy"><h4>Payment verification in progress</h4><p>Your receipt is awaiting admin review. Your ticket will appear here after payment is approved.</p></div><span class="status-tag pending-tag">Pending review</span></div>`
    : `<div class="profile-ticket-state"><span class="profile-ticket-state-icon" aria-hidden="true">▣</span><div class="profile-ticket-state-copy"><h4>No verified tickets yet</h4><p>Your ticket will appear here after an administrator confirms your payment.</p></div><a class="button ghost" href="#/showtimes">Browse showtimes</a></div>`;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Account</div><h2 style="font-size:32px;margin-top:8px">My profile</h2></div></div>
    <div class="profile-grid">
      <aside class="panel profile-card"><div class="avatar">${escapeHtml(state.user.name.charAt(0).toUpperCase())}</div><h3>${escapeHtml(state.user.name)}</h3><p style="color:var(--muted);font-size:13px">${escapeHtml(state.user.email)}</p><span style="display:inline-block;padding:5px 9px;border-radius:20px;background:${state.user.role === "admin" ? "var(--gold)" : "var(--card)"};color:${state.user.role === "admin" ? "#111" : "var(--muted)"};font-size:11px;font-weight:800">${state.user.role === "admin" ? "ADMIN" : "USER"}</span><div class="profile-stats"><div><strong>${state.watchlist.length}</strong><span>Saved</span></div><div><strong>${visibleMyBookings.length}</strong><span>Bookings</span></div><div><strong>${ticketCount}</strong><span>Tickets</span></div></div>${state.user.role === "admin" ? '<a class="button primary full" style="margin-top:16px" href="#/admin">Open Admin Dashboard</a>' : ""}<button class="button ghost full" style="margin-top:16px" id="logoutButton">Log out</button></aside>
      <section class="panel">
        <h3>My bookings</h3>
        ${visibleMyBookings.length ? visibleMyBookings.map(booking => {
          const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
          const displayStatus = bookingDisplayStatus(booking);
          const statusClass = ["Payment Rejected", "Booking Expired", "Ticket Expired"].includes(displayStatus) ? "danger-tag" : ["Ticket Issued","Payment Confirmed","Ticket Used"].includes(displayStatus) ? "success-tag" : "pending-tag";
          const canManage = booking.status === "Pending Payment" && !booking.screenshot;
          const escapedCode = escapeHtml(booking.code);
          return `<div class="showtime-row profile-booking-row" style="margin-bottom:8px"><div><strong>${escapeHtml(movie?.title || "Movie")}</strong><span>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</span></div><strong>${escapeHtml(booking.seats.join(", "))}</strong><strong>$${Number(booking.total).toFixed(2)}</strong><div class="profile-booking-status"><span>${escapedCode}</span><span class="status-tag ${statusClass}">${escapeHtml(displayStatus)}</span>${booking.rejectionReason ? `<small class="table-subtext">Reason: ${escapeHtml(booking.rejectionReason)}</small>` : ""}</div><div class="profile-booking-actions"><button class="button ghost" type="button" data-view-profile-booking="${escapedCode}">View</button>${canManage ? `<a class="button primary" href="#/payment/${escapeHtml(encodeURIComponent(booking.code))}">Pay now</a><button class="button ghost" type="button" data-edit-profile-booking="${escapedCode}">Edit</button><button class="button ghost" type="button" data-cancel-profile-booking="${escapedCode}">Cancel</button>` : ""}</div></div>`;
        }).join("") : `<div class="empty-state"><h3>No bookings yet</h3><p><a class="button primary" href="#/showtimes">Find a showtime</a></p></div>`}
        <div class="resale-section-heading profile-tickets-heading"><h3>My tickets</h3>${ticketCount ? `<a class="button ghost" href="#/resale/sell">${escapeHtml(resaleText("sellTicket"))}</a>` : ""}</div>
        ${window.CinemaAPI.demoMode ? demoTickets.length ? `<div class="ticket-grid">${demoTickets.map(renderDemoTicketCard).join("")}</div>` : ticketEmptyState : tickets.length ? `<div class="ticket-grid">${tickets.map(ticket => {
          const booking = ticket.booking;
          const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(ticket.status || "Ticket Issued", booking.date, booking.time);
          const ticketStatusMessage = ticketStatus.className === "expired"
            ? "This ticket expired after its showtime."
            : ticketStatus.isValid ? "Your ticket is verified by Mythic Cinema." : ticketStatus.label;
          return `<article class="digital-ticket entry-ticket">
            <header class="entry-ticket-header"><div class="entry-ticket-brand"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema logo"><span>Mythic Cinema<small>Entry ticket</small></span></div><span class="demo-ticket-status ${ticketStatus.className}">${ticketStatus.label}</span></header>
            <h3 class="entry-ticket-title">${escapeHtml(ticket.movie?.title || "Movie")}</h3>
            <div class="entry-ticket-details">
              <div><span>Cinema</span><strong>${escapeHtml(ticket.cinema?.name || "")}</strong></div>
              <div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
              <div><span>Seat${booking.seats.length === 1 ? "" : "s"}</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
            </div>
            <div class="entry-ticket-code"><div><span>Ticket code</span><strong>${escapeHtml(booking.code)}</strong><small>Scan to open this ticket on Mythic Cinema.</small></div><img src="${escapeHtml(window.QRCode.toDataUrl(ticketPageUrl(booking.code)))}" alt="QR code to open ticket ${escapeHtml(booking.code)}"></div>
            <footer class="entry-ticket-footer"><span>${escapeHtml(ticketStatusMessage)}</span><button class="button ghost" type="button" data-ticket-pdf="${escapeHtml(ticket.id)}">Download PDF</button><button class="button ghost" type="button" data-print-ticket>Print</button></footer>
          </article>`;
        }).join("")}</div>` : ticketEmptyState}
      </section>
    </div>
  </div>`;
  document.querySelectorAll("[data-view-profile-booking]").forEach(button => button.addEventListener("click", () => {
    const booking = myBookings.find(item => item.code === button.dataset.viewProfileBooking);
    if (booking) openModal(renderProfileBookingDetails(booking));
  }));
  document.querySelectorAll("[data-edit-profile-booking]").forEach(button => button.addEventListener("click", () => {
    const booking = myBookings.find(item => item.code === button.dataset.editProfileBooking);
    if (!booking) return;
    openModal(`<div class="eyebrow">Unpaid booking</div><h2>Update contact details</h2><p class="table-subtext">You can edit your name and phone before submitting a payment receipt.</p><form id="editProfileBookingForm"><div class="form-field"><label for="editProfileBookingName">Name</label><input id="editProfileBookingName" name="customerName" value="${escapeHtml(booking.customerName || "")}" minlength="2" required></div><div class="form-field"><label for="editProfileBookingPhone">Phone</label><input id="editProfileBookingPhone" name="phone" type="tel" value="${escapeHtml(booking.phone || "")}" minlength="6" required></div><button class="button primary full" type="submit">Save changes</button></form>`);
    document.getElementById("editProfileBookingForm").addEventListener("submit", async event => {
      event.preventDefault();
      const submitButton = event.currentTarget.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      try {
        await api(`/api/bookings/${encodeURIComponent(booking.code)}`, {
          method: "PATCH",
          body: JSON.stringify({
            customerName: document.getElementById("editProfileBookingName").value,
            phone: document.getElementById("editProfileBookingPhone").value
          })
        });
        booking.customerName = document.getElementById("editProfileBookingName").value.trim();
        booking.phone = document.getElementById("editProfileBookingPhone").value.trim();
        closeModal();
        toast("Booking contact details updated.");
      } catch (error) {
        toast(error.message, "error");
        submitButton.disabled = false;
      }
    });
  }));
  document.querySelectorAll("[data-cancel-profile-booking]").forEach(button => button.addEventListener("click", async () => {
    const booking = myBookings.find(item => item.code === button.dataset.cancelProfileBooking);
    if (!booking || !window.confirm("Cancel this unpaid booking? Its seats will be released.")) return;
    button.disabled = true;
    try {
      await api(`/api/bookings/${encodeURIComponent(booking.code)}`, { method: "DELETE" });
      state.bookings = state.bookings.filter(item => item.code !== booking.code);
      button.closest(".profile-booking-row")?.remove();
      const bookingCount = document.querySelector(".profile-stats div:nth-child(2) strong");
      if (bookingCount) bookingCount.textContent = String(Math.max(0, Number(bookingCount.textContent) - 1));
      if (!document.querySelector(".profile-booking-row")) {
        const bookingsHeading = Array.from(document.querySelectorAll(".profile-grid > .panel h3")).find(item => item.textContent === "My bookings");
        bookingsHeading?.insertAdjacentHTML("afterend", '<div class="empty-state"><h3>No bookings yet</h3><p><a class="button primary" href="#/showtimes">Find a showtime</a></p></div>');
      }
      toast("Booking cancelled. Its seats are now available.");
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  }));
  document.querySelectorAll("[data-print-ticket]").forEach(button => button.addEventListener("click", () => {
    const ticket = button.closest(".digital-ticket");
    if (!ticket) return;
    const printTicket = ticket.cloneNode(true);
    printTicket.classList.add("ticket-print-target");
    document.body.classList.add("ticket-printing");
    document.body.append(printTicket);
    window.addEventListener("afterprint", () => {
      printTicket.remove();
      document.body.classList.remove("ticket-printing");
    }, { once: true });
    window.print();
  }));
  if (!window.CinemaAPI.demoMode) {
    document.querySelectorAll("[data-ticket-pdf]").forEach(button => button.addEventListener("click", async () => {
      try {
        const response = await fetch(`/api/tickets/${encodeURIComponent(button.dataset.ticketPdf)}/pdf`, {
          headers: { Authorization: `Bearer ${state.token}` }
        });
        if (!response.ok) throw new Error("Could not download the ticket.");
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${button.dataset.ticketPdf}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      } catch (error) { toast(error.message, "error"); }
    }));
  }
  document.getElementById("logoutButton").addEventListener("click", () => {
    state.user = null; state.token = ""; state.watchlist = []; state.bookings = [];
    localStorage.removeItem("cw_user"); localStorage.removeItem("cw_token"); setUserUI(); location.hash = "#/";
  });
}
