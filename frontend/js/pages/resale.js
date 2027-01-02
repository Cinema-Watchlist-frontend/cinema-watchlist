async function resaleRoute(mode = "marketplace") {
  let useLocalResale = window.CinemaAPI.demoMode;
  let backendFallback = false;
  const demoContext = () => ({
    bookings: state.bookings,
    movies: state.movies,
    cinemas: state.siteSettings.branches
  });
  const localRequest = async (path, options = {}) => {
    refreshDemoBookings();
    const method = (options.method || "GET").toUpperCase();
    const formData = options.body instanceof FormData ? options.body : null;
    const body = formData ? {} : options.body ? JSON.parse(options.body) : {};
    const user = state.user;
    const service = window.ResaleDemoService;
    const context = demoContext();
    const availabilityMatch = /^\/api\/bookings\/availability\/(\d+)$/.exec(path);
    if (availabilityMatch && method === "GET") {
      const showtimeId = Number(availabilityMatch[1]);
      const seededShowtimeIds = new Set((window.CinemaDemoData?.showtimes || []).map(show => Number(show.id)));
      const booked = new Set(seededShowtimeIds.has(showtimeId) ? [
        "A2","A3","A8","B4","B7","B9","C2","C3","C7","D5","D9","E1","E5","E10",
        "F8","G1","G2","G6","H6","H9"
      ] : []);
      state.bookings.forEach(booking => {
        if (booking.showtimeId === showtimeId &&
          !["Payment Rejected", "Booking Expired", "cancelled"].includes(booking.status)) {
          booking.seats.forEach(seat => booked.add(seat));
        }
      });
      return { booked: [...booked], reserved: [] };
    }
    if (path.startsWith("/api/resale/listings?") && method === "GET") {
      const filters = Object.fromEntries(new URLSearchParams(path.split("?")[1]));
      return service.getListings(filters, context);
    }
    if (path === "/api/resale/listings" && method === "GET") return service.getListings({}, context);
    if (path === "/api/resale/tickets" && method === "GET") return service.getEligibleTickets(user, context);
    if (path === "/api/resale/my-listings" && method === "GET") return service.getMyListings(user, context);
    if (path === "/api/resale/transactions/seller" && method === "GET") return service.getTransactions(user, "seller", context);
    if (path === "/api/resale/transactions/buyer" && method === "GET") return service.getTransactions(user, "buyer", context);
    const listingMatch = /^\/api\/resale\/listings\/([^/]+)(?:\/(purchase|cancel))?$/.exec(path);
    if (listingMatch) {
      const listingId = decodeURIComponent(listingMatch[1]);
      if (!listingMatch[2] && method === "GET") {
        const listing = service.getListing(listingId, context);
        if (!listing) throw new Error("Resale listing not found.");
        return listing;
      }
      if (listingMatch[2] === "cancel" && method === "POST") {
        return service.cancelListing(user, listingId, context);
      }
      if (listingMatch[2] === "purchase" && method === "POST") {
        return service.requestPurchase(user, listingId, context);
      }
    }
    const resalePriceMatch = /^\/api\/resale\/listings\/([^/]+)\/price$/.exec(path);
    if (resalePriceMatch && method === "PATCH") {
      return service.updateListingPrice(user, decodeURIComponent(resalePriceMatch[1]), body.price, context);
    }
    const buyerReceiptMatch = /^\/api\/resale\/transactions\/([^/]+)\/payment-screenshot$/.exec(path);
    if (buyerReceiptMatch && method === "POST") {
      const transactionId = decodeURIComponent(buyerReceiptMatch[1]);
      const receipt = formData?.get("screenshot");
      if (!receipt || !["image/png", "image/jpeg", "image/webp"].includes(receipt.type) || receipt.size > 5 * 1024 * 1024) {
        throw new Error(t("invalidImageFormat"));
      }
      const receiptImageKey = `resale-payment-receipt:${transactionId}`;
      await saveDemoImage(receiptImageKey, receipt);
      try {
        return service.submitBuyerPayment(user, transactionId, receiptImageKey, context);
      } catch (error) {
        await deleteDemoImage(receiptImageKey);
        throw error;
      }
    }
    if (path === "/api/resale/listings" && method === "POST") {
      const ticketId = formData?.get("ticketId");
      const price = formData?.get("price");
      const payoutQr = formData?.get("payoutQr");
      if (!ticketId || !price || !payoutQr ||
        !["image/png", "image/jpeg", "image/webp"].includes(payoutQr.type) ||
        payoutQr.size > 5 * 1024 * 1024) {
        throw new Error("Upload a valid seller payout QR image up to 5 MB.");
      }
      const payoutQrKey = `resale-seller-payout:${user?.id}:${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await saveDemoImage(payoutQrKey, payoutQr);
      try {
        return service.createListing(user, ticketId, price, payoutQrKey, context);
      } catch (error) {
        await deleteDemoImage(payoutQrKey);
        throw error;
      }
    }
    throw new Error("Unsupported local resale operation.");
  };
  const request = async (path, options) => {
    if (useLocalResale) return localRequest(path, options);
    try {
      return await api(path, options);
    } catch (error) {
      if (!window.CinemaAPI.liveServerBackend ||
        !/Cannot connect to the Express backend|Ticket resale requires PostgreSQL|database (?:is )?(?:unavailable|not configured)|resale backend (?:is )?unavailable|connection (?:refused|failed)|An unexpected server error occurred/i.test(error.message)) {
        throw error;
      }
      useLocalResale = true;
      backendFallback = true;
      toast(resaleText("localFallback"), "error");
      showFallbackNotice();
      return localRequest(path, options);
    }
  };
  const renderResaleSeatMap = async (containerId, showtimeId, targetSeat) => {
    const container = document.getElementById(containerId);
    if (!container) return;
    const target = String(targetSeat || "").trim().toUpperCase();
    container.innerHTML = `<p class="table-subtext">Loading seat map...</p>`;
    let availability = null;
    let availabilityError = false;
    try {
      if (!showtimeId) throw new Error("Showtime unavailable");
      const availabilityPath = `/api/bookings/availability/${encodeURIComponent(showtimeId)}`;
      availability = backendFallback
        ? await localRequest(availabilityPath)
        : await api(availabilityPath);
    } catch (error) {
      console.error("Unable to load live seat availability:", error);
      availability = null;
      availabilityError = true;
    }
    if (availability && Array.isArray(availability.seats) && availability.seats.length === 0) availabilityError = true;
    if (!availability) availabilityError = true;
    if (availabilityError) {
      const fallbackRows = "ABCDEFGHIJ".split("").map(row =>
        `<div class="seat-row"><span class="seat-row-label">${row}</span>${Array.from({ length: 10 }, (_, index) => {
          const number = `${row}${index + 1}`;
          const isTarget = number === target;
          return `<button type="button" class="seat ${isTarget ? "selected" : ""}" disabled aria-label="${number}${isTarget ? ", your assigned seat" : ""}">${index + 1}</button>`;
        }).join("")}</div>`
      ).join("");
      container.innerHTML = `${fallbackRows}<div class="seat-legend"><span><i class="legend-dot"></i>Availability unavailable</span><span><i class="legend-dot selected"></i>Your seat</span><span><i class="legend-dot booked"></i>Booked</span></div><p class="resale-seat-error" role="alert">Live seat availability could not be loaded. Real bookings are not shown, so this map cannot be used to confirm availability.</p>`;
      return;
    }
    const sourceSeats = availability?.seats?.length ? availability.seats : null;
    const rows = sourceSeats
      ? [...new Set(sourceSeats.map(seat => String(seat.number || "").charAt(0)))].sort()
      : "ABCDEFGHIJ".split("");
    const booked = new Set([...(availability?.booked || []), ...(availability?.reserved || [])]);
    const seatMarkup = rows.map(row => {
      const rowSeats = sourceSeats
        ? sourceSeats.filter(seat => String(seat.number || "").charAt(0) === row)
        : Array.from({ length: 10 }, (_, index) => ({ number: `${row}${index + 1}`, available: true }));
      return `<div class="seat-row"><span class="seat-row-label">${escapeHtml(row)}</span>${rowSeats.map(seat => {
        const number = String(seat.number || "").toUpperCase();
        const isTarget = number === target;
        const status = isTarget ? "selected" : seat.available === false || booked.has(number) ? "booked" : "available";
        return `<button type="button" class="seat ${status}" disabled aria-label="${escapeHtml(number)}${isTarget ? ", your assigned seat" : ""}">${escapeHtml(number.slice(1))}</button>`;
      }).join("")}</div>`;
    }).join("");
    container.innerHTML = `${seatMarkup}<div class="seat-legend"><span><i class="legend-dot"></i>Available</span><span><i class="legend-dot selected"></i>Your seat</span><span><i class="legend-dot booked"></i>Booked</span></div>`;
  };

  const openResalePayment = async transaction => {
    let paymentConfig;
    try {
      paymentConfig = await api("/api/payment-config");
    } catch (error) {
      toast(error.message, "error");
      return;
    }
    const rawQrImage = String(paymentConfig.qrImage || "").trim();
    const baseUrl = String(window.CinemaAPI.baseUrl || "").replace(/\/$/, "");
    paymentConfig.qrImage = rawQrImage && !/^(?:data:|blob:|https?:\/\/|assets\/)/i.test(rawQrImage) && baseUrl
      ? `${baseUrl}/${rawQrImage.replace(/^\/+/, "")}`
      : rawQrImage;
    const transactionId = transaction.transactionId || transaction.id;
    openModal(`<div class="resale-payment-modal">
      <div class="eyebrow">Resale purchase request</div>
      <h2>${escapeHtml(transaction.movieTitle || "Ticket")}</h2>
      <p>${escapeHtml(transaction.cinemaName || "")} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(resaleText("seat"))} ${escapeHtml(transaction.seatLabel || "")}</p>
      <div class="resale-calculation"><span>${escapeHtml(resaleText("resalePrice"))}</span><strong>$${Number(transaction.amount || transaction.resalePrice).toFixed(2)}</strong><span>${escapeHtml(resaleText("sellerPayout"))}</span><strong>$${Number(transaction.sellerPayout).toFixed(2)}</strong></div>
      <p class="table-subtext">${escapeHtml(resaleText("simulatedPayment"))}</p>
      <div class="payment-qr">${paymentConfig.qrImage ? `<button id="resalePaymentQr" class="payment-qr-zoom" type="button" aria-label="${escapeHtml(t("scanToPay"))}"><img src="${escapeHtml(paymentConfig.qrImage)}" alt="Cinema payment QR code"></button>` : `<div class="empty-state"><h3>${escapeHtml(t("noQrConfigured"))}</h3></div>`}</div>
      <div class="resale-seat-preview"><h3>Your assigned seat</h3><div id="resalePaymentSeatMap" class="seat-layout"></div></div>
      <ol class="payment-instructions"><li>${escapeHtml(t("scanToPay"))}</li><li>Pay exactly <strong>$${Number(transaction.amount || transaction.resalePrice).toFixed(2)}</strong> using the cinema/admin QR.</li><li>${escapeHtml(t("uploadPaymentReceipt"))}.</li></ol>
      <div class="form-field"><label for="resalePaymentReceipt">${escapeHtml(t("uploadPaymentReceipt"))}</label><input id="resalePaymentReceipt" type="file" accept="image/png,image/jpeg,image/webp"></div>
      <div id="resalePaymentPreview" class="payment-preview"></div>
      <button class="button primary full" id="submitResalePayment" disabled>${escapeHtml(resaleText("submitReceipt"))}</button>
      <p class="table-subtext">${escapeHtml(resaleText("resumePaymentHelp"))}</p>
    </div>`);
    const fileInput = document.getElementById("resalePaymentReceipt");
    const preview = document.getElementById("resalePaymentPreview");
    const submit = document.getElementById("submitResalePayment");
    let selectedFile = null;
    let previewUrl = "";
    renderResaleSeatMap("resalePaymentSeatMap", transaction.showtimeId, transaction.seatLabel);
    document.getElementById("resalePaymentQr")?.addEventListener("click", () => {
      openModal(`<img class="payment-lightbox-image" src="${escapeHtml(paymentConfig.qrImage)}" alt="Cinema payment QR code">`);
    });
    fileInput.addEventListener("change", () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
      selectedFile = null;
      preview.innerHTML = "";
      submit.disabled = true;
      const file = fileInput.files[0];
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        toast(t("invalidImageFormat"), "error");
        fileInput.value = "";
        return;
      }
      selectedFile = file;
      previewUrl = URL.createObjectURL(file);
      preview.innerHTML = `<img src="${previewUrl}" alt="Payment receipt preview">`;
      submit.disabled = false;
    });
    submit.addEventListener("click", async () => {
      if (!selectedFile) return;
      submit.disabled = true;
      const formData = new FormData();
      formData.append("screenshot", selectedFile);
      try {
        await request(`/api/resale/transactions/${encodeURIComponent(transactionId)}/payment-screenshot`, {
          method: "POST",
          body: formData
        });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        openModal(`<div class="empty-state payment-success"><div class="empty-icon">✓</div><h2>${escapeHtml(resaleText("requestSubmitted"))}</h2><p>${escapeHtml(resaleText("requestSubmittedHelp"))}</p><button class="button primary" id="viewResaleRequest">View request status</button></div>`);
        document.getElementById("viewResaleRequest").addEventListener("click", () => {
          closeModal();
          location.hash = "#/resale/sell";
        });
      } catch (error) {
        toast(resaleError(error), "error");
        submit.disabled = false;
      }
    });
  };
  const modeBadge = () => useLocalResale
    ? `<span class="resale-mode-badge">${escapeHtml(resaleText("localMode"))}</span>`
    : "";
  const fallbackMessage = () => backendFallback
    ? `<p class="resale-backend-fallback" role="status">${escapeHtml(resaleText("localFallback"))}</p>`
    : "";
  const showFallbackNotice = () => {
    const heading = document.querySelector(".resale-page .section-heading > div");
    if (!heading) return;
    if (!heading.querySelector(".resale-mode-badge")) {
      heading.insertAdjacentHTML("afterbegin", modeBadge());
    }
    if (!heading.querySelector(".resale-backend-fallback")) {
      heading.insertAdjacentHTML("beforeend", fallbackMessage());
    }
  };

  if (mode === "sell") {
    if (!(await requireAuth())) return;
    let tickets;
    let listings;
    let sellerTransactions;
    let buyerTransactions;
    try {
      [tickets, listings, sellerTransactions, buyerTransactions] = await Promise.all([
        request("/api/resale/tickets"),
        request("/api/resale/my-listings"),
        request("/api/resale/transactions/seller"),
        request("/api/resale/transactions/buyer")
      ]);
    } catch (error) {
      if (useLocalResale) {
        try {
          [tickets, listings, sellerTransactions, buyerTransactions] = await Promise.all([
            request("/api/resale/tickets"),
            request("/api/resale/my-listings"),
            request("/api/resale/transactions/seller"),
            request("/api/resale/transactions/buyer")
          ]);
        } catch (localError) {
          app.innerHTML = `<div class="page"><section class="panel resale-unavailable"><h1>${escapeHtml(resaleText("sellerCenter"))} unavailable</h1><p>${escapeHtml(resaleError(localError))}</p><a class="button ghost" href="#/resale">${escapeHtml(resaleText("backMarketplace"))}</a></section></div>`;
          return;
        }
      } else {
        app.innerHTML = `<div class="page"><section class="panel resale-unavailable"><h1>${escapeHtml(resaleText("sellerCenter"))} unavailable</h1><p>${escapeHtml(resaleError(error))}</p><a class="button ghost" href="#/resale">${escapeHtml(resaleText("backMarketplace"))}</a></section></div>`;
        return;
      }
    }
    app.innerHTML = `<div class="page resale-page">
      <div class="section-heading"><div>${modeBadge()}<div class="eyebrow">${escapeHtml(resaleText("sellerCenter"))}</div><h1>${escapeHtml(resaleText("sellUnused"))}</h1><p class="resale-subtitle">${escapeHtml(resaleText("eligibleSubtitle"))}</p>${fallbackMessage()}</div><a class="button ghost" href="#/resale">${escapeHtml(resaleText("browseMarketplace"))}</a></div>
      <div class="resale-seller-grid">
        <section class="panel resale-sell-panel">
          <h2>${escapeHtml(resaleText("createListing"))}</h2>
          ${tickets.length ? `<div class="form-field"><label for="resaleTicket">${escapeHtml(resaleText("chooseTicket"))}</label><select class="form-control" id="resaleTicket">${tickets.map(ticket => `<option value="${escapeHtml(ticket.id)}">${escapeHtml(ticket.movieTitle)} · ${escapeHtml(ticket.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(resaleText("seat"))} ${escapeHtml(ticket.seatLabel)}</option>`).join("")}</select></div>
            <div id="resaleTicketPreview"></div>
            <div class="form-field"><label for="resalePrice">${escapeHtml(resaleText("resalePrice"))}</label><input id="resalePrice" type="number" min="0.01" step="0.01" placeholder="12.00" inputmode="decimal"></div>
            <div class="resale-calculation" id="resaleCalculation"><strong>${escapeHtml(resaleText("pricePreview"))}</strong><span>${escapeHtml(resaleText("enterPrice"))}</span></div>
            <div class="form-field"><label for="resalePayoutQr">${escapeHtml(resaleText("payoutQrLabel"))}</label><input id="resalePayoutQr" type="file" accept="image/png,image/jpeg,image/webp" required><small class="table-subtext">${escapeHtml(resaleText("payoutQrHelp"))}</small></div>
            <button class="button primary full" id="publishResale" disabled>${escapeHtml(resaleText("publishListing"))}</button>
            <p class="table-subtext">${escapeHtml(resaleText("schoolSimulation"))}</p>`
          : `<div class="empty-state"><h3>${escapeHtml(resaleText("noEligibleTickets"))}</h3><p>${escapeHtml(resaleText("eligibleHelp"))}</p><a class="button ghost" href="#/profile">${escapeHtml(resaleText("viewMyTickets"))}</a></div>`}
        </section>
        <section class="panel"><div class="resale-section-heading"><div><div class="eyebrow">${escapeHtml(resaleText("yourListings"))}</div><h2>${escapeHtml(resaleText("manageListings"))}</h2></div></div>
          ${listings.length ? `<div class="resale-listings">${listings.map(listing => `<article class="resale-owned-listing"><img src="${escapeHtml(listing.poster || "assets/images/movies/movie-placeholder.svg")}" alt="" onerror="this.src='assets/images/movies/movie-placeholder.svg'"><div><strong>${escapeHtml(listing.movieTitle)}</strong><span>${escapeHtml(listing.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(listing.seatLabel)}</span><span class="status-tag ${listing.status === "sold" ? "success-tag" : listing.status === "cancelled" ? "danger-tag" : "pending-tag"}">${escapeHtml(listing.status === "available" ? resaleText("listedForResale") : ["pending_payment", "pending_verification", "pending_seller_payout"].includes(listing.status) ? resaleText("resalePending") : resaleText(listing.status))}</span></div><div class="resale-owned-price"><strong>$${Number(listing.resalePrice).toFixed(2)}</strong>${listing.status === "available" ? `<button class="button ghost" data-edit-resale="${escapeHtml(listing.id)}">Edit price</button><button class="button danger" data-cancel-resale="${escapeHtml(listing.id)}">${escapeHtml(resaleText("cancelListing"))}</button>` : ""}</div></article>`).join("")}</div>` : `<p class="muted">${escapeHtml(resaleText("noListings"))}</p>`}
        </section>
      </div>
      <div class="resale-seller-grid resale-transactions">
        <section class="panel"><div class="eyebrow">${escapeHtml(resaleText("sellerHistory"))}</div><h2>${escapeHtml(resaleText("salesPayouts"))}</h2>${sellerTransactions.length ? `<div class="resale-history-list">${sellerTransactions.map(transaction => `<article><div><strong>${escapeHtml(transaction.movieTitle)}</strong><span>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)} · ${new Date(transaction.createdAt).toLocaleString()}</span><span class="status-tag ${transaction.status === "completed" ? "success-tag" : "pending-tag"}">${escapeHtml(resaleText(transaction.status))}</span></div><div><span>${escapeHtml(resaleText("resalePrice"))} $${Number(transaction.amount).toFixed(2)} · ${escapeHtml(resaleText("cinemaCommission"))} $${Number(transaction.commission).toFixed(2)}</span><strong>${escapeHtml(resaleText("sellerPayout"))} $${Number(transaction.sellerPayout).toFixed(2)}</strong></div></article>`).join("")}</div>` : `<p class="muted">${escapeHtml(resaleText("noSales"))}</p>`}</section>
        <section class="panel"><div class="eyebrow">${escapeHtml(resaleText("buyerHistory"))}</div><h2>${escapeHtml(resaleText("purchasedTickets"))}</h2>${buyerTransactions.length ? `<div class="resale-history-list">${buyerTransactions.map(transaction => `<article><div><strong>${escapeHtml(transaction.movieTitle)}</strong><span>${escapeHtml(transaction.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)}</span><span class="status-tag ${transaction.status === "completed" ? "success-tag" : transaction.status === "payment_rejected" ? "danger-tag" : "pending-tag"}">${escapeHtml(resaleText(transaction.status))}</span>${transaction.rejectionReason ? `<small class="table-subtext">Admin note: ${escapeHtml(transaction.rejectionReason)}</small>` : ""}</div><div><strong>$${Number(transaction.amount).toFixed(2)}</strong>${["pending_payment", "payment_rejected"].includes(transaction.status) ? `<button class="button primary" type="button" data-continue-resale-payment="${escapeHtml(transaction.id)}">${escapeHtml(resaleText("continuePayment"))}</button>` : ""}</div></article>`).join("")}</div>` : `<p class="muted">${escapeHtml(resaleText("purchaseHistory"))}</p>`}</section>
      </div>
    </div>`;

    if (!useLocalResale) {
      document.getElementById("resalePayoutQr")?.closest(".form-field")?.remove();
      document.getElementById("publishResale")?.insertAdjacentHTML("beforebegin", `<p class="resale-backend-note">The connected backend uses simulated transfers and does not collect or transfer real money. No payout QR is needed.</p>`);
    }

    if (tickets.length) {
      const ticketSelect = document.getElementById("resaleTicket");
      const priceInput = document.getElementById("resalePrice");
      const preview = document.getElementById("resaleTicketPreview");
      const calculation = document.getElementById("resaleCalculation");
      const publishButton = document.getElementById("publishResale");
      const payoutQrInput = document.getElementById("resalePayoutQr");
      const renderPreview = () => {
        const ticket = tickets.find(item => item.id === ticketSelect.value);
        preview.innerHTML = ticket ? `<article class="resale-ticket-preview"><img src="${escapeHtml(ticket.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(ticket.movieTitle)} poster" onerror="this.src='assets/images/movies/movie-placeholder.svg'"><div><strong>${escapeHtml(ticket.movieTitle)}</strong><span>${escapeHtml(ticket.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showTime, state.language) || t("invalidShowtimeData"))}</span><span>${escapeHtml(resaleText("seat"))} ${escapeHtml(ticket.seatLabel)} · ${escapeHtml(resaleText("originalPrice"))} $${Number(ticket.originalPrice).toFixed(2)}</span></div></article>` : "";
        const amount = Number(priceInput.value);
        if (!Number.isFinite(amount) || amount <= 0 || !/^\d+(?:\.\d{1,2})?$/.test(priceInput.value.trim())) {
          calculation.innerHTML = `<strong>${escapeHtml(resaleText("pricePreview"))}</strong><span>${escapeHtml(resaleText("enterPrice"))}</span>`;
          publishButton.disabled = true;
          return;
        }
        const cents = Math.round(amount * 100);
        const commission = Math.round(cents * 5 / 100);
        calculation.innerHTML = `<strong>${escapeHtml(resaleText("pricePreview"))}</strong><span>${escapeHtml(resaleText("resalePrice"))}: $${(cents / 100).toFixed(2)}</span><span>${escapeHtml(resaleText("cinemaCommission"))} (5%): $${(commission / 100).toFixed(2)}</span><span>${escapeHtml(resaleText("sellerPayout"))} (95%): $${((cents - commission) / 100).toFixed(2)}</span>`;
        publishButton.disabled = useLocalResale && !payoutQrInput?.files[0];
      };
      ticketSelect.addEventListener("change", renderPreview);
      priceInput.addEventListener("input", renderPreview);
      payoutQrInput?.addEventListener("change", () => {
        const file = payoutQrInput.files[0];
        if (file && (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
          toast(t("invalidImageFormat"), "error");
          payoutQrInput.value = "";
        }
        renderPreview();
      });
      renderPreview();
      publishButton.addEventListener("click", async () => {
        if (!confirm(resaleText("confirmListing"))) return;
        publishButton.disabled = true;
        try {
          const formData = new FormData();
          formData.append("ticketId", ticketSelect.value);
          formData.append("price", priceInput.value.trim());
          if (payoutQrInput?.files[0]) formData.append("payoutQr", payoutQrInput.files[0]);
          await request("/api/resale/listings", { method: "POST", body: formData });
          toast(resaleText("listingPublished"));
          resaleRoute("sell");
        } catch (error) {
          toast(resaleError(error), "error");
          publishButton.disabled = false;
        }
      });
    }

    document.querySelectorAll("[data-continue-resale-payment]").forEach(button => button.addEventListener("click", () => {
      const transaction = buyerTransactions.find(item => item.id === button.dataset.continueResalePayment);
      if (transaction) openResalePayment(transaction);
    }));
    document.querySelectorAll("[data-cancel-resale]").forEach(button => button.addEventListener("click", async () => {
      if (!confirm(resaleText("confirmCancel"))) return;
      try {
        await request(`/api/resale/listings/${encodeURIComponent(button.dataset.cancelResale)}/cancel`, { method: "POST", body: "{}" });
        toast(resaleText("listingCancelled"));
        resaleRoute("sell");
      } catch (error) { toast(resaleError(error), "error"); }
    }));
    document.querySelectorAll("[data-edit-resale]").forEach(button => button.addEventListener("click", () => {
      const listing = listings.find(item => String(item.id) === button.dataset.editResale);
      if (!listing) return;
      openModal(`<form id="editResalePriceForm"><h2>Update resale price</h2><p>${escapeHtml(listing.movieTitle)} · ${escapeHtml(listing.seatLabel)}</p><div class="form-field"><label for="editResalePrice">New price</label><input id="editResalePrice" type="number" min="0.01" step="0.01" value="${Number(listing.resalePrice).toFixed(2)}" required></div><p class="table-subtext">You can change the price while nobody has requested to buy this ticket.</p><button class="button primary full" type="submit">Save price</button></form>`);
      document.getElementById("editResalePriceForm").addEventListener("submit", async event => {
        event.preventDefault();
        const saveButton = event.currentTarget.querySelector('[type="submit"]');
        saveButton.disabled = true;
        try {
          await request(`/api/resale/listings/${encodeURIComponent(listing.id)}/price`, { method: "PATCH", body: JSON.stringify({ price: document.getElementById("editResalePrice").value.trim() }) });
          closeModal();
          toast("Resale price updated.");
          await resaleRoute("sell");
        } catch (error) {
          toast(resaleError(error), "error");
          saveButton.disabled = false;
        }
      });
    }));
    return;
  }

  let movies = state.movies;
  let cinemas = state.siteSettings.branches;
  if (!useLocalResale) {
    try {
      [movies, cinemas] = await Promise.all([api("/api/movies"), api("/api/cinemas")]);
    } catch (error) {
      if (window.CinemaAPI.liveServerBackend &&
        /Cannot connect to the Express backend|database (?:is )?(?:unavailable|not configured)|resale backend (?:is )?unavailable|connection (?:refused|failed)/i.test(error.message)) {
        useLocalResale = true;
        backendFallback = true;
        toast(resaleText("localFallback"), "error");
        showFallbackNotice();
      } else {
        app.innerHTML = `<div class="page"><section class="panel resale-unavailable"><h1>${escapeHtml(resaleText("marketUnavailable"))}</h1><p>${escapeHtml(resaleError(error))}</p></section></div>`;
        return;
      }
    }
  }
  app.innerHTML = `<div class="page resale-page">
    <header class="section-heading resale-heading"><div>${modeBadge()}<div class="eyebrow">Mythic Cinema marketplace</div><h1>${escapeHtml(resaleText("marketplace"))}</h1><p class="resale-subtitle">${escapeHtml(resaleText("marketplaceSubtitle"))}</p>${fallbackMessage()}</div><a class="button primary" href="#/resale/sell">${escapeHtml(resaleText("sellTicket"))}</a></header>
    <section class="resale-discovery" aria-label="Find resale tickets">
      <div class="resale-filter-bar">
        <label class="resale-search"><span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.2 4.2"/></svg></span><input id="resaleSearch" type="search" aria-label="${escapeHtml(resaleText("searchPlaceholder"))}" placeholder="${escapeHtml(resaleText("searchPlaceholder"))}"></label>
        <label class="resale-filter-control"><span>Branch</span><select id="resaleCinema" class="filter-select"><option value="">${escapeHtml(resaleText("allBranches"))}</option>${cinemas.map(cinema => `<option value="${escapeHtml(cinema.id)}">${escapeHtml(cinema.name)}</option>`).join("")}</select></label>
        <label class="resale-filter-control"><span>Movie</span><select id="resaleMovie" class="filter-select"><option value="">${escapeHtml(resaleText("allMovies"))}</option>${movies.map(movie => `<option value="${escapeHtml(movie.id)}">${escapeHtml(getMovieText(movie, "title"))}</option>`).join("")}</select></label>
        <label class="resale-filter-control"><span>${escapeHtml(resaleText("minPrice"))}</span><input id="resaleMinPrice" class="filter-select" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="$0.00" aria-label="${escapeHtml(resaleText("minPrice"))}"></label>
        <label class="resale-filter-control"><span>${escapeHtml(resaleText("maxPrice"))}</span><input id="resaleMaxPrice" class="filter-select" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="$0.00" aria-label="${escapeHtml(resaleText("maxPrice"))}"></label>
        <label class="resale-filter-control"><span>Sort by</span><select id="resaleSort" class="filter-select"><option value="newest">${escapeHtml(resaleText("newest"))}</option><option value="price">${escapeHtml(resaleText("lowestPrice"))}</option></select></label>
        <button id="resaleClearFilters" class="button ghost resale-clear-filters" type="button">Clear filters</button>
      </div>
    </section>
    <div class="resale-policy"><span class="resale-policy-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16v4a2 2 0 0 0 0 4v2H4v-2a2 2 0 0 0 0-4V7Z"/><path d="M9 7v10m6-10v2m0 3v2"/></svg></span><div><strong>${escapeHtml(resaleText("transparentSplit"))}</strong><span>${escapeHtml(resaleText("commissionPolicy"))}</span><small>${escapeHtml(resaleText("schoolSimulation"))}</small></div></div>
    <div class="resale-results-heading"><h2>Available tickets</h2><span id="resaleResultCount" aria-live="polite"></span></div>
    <div id="resaleResults" class="resale-market-grid" aria-live="polite"></div>
  </div>`;

  let renderRequestId = 0;
  const renderListings = async () => {
    const currentRequestId = ++renderRequestId;
    const results = document.getElementById("resaleResults");
    if (!results) return;
    const params = new URLSearchParams();
    const values = {
      search: document.getElementById("resaleSearch").value.trim(),
      cinemaId: document.getElementById("resaleCinema").value,
      movieId: document.getElementById("resaleMovie").value,
      minPrice: document.getElementById("resaleMinPrice").value,
      maxPrice: document.getElementById("resaleMaxPrice").value,
      sort: document.getElementById("resaleSort").value
    };
    Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
    results.innerHTML = `<div class="empty-state"><p>${escapeHtml(resaleText("loading"))}</p></div>`;
    try {
      const listings = await request(`/api/resale/listings?${params.toString()}`);
      if (!results.isConnected || currentRequestId !== renderRequestId) return;
      const resultCount = document.getElementById("resaleResultCount");
      if (resultCount) resultCount.textContent = `${listings.length} ${listings.length === 1 ? "ticket" : "tickets"}`;
      results.innerHTML = listings.length ? listings.map(listing => `<article class="resale-market-card">
        <a class="resale-poster" href="#/movie/${encodeURIComponent(listing.movieId || "")}"><img src="${escapeHtml(listing.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(listing.movieTitle)} poster" onerror="this.src='assets/images/movies/movie-placeholder.svg'"></a>
        <div class="resale-market-card-body"><div class="resale-available-tag">${escapeHtml(resaleText(listing.status))}</div><h2>${escapeHtml(listing.movieTitle)}</h2>
          <p>${escapeHtml(listing.cinemaName)} (${escapeHtml(listing.cinemaId)})</p><p>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))}</p><p>${escapeHtml(resaleText("seat"))} ${escapeHtml(listing.seatLabel)}</p>
          <div class="resale-price-row"><span>${escapeHtml(resaleText("originalPriceShort"))} $${Number(listing.originalPrice).toFixed(2)}</span><strong>$${Number(listing.resalePrice).toFixed(2)}</strong></div>
          <div class="resale-seller">${escapeHtml(resaleText("seller"))}: ${escapeHtml(listing.sellerName || "Cinema-goer")}</div>
          <button class="button primary full" data-resale-details="${escapeHtml(listing.id)}">${escapeHtml(resaleText("details"))}</button>
        </div></article>`).join("") : `<div class="empty-state resale-empty"><div class="empty-icon">⌕</div><h3>${escapeHtml(resaleText("noMatches"))}</h3><p>${escapeHtml(resaleText("tryFilters"))}</p></div>`;
      results.querySelectorAll("[data-resale-details]").forEach(button => button.addEventListener("click", () => openResaleDetails(button.dataset.resaleDetails)));
    } catch (error) {
      if (!results.isConnected || currentRequestId !== renderRequestId) return;
      results.innerHTML = `<div class="empty-state resale-empty"><div class="empty-icon">!</div><h3>${escapeHtml(resaleText("marketUnavailable"))}</h3><p>${escapeHtml(resaleError(error))}</p></div>`;
    }
  };

  async function openResaleDetails(listingId) {
    try {
      const listing = await request(`/api/resale/listings/${encodeURIComponent(listingId)}`);
      const cents = Math.round(Number(listing.resalePrice) * 100);
      const commission = Math.round(cents * 5 / 100);
      const resolvedShowtimeId = Number(listing.showtimeId) || state.adminShowtimes.find(show =>
        String(show.movieId) === String(listing.movieId) &&
        String(show.cinemaId) === String(listing.cinemaId) &&
        String(show.date) === String(listing.showDate) &&
        String(show.time) === String(listing.showTime)
      )?.id;
      const isAvailable = listing.status === "available";
      const isOwnListing = String(listing.sellerId) === String(state.user?.id);
      const action = isAvailable && !isOwnListing
        ? `<button class="button primary resale-detail-action" id="startResalePurchase">${escapeHtml(resaleText("buyTicket"))}<span aria-hidden="true">→</span></button>`
        : isAvailable
          ? `<span class="status-tag resale-detail-status">${escapeHtml(resaleText("yourListings"))}</span>`
          : `<span class="status-tag resale-detail-status">${escapeHtml(resaleText(listing.status))}</span>`;
      openModal(`<div class="resale-detail-modal">
        <section class="resale-detail-hero">
          <img src="${escapeHtml(listing.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(listing.movieTitle)} poster" onerror="this.src='assets/images/movies/movie-placeholder.svg'">
          <div class="resale-detail-hero-shade"></div>
          <div class="resale-detail-hero-copy">
            <span class="resale-detail-kicker">${escapeHtml(resaleText("details"))} · ${escapeHtml(resaleText(listing.status))}</span>
            <h2>${escapeHtml(listing.movieTitle)}</h2>
            <span class="resale-detail-seat-chip">${escapeHtml(resaleText("seat"))} ${escapeHtml(listing.seatLabel)}</span>
          </div>
        </section>
        <section class="resale-detail-content">
          <header class="resale-detail-heading">
            <span class="resale-detail-kicker">Ticket resale</span>
            <h2>Review your ticket</h2>
            <p>Check the movie, showtime, seat, and final price before sending your purchase request.</p>
          </header>
          <div class="resale-detail-facts">
            <div><span>${escapeHtml(resaleText("cinema"))}</span><strong>${escapeHtml(listing.cinemaName)} (${escapeHtml(listing.cinemaId)})</strong></div>
            <div><span>${escapeHtml(resaleText("showtime"))}</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))}</strong></div>
            <div><span>${escapeHtml(resaleText("seat"))}</span><strong>${escapeHtml(listing.seatLabel)}</strong></div>
            <div><span>${escapeHtml(resaleText("seller"))}</span><strong>${escapeHtml(listing.sellerName || "Cinema-goer")}</strong></div>
          </div>
          <div class="resale-detail-price-card">
            <div class="resale-detail-price-top">
              <div><span>Resale price</span><strong>$${Number(listing.resalePrice).toFixed(2)}</strong></div>
              <span class="resale-detail-original">Originally $${Number(listing.originalPrice).toFixed(2)}</span>
            </div>
            <div class="resale-detail-split">
              <span>${escapeHtml(resaleText("cinemaCommission"))} (5%) <strong>$${(commission / 100).toFixed(2)}</strong></span>
              <span>${escapeHtml(resaleText("sellerPayout"))} (95%) <strong>$${((cents - commission) / 100).toFixed(2)}</strong></span>
            </div>
          </div>
          <div class="resale-seat-preview">
            <div class="resale-seat-preview-head"><div><span>Seat location</span><h3>Your assigned seat</h3></div><strong>${escapeHtml(listing.seatLabel)}</strong></div>
            <div id="resaleDetailsSeatMap" class="seat-layout"></div>
          </div>
          <p class="resale-detail-demo-note">${escapeHtml(resaleText("simulatedPayment"))}</p>
          <footer class="resale-detail-footer">
            <div><span>Secure purchase flow</span><small>Review payment details after your request.</small></div>
            ${action}
          </footer>
        </section>
      </div>`);
      renderResaleSeatMap("resaleDetailsSeatMap", resolvedShowtimeId, listing.seatLabel);
      document.getElementById("startResalePurchase")?.addEventListener("click", async () => {
        if (!(await requireAuth())) return;
        const button = document.getElementById("startResalePurchase");
        button.disabled = true;
        try {
          const transaction = await request(`/api/resale/listings/${encodeURIComponent(listing.id)}/purchase`, {
            method: "POST",
            body: "{}"
          });
          await renderListings();
          closeModal();
          await openResalePayment(transaction);
        } catch (error) {
          toast(resaleError(error), "error");
          button.disabled = false;
        }
      });
    } catch (error) { toast(resaleError(error), "error"); }
  }

  ["resaleSearch","resaleCinema","resaleMovie","resaleMinPrice","resaleMaxPrice","resaleSort"].forEach(id => {
    document.getElementById(id).addEventListener(id === "resaleSearch" ? "input" : "change", renderListings);
  });
  document.getElementById("resaleClearFilters").addEventListener("click", () => {
    ["resaleSearch", "resaleCinema", "resaleMovie", "resaleMinPrice", "resaleMaxPrice"].forEach(id => { document.getElementById(id).value = ""; });
    document.getElementById("resaleSort").value = "newest";
    renderListings();
  });
  renderListings();
}
