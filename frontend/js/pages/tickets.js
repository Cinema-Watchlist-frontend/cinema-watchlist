function ticketPageUrl(code) {
  const url = new URL(window.location.href);
  const currentParams = new URLSearchParams(url.search);
  url.search = "";
  ["backend", "demo"].forEach(key => {
    if (currentParams.get(key) === "1") url.searchParams.set(key, "1");
  });
  url.hash = `/ticket/${encodeURIComponent(code)}`;
  return url.href;
}

function bookingDisplayStatus(booking) {
  const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(booking.status, booking.date, booking.time);
  return booking.status === "Ticket Issued" && ticketStatus.className === "expired"
    ? "Ticket Expired"
    : booking.status;
}

function renderDemoTicketCard(booking) {
  const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
  const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
  const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(booking.status, booking.date, booking.time);
  return `<article class="digital-ticket demo-entry-ticket">
    <header class="entry-ticket-header"><div class="entry-ticket-brand"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema logo"><span>Mythic Cinema<small>Entry ticket</small></span></div><span class="demo-ticket-status ${ticketStatus.className}">${ticketStatus.label}</span></header>
    <h3 class="entry-ticket-title">${escapeHtml(movie?.title || "Movie")}</h3>
    <div class="entry-ticket-details">
      <div><span>Cinema</span><strong>${escapeHtml(cinema?.name || booking.cinemaId || "Mythic Cinema")}</strong></div>
      <div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
      <div><span>Seat${booking.seats.length === 1 ? "" : "s"}</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
    </div>
    <div class="entry-ticket-code"><div><span>Ticket code</span><strong>${escapeHtml(booking.code)}</strong><small>Scan to open this ticket on Mythic Cinema.</small></div><img src="${escapeHtml(window.QRCode.toDataUrl(ticketPageUrl(booking.code)))}" alt="QR code to open ticket ${escapeHtml(booking.code)}"></div>
    <div class="entry-ticket-pdf-details"><div><span>Customer</span><strong>${escapeHtml(booking.customerName || "Not provided")}</strong></div></div>
    <footer class="entry-ticket-footer"><span>Choose Save as PDF in the print dialog.</span><button class="button ghost" type="button" data-print-ticket>Download PDF</button></footer>
  </article>`;
}

function renderTicketLookup(ticket, message) {
  const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(ticket.status, ticket.showDate, ticket.showtime);
  const isUsed = ticketStatus.className === "used";
  const isExpired = ticketStatus.className === "expired";
  const isValid = ticketStatus.isValid;
  const heading = isUsed ? "Ticket already used" : isExpired ? "Ticket expired" : isValid ? "Your ticket" : "Ticket not valid for entry";
  const statusMessage = isExpired ? "The showtime has passed. This ticket is expired." : message;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Ticket verification</div><h2 style="font-size:32px;margin-top:8px">${escapeHtml(heading)}</h2></div></div>
    <article class="digital-ticket entry-ticket">
      <header class="entry-ticket-header"><div class="entry-ticket-brand"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema logo"><span>Mythic Cinema<small>Entry ticket</small></span></div><span class="demo-ticket-status ${ticketStatus.className}">${ticketStatus.label}</span></header>
      <h3 class="entry-ticket-title">${escapeHtml(ticket.movieTitle || "Movie")}</h3>
      <div class="entry-ticket-details">
        <div><span>Cinema</span><strong>${escapeHtml(ticket.cinemaName || "Mythic Cinema")}</strong></div>
        <div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showtime, state.language) || t("invalidShowtimeData"))}</strong></div>
        <div><span>Seat${ticket.seats.length === 1 ? "" : "s"}</span><strong>${escapeHtml(ticket.seats.join(", "))}</strong></div>
      </div>
      <div class="entry-ticket-code"><div><span>Ticket code</span><strong>${escapeHtml(ticket.code)}</strong><small>${escapeHtml(statusMessage)}</small></div><img src="${escapeHtml(window.QRCode.toDataUrl(ticketPageUrl(ticket.code)))}" alt="QR code to open ticket ${escapeHtml(ticket.code)}"></div>
    </article>
    <p class="table-subtext">${window.CinemaAPI.demoMode ? "Demo tickets are stored in this browser. For another device to verify a ticket, use the connected backend." : "This ticket is shown to its owner or an administrator."}</p>
    <a class="button ghost" href="${state.user?.role === "admin" ? "#/admin/scanner" : "#/profile"}">${state.user?.role === "admin" ? "Open ticket scanner" : "My profile"}</a>
  </div>`;
}

async function ticketRoute(code) {
  if (window.CinemaAPI.demoMode) {
    refreshDemoBookings();
    let booking = state.bookings.find(item => item.code === code &&
      ["Ticket Issued", "Ticket Used"].includes(item.status));
    if (!booking && state.user && window.ResaleDemoService) {
      try {
        const transaction = window.ResaleDemoService.getTransactions(state.user, "buyer", getDemoResaleContext())
          .find(item => item.status === "completed" && item.ticketId === code);
        if (transaction) {
          booking = {
            code: transaction.ticketId,
            movieId: transaction.movieId,
            cinemaId: transaction.cinemaId,
            date: transaction.showDate,
            time: transaction.showTime,
            seats: [transaction.seatLabel],
            status: "Ticket Issued",
            customerName: state.user.name
          };
        }
      } catch (error) {
        console.error(error);
      }
    }
    if (!booking) {
      app.innerHTML = `<div class="page"><div class="empty-state"><h3>Ticket not found</h3><p>This demo ticket is not saved in this browser.</p><a class="button primary" href="#/profile">Go to profile</a></div></div>`;
      return;
    }
    const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
    const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
    renderTicketLookup({
      code: booking.code,
      status: booking.status,
      movieTitle: movie?.title,
      cinemaName: cinema?.name || booking.cinemaId,
      showDate: booking.date,
      showtime: booking.time,
      seats: booking.seats
    }, "Show this ticket at the cinema entrance.");
    return;
  }

  if (!state.user) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Sign in to view this ticket</h3><p>Use the ticket owner's account, or sign in as an administrator to verify entry.</p><button class="button primary" id="ticketLogin" type="button">Log in</button></div></div>`;
    document.getElementById("ticketLogin").addEventListener("click", () => openAuth("login"));
    return;
  }

  if (state.user.role === "admin") {
    const ticket = await api(`/api/admin/tickets/${encodeURIComponent(code)}`);
    renderTicketLookup({
      code: ticket.code,
      status: ticket.status,
      movieTitle: ticket.movieTitle,
      cinemaName: ticket.cinemaName,
      showDate: ticket.showDate,
      showtime: ticket.showtime,
      seats: ticket.seats
    }, "Ticket checked by an administrator.");
    return;
  }

  const tickets = await api("/api/tickets");
  const ticket = tickets.find(item => item.booking?.code === code);
  if (!ticket) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Ticket not found</h3><p>This ticket is not available in the signed-in account.</p><a class="button primary" href="#/profile">Go to profile</a></div></div>`;
    return;
  }
  renderTicketLookup({
    code: ticket.booking.code,
    status: ticket.status || "Ticket Issued",
    movieTitle: ticket.movie?.title,
    cinemaName: ticket.cinema?.name,
    showDate: ticket.booking.date,
    showtime: ticket.booking.time,
    seats: ticket.booking.seats
  }, "Show this ticket at the cinema entrance.");
}

function renderProfileBookingDetails(booking) {
  const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
  const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
  return `<div class="profile-booking-modal">
    <div class="eyebrow">Booking details</div>
    <h2>${escapeHtml(movie?.title || "Movie")}</h2>
    <div class="profile-booking-detail-list">
      <div><span>Booking code</span><strong>${escapeHtml(booking.code)}</strong></div>
      <div><span>Cinema</span><strong>${escapeHtml(cinema?.name || booking.cinemaId || "Mythic Cinema")}</strong></div>
      <div><span>Date and time</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
      <div><span>Seats</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
      <div><span>Total</span><strong>$${Number(booking.total).toFixed(2)}</strong></div>
      <div><span>Customer</span><strong>${escapeHtml(booking.customerName || "")}</strong></div>
      <div><span>Phone</span><strong>${escapeHtml(booking.phone || "")}</strong></div>
      <div><span>Status</span><strong>${escapeHtml(bookingDisplayStatus(booking))}</strong></div>
    </div>
    ${booking.status === "Pending Payment" ? `<p class="table-subtext">No payment receipt has been submitted. You can update your contact details or cancel this booking.</p>` : ""}
  </div>`;
}

async function paymentRoute(bookingCode) {
  if (!(await requireAuth())) return;
  const bookings = await api("/api/bookings");
  const booking = bookings.find(item =>
    item.code === bookingCode && String(item.userId) === String(state.user.id)
  );
  if (!booking) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Booking not found</h3><a class="button primary" href="#/profile">Back to my bookings</a></div></div>`;
    return;
  }
  if (booking.status !== "Pending Payment" || booking.screenshot) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>This booking is no longer awaiting payment</h3><p>Check your booking status in your profile.</p><a class="button primary" href="#/profile">Back to my bookings</a></div></div>`;
    return;
  }

  const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
  const cinema = getCinemaBranches().find(item => String(item.id) === String(booking.cinemaId));
  const movieTitle = movie ? getMovieText(movie, "title") : "Movie";
  let paymentConfig;
  try {
    paymentConfig = await api(`/api/payment-config/${encodeURIComponent(booking.movieId)}`);
    const seededMovieIds = new Set((window.CinemaDemoData?.movies || []).map(item => Number(item.id)));
    const isSeededMovie = window.CinemaAPI.demoMode && seededMovieIds.has(Number(booking.movieId));
    if (isSeededMovie && paymentConfig.qrSource !== "movie") {
      paymentConfig.qrImage = window.PaymentQr.imageForAmount(booking.total) || paymentConfig.qrImage;
    }
  } catch (error) {
    toast(error.message, "error");
    paymentConfig = { qrImage: "", instructions: "" };
  }

  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Payment · ${escapeHtml(booking.code)}</div><h2 style="font-size:32px;margin-top:8px">Continue your payment</h2></div><a class="button ghost" href="#/profile">Back to my bookings</a></div>
    <div class="booking-layout">
      <section class="booking-panel">
        <div class="payment-status pending"><strong>Pending Payment</strong><span>Complete payment and submit your receipt.</span></div>
        <div class="payment-qr">${paymentConfig.qrImage ? `<button id="checkoutPaymentQr" class="payment-qr-zoom" type="button" aria-label="${escapeHtml(t("scanToPay"))}"><img src="${escapeHtml(paymentConfig.qrImage)}" alt="Mythic Cinema payment QR code"></button>` : `<div class="empty-state"><h3>${escapeHtml(t("noQrConfigured"))}</h3></div>`}</div>
        <ol class="payment-instructions"><li>${escapeHtml(t("scanToPay"))}</li><li>Pay exactly <strong>$${Number(booking.total).toFixed(2)}</strong>.</li><li>${escapeHtml(t("uploadPaymentReceipt"))}.</li></ol>
      </section>
      <aside class="booking-panel summary">
        <h3>Booking summary</h3>
        <div class="summary-line"><span>Booking reference</span><strong>${escapeHtml(booking.code)}</strong></div>
        <div class="summary-line"><span>Movie</span><strong>${escapeHtml(movieTitle)}</strong></div>
        <div class="summary-line"><span>Cinema</span><strong>${escapeHtml(cinema?.name || booking.cinemaId || "Mythic Cinema")}</strong></div>
        <div class="summary-line"><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
        <div class="summary-line"><span>Seats (${booking.seats.length})</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
        <div class="total-line"><span>Total</span><strong>$${Number(booking.total).toFixed(2)}</strong></div>
        <div class="form-field"><label for="paymentScreenshot">${escapeHtml(t("uploadPaymentReceipt"))}</label><input id="paymentScreenshot" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="paymentScreenshotHelp"><small class="payment-upload-help" id="paymentScreenshotHelp">PNG, JPG, or WebP · Max 5 MB</small></div>
        <div id="paymentPreview" class="payment-preview"></div>
        <button class="button primary full" id="submitPayment" disabled>Submit payment screenshot</button>
      </aside>
    </div>
  </div>`;

  const fileInput = document.getElementById("paymentScreenshot");
  const preview = document.getElementById("paymentPreview");
  const submit = document.getElementById("submitPayment");
  let selectedFile = null;
  let receiptPreviewUrl = "";
  document.getElementById("checkoutPaymentQr")?.addEventListener("click", () => {
    openModal(`<img class="payment-lightbox-image" src="${escapeHtml(paymentConfig.qrImage)}" alt="Mythic Cinema payment QR code">`);
  });
  fileInput.addEventListener("change", () => {
    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    receiptPreviewUrl = "";
    selectedFile = null;
    submit.disabled = true;
    preview.innerHTML = "";
    const file = fileInput.files[0];
    if (!file) return;
    if (!["image/png","image/jpeg","image/webp"].includes(file.type)) {
      toast(t("invalidImageFormat"), "error");
      fileInput.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast(t("invalidImageFormat"), "error");
      fileInput.value = "";
      return;
    }
    selectedFile = file;
    receiptPreviewUrl = URL.createObjectURL(file);
    preview.innerHTML = `<img src="${receiptPreviewUrl}" alt="Payment screenshot preview"><button class="button ghost" id="replacePayment" type="button">Replace image</button>`;
    submit.disabled = false;
    document.getElementById("replacePayment").addEventListener("click", () => fileInput.click());
  });
  submit.addEventListener("click", async () => {
    if (!selectedFile) return;
    submit.disabled = true;
    const form = new FormData();
    form.append("screenshot", selectedFile);
    try {
      const result = await api(`/api/bookings/${encodeURIComponent(booking.code)}/payment-screenshot`, { method: "POST", body: form });
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
      app.innerHTML = `<div class="page"><div class="empty-state payment-success"><div class="empty-icon">✓</div><h2>Payment submitted</h2><p>${escapeHtml(result.message)}</p><p><strong>${escapeHtml(movieTitle)}</strong></p><p>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</p><a class="button primary" href="#/profile">View booking status</a></div></div>`;
    } catch (error) {
      submit.disabled = false;
      toast(error.message, "error");
    }
  });
}
