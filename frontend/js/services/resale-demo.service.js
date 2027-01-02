window.ResaleDemoService = (() => {
  const STORAGE_KEY = "mc_resale_demo";

  function readStore() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return { version: 1, tickets: [], listings: [], transactions: [], ownershipHistory: [] };
    const store = JSON.parse(saved);
    if (!store || store.version !== 1 || !Array.isArray(store.tickets) ||
      !Array.isArray(store.listings) || !Array.isArray(store.transactions)) {
      throw new Error("Local resale data is invalid. Clear the resale demo data and try again.");
    }
    if (!Array.isArray(store.ownershipHistory)) store.ownershipHistory = [];
    return store;
  }

  function writeStore(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }

  function notifyAdmin(title, message) {
    const notifications = JSON.parse(localStorage.getItem("mc_admin_notifications") || "[]");
    notifications.unshift({
      id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      message,
      type: "resale",
      isRead: false,
      createdAt: new Date().toISOString()
    });
    localStorage.setItem("mc_admin_notifications", JSON.stringify(notifications.slice(0, 100)));
    if (typeof state !== "undefined") state.adminNotifications = JSON.parse(localStorage.getItem("mc_admin_notifications") || "[]");
  }

  function parseMoneyCents(value) {
    const text = String(value ?? "").trim();
    const match = /^(0|[1-9]\d{0,7})(?:\.(\d{1,2}))?$/.exec(text);
    if (!match) throw new Error("Enter a valid price with at most two decimal places.");
    const cents = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0") || 0);
    if (!Number.isSafeInteger(cents) || cents <= 0) {
      throw new Error("The resale price must be greater than zero.");
    }
    return cents;
  }

  function calculatePayout(cents) {
    const commissionCents = Math.round(cents * 5 / 100);
    return { commissionCents, sellerPayoutCents: cents - commissionCents };
  }

  function money(cents) {
    return (cents / 100).toFixed(2);
  }

  function isUpcoming(ticket, now = Date.now()) {
    const showtime = new Date(`${ticket.showDate}T${ticket.showTime}`);
    return Number.isFinite(showtime.getTime()) && showtime.getTime() > now;
  }

  function newId(prefix) {
    const random = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}-${random}`;
  }

  function syncTickets(store, context) {
    const knownIds = new Set(store.tickets.map(ticket => ticket.id));
    const bookings = new Map(context.bookings.map(booking => [booking.code, booking]));
    store.tickets.forEach(ticket => {
      const booking = bookings.get(ticket.bookingCode);
      if (!booking || !Array.isArray(booking.seats) || !booking.seats.includes(ticket.seatLabel)) {
        ticket.status = "Ticket Invalid";
      } else {
        ticket.status = booking.status;
      }
    });
    context.bookings.forEach(booking => {
      if (booking.status !== "Ticket Issued" || !booking.userId || !booking.code || !Array.isArray(booking.seats)) return;
      const movie = context.movies.find(item => String(item.id) === String(booking.movieId));
      const cinema = context.cinemas.find(item => String(item.id) === String(booking.cinemaId));
      booking.seats.forEach(seat => {
        const id = `${booking.code}-${seat}`;
        if (knownIds.has(id)) return;
        const totalCents = Math.round(Number(booking.total) * 100);
        store.tickets.push({
          id,
          bookingCode: booking.code,
          ownerId: String(booking.userId),
          status: "Ticket Issued",
          movieId: String(booking.movieId),
          movieTitle: movie?.title || "",
          poster: movie?.poster || "",
          cinemaId: String(booking.cinemaId),
          cinemaName: cinema?.name || "",
          showtimeId: Number(booking.showtimeId),
          showDate: booking.date,
          showTime: booking.time,
          seatLabel: String(seat),
          originalPriceCents: Number.isSafeInteger(totalCents) && totalCents > 0
            ? Math.round(totalCents / booking.seats.length)
            : 0
        });
        knownIds.add(id);
      });
    });
    store.listings.forEach(listing => {
      const ticket = store.tickets.find(item => item.id === listing.ticketId);
      const transaction = store.transactions.find(item => item.id === listing.transactionId);
      if (listing.status === "pending_payment" &&
        (!transaction || transaction.status === "pending_payment")) {
        listing.status = "available";
        listing.updatedAt = new Date().toISOString();
        delete listing.buyerId;
        delete listing.transactionId;
      }
      if (listing.status === "available" &&
        (!listing.payoutQrKey || !ticket || ticket.status !== "Ticket Issued" || !isUpcoming(ticket))) {
        listing.status = "cancelled";
        listing.updatedAt = new Date().toISOString();
      }
    });
    writeStore(store);
    return store;
  }

  function requireUser(user) {
    if (!user?.id) throw new Error("Please sign in to use ticket resale.");
  }

  function getEligibleTickets(user, context) {
    requireUser(user);
    const store = syncTickets(readStore(), context);
    const activeTicketIds = new Set(store.listings
      .filter(listing => ["available", "pending_payment", "pending_verification", "pending_seller_payout"].includes(listing.status))
      .map(listing => listing.ticketId));
    return store.tickets
      .filter(ticket => String(ticket.ownerId) === String(user.id) &&
        ticket.status === "Ticket Issued" && isUpcoming(ticket) &&
        !activeTicketIds.has(ticket.id) && ticket.movieTitle && ticket.cinemaName &&
        ticket.showDate && ticket.showTime && ticket.seatLabel && ticket.originalPriceCents > 0)
      .map(ticket => ({
        ...ticket,
        originalPrice: money(ticket.originalPriceCents)
      }));
  }

  function getListings(filters = {}, context) {
    const store = syncTickets(readStore(), context);
    const search = String(filters.search || "").toLowerCase();
    const minPrice = filters.minPrice ? parseMoneyCents(filters.minPrice) : null;
    const maxPrice = filters.maxPrice ? parseMoneyCents(filters.maxPrice) : null;
    let listings = store.listings.filter(listing => {
      const ticket = store.tickets.find(item => item.id === listing.ticketId);
      if (listing.status !== "available" || !ticket ||
        ticket.ownerId !== listing.sellerId || ticket.status !== "Ticket Issued" || !isUpcoming(ticket)) return false;
      if (filters.cinemaId && ticket.cinemaId !== String(filters.cinemaId)) return false;
      if (filters.movieId && ticket.movieId !== String(filters.movieId)) return false;
      if (search && !`${ticket.movieTitle} ${ticket.cinemaName}`.toLowerCase().includes(search)) return false;
      if (minPrice !== null && listing.priceCents < minPrice) return false;
      if (maxPrice !== null && listing.priceCents > maxPrice) return false;
      return true;
    }).map(listing => listingView(listing, store.tickets.find(item => item.id === listing.ticketId)));
    listings.sort(filters.sort === "price"
      ? (left, right) => left.priceCents - right.priceCents
      : (left, right) => right.createdAt.localeCompare(left.createdAt));
    return listings;
  }

  function listingView(listing, ticket, includePayoutQrKey = false) {
    const result = {
      ...ticket,
      ...listing,
      id: listing.id,
      ticketId: ticket.id,
      resalePrice: money(listing.priceCents),
      originalPrice: money(ticket.originalPriceCents)
    };
    if (!includePayoutQrKey) delete result.payoutQrKey;
    return result;
  }

  function getListing(listingId, context) {
    const store = syncTickets(readStore(), context);
    const listing = store.listings.find(item => item.id === listingId);
    const ticket = listing && store.tickets.find(item => item.id === listing.ticketId);
    if (!listing || !ticket) return null;
    return listingView(listing, ticket);
  }

  function getMyListings(user, context) {
    requireUser(user);
    const store = syncTickets(readStore(), context);
    return store.listings
      .filter(listing => listing.sellerId === String(user.id))
      .map(listing => {
        const ticket = store.tickets.find(item => item.id === listing.ticketId);
        return ticket ? listingView(listing, ticket) : null;
      });
  }

  function createListing(user, ticketId, price, payoutQrKey, context) {
    requireUser(user);
    const priceCents = parseMoneyCents(price);
    if (!payoutQrKey) throw new Error("Upload a payout QR code so the administrator can pay you if the ticket sells.");
    const store = syncTickets(readStore(), context);
    const ticket = store.tickets.find(item => item.id === String(ticketId));
    if (!ticket) throw new Error("Ticket not found.");
    if (ticket.ownerId !== String(user.id)) throw new Error("You can only list a ticket you currently own.");
    if (ticket.status !== "Ticket Issued" || !isUpcoming(ticket)) {
      throw new Error("This ticket is no longer eligible for resale.");
    }
    if (!ticket.movieTitle || !ticket.cinemaName || !ticket.showDate ||
      !ticket.showTime || !ticket.seatLabel || ticket.originalPriceCents <= 0) {
      throw new Error("This ticket is missing required resale information.");
    }
    if (store.listings.some(listing => listing.ticketId === ticket.id && listing.status === "available")) {
      throw new Error("This ticket already has an active resale listing.");
    }
    const listing = {
      id: newId("resale"),
      ticketId: ticket.id,
      sellerId: String(user.id),
      sellerName: user.name || "Cinema-goer",
      payoutQrKey,
      priceCents,
      status: "available",
      createdAt: new Date().toISOString()
    };
    store.listings.push(listing);
    writeStore(store);
    notifyAdmin("New resale listing", `${listing.sellerName} listed ${ticket.movieTitle} for $${money(priceCents)}.`);
    return getListing(listing.id, context);
  }

  function updateListingPrice(user, listingId, price, context) {
    requireUser(user);
    const priceCents = parseMoneyCents(price);
    const store = syncTickets(readStore(), context);
    const listing = store.listings.find(item => item.id === listingId);
    if (!listing) throw new Error("Resale listing not found.");
    if (listing.sellerId !== String(user.id)) throw new Error("You can only edit your own listing.");
    if (listing.status !== "available") throw new Error("Price can only be changed while the listing is available.");
    listing.priceCents = priceCents;
    listing.updatedAt = new Date().toISOString();
    writeStore(store);
    return getListing(listing.id, context);
  }

  function cancelListing(user, listingId, context) {
    requireUser(user);
    const store = syncTickets(readStore(), context);
    const listing = store.listings.find(item => item.id === listingId);
    if (!listing) throw new Error("Resale listing not found.");
    if (listing.sellerId !== String(user.id)) throw new Error("You can only cancel your own listing.");
    if (listing.status !== "available") throw new Error("Only an active listing can be cancelled.");
    listing.status = "cancelled";
    listing.updatedAt = new Date().toISOString();
    writeStore(store);
    return listing;
  }

  function adminCancelListing(listingId, context) {
    const store = syncTickets(readStore(), context);
    const listing = store.listings.find(item => item.id === listingId);
    if (!listing) throw new Error("Resale listing not found.");
    if (listing.status !== "available") throw new Error("Only an active listing can be cancelled.");
    listing.status = "cancelled";
    listing.updatedAt = new Date().toISOString();
    writeStore(store);
    return listing;
  }

  function requestPurchase(user, listingId, context) {
    requireUser(user);
    const store = syncTickets(readStore(), context);
    const listing = store.listings.find(item => item.id === listingId);
    if (!listing) throw new Error("Resale listing not found.");
    if (listing.status !== "available") throw new Error("This resale ticket has already been sold or is unavailable.");
    if (listing.sellerId === String(user.id)) throw new Error("You cannot purchase your own resale ticket.");
    if (!listing.payoutQrKey) throw new Error("The seller has not provided a payout QR code.");
    const ticket = store.tickets.find(item => item.id === listing.ticketId);
    if (!ticket || ticket.ownerId !== listing.sellerId || ticket.status !== "Ticket Issued" || !isUpcoming(ticket)) {
      throw new Error("Ticket ownership or availability has changed.");
    }
    const { commissionCents, sellerPayoutCents } = calculatePayout(listing.priceCents);
    const transaction = {
      id: newId("transaction"),
      listingId: listing.id,
      ticketId: ticket.id,
      sellerId: listing.sellerId,
      buyerId: String(user.id),
      sellerName: listing.sellerName,
      buyerName: user.name || "Cinema-goer",
      amount: money(listing.priceCents),
      commission: money(commissionCents),
      sellerPayout: money(sellerPayoutCents),
      createdAt: new Date().toISOString(),
      status: "pending_payment"
    };
    listing.updatedAt = transaction.createdAt;
    store.transactions.push(transaction);
    writeStore(store);
    return {
      ...ticket,
      ...transaction,
      id: transaction.id,
      transactionId: transaction.id,
      listingId: listing.id,
      ticketId: ticket.id,
      resalePrice: money(listing.priceCents),
      originalPrice: money(ticket.originalPriceCents)
    };
  }

  function submitBuyerPayment(user, transactionId, receiptImageKey, context) {
    requireUser(user);
    if (!receiptImageKey) throw new Error("A payment receipt is required.");
    const store = syncTickets(readStore(), context);
    const transaction = store.transactions.find(item => item.id === transactionId);
    if (!transaction) throw new Error("Resale payment request not found.");
    if (transaction.buyerId !== String(user.id)) throw new Error("You can only submit payment for your own request.");
    if (!["pending_payment", "payment_rejected"].includes(transaction.status)) throw new Error("This resale request is not awaiting payment.");
    const listing = store.listings.find(item => item.id === transaction.listingId);
    if (!listing || !["pending_payment", "available"].includes(listing.status)) throw new Error("This resale listing is no longer available.");
    transaction.paymentReceiptKey = receiptImageKey;
    transaction.paymentSubmittedAt = new Date().toISOString();
    transaction.status = "pending_verification";
    listing.status = "pending_verification";
    listing.buyerId = String(user.id);
    listing.transactionId = transaction.id;
    listing.updatedAt = transaction.paymentSubmittedAt;
    writeStore(store);
    notifyAdmin("Resale payment receipt submitted", `${transaction.buyerName} uploaded a receipt for ${transaction.amount}.`);
    return transaction;
  }

  function confirmBuyerPayment(transactionId, context) {
    const store = syncTickets(readStore(), context);
    const transaction = store.transactions.find(item => item.id === transactionId);
    if (!transaction) throw new Error("Resale payment request not found.");
    if (transaction.status !== "pending_verification" || !transaction.paymentReceiptKey) {
      throw new Error("This resale payment is not awaiting receipt verification.");
    }
    const listing = store.listings.find(item => item.id === transaction.listingId);
    if (!listing || listing.status !== "pending_verification") throw new Error("This resale listing is no longer available.");
    transaction.status = "pending_seller_payout";
    transaction.paymentVerifiedAt = new Date().toISOString();
    listing.status = "pending_seller_payout";
    listing.updatedAt = transaction.paymentVerifiedAt;
    writeStore(store);
    return transaction;
  }

  function rejectBuyerPayment(transactionId, reason, context) {
    const message = String(reason || "").trim();
    if (!message) throw new Error("Enter a reason for rejecting this payment.");
    const store = syncTickets(readStore(), context);
    const transaction = store.transactions.find(item => item.id === transactionId);
    if (!transaction) throw new Error("Resale payment request not found.");
    if (transaction.status !== "pending_verification") throw new Error("This resale payment is not awaiting verification.");
    const listing = store.listings.find(item => item.id === transaction.listingId);
    if (!listing || listing.status !== "pending_verification") throw new Error("This resale listing is no longer available.");
    transaction.status = "payment_rejected";
    transaction.rejectionReason = message;
    transaction.paymentRejectedAt = new Date().toISOString();
    listing.status = "available";
    listing.updatedAt = transaction.paymentRejectedAt;
    delete listing.buyerId;
    delete listing.transactionId;
    writeStore(store);
    return transaction;
  }

  function completeSellerPayout(transactionId, context) {
    const store = syncTickets(readStore(), context);
    const transaction = store.transactions.find(item => item.id === transactionId);
    if (!transaction) throw new Error("Resale payment request not found.");
    if (transaction.status !== "pending_seller_payout") {
      throw new Error("Verify the buyer's payment before confirming the seller payout.");
    }
    const listing = store.listings.find(item => item.id === transaction.listingId);
    const ticket = store.tickets.find(item => item.id === transaction.ticketId);
    if (!listing || !ticket || listing.status !== "pending_seller_payout" ||
      ticket.ownerId !== transaction.sellerId || !listing.payoutQrKey) {
      throw new Error("The resale ticket or seller payout information is no longer valid.");
    }
    const completedAt = new Date().toISOString();
    ticket.ownerId = transaction.buyerId;
    listing.status = "sold";
    listing.updatedAt = completedAt;
    transaction.status = "completed";
    transaction.payoutPaidAt = completedAt;
    transaction.completedAt = completedAt;
    store.ownershipHistory.push({
      id: newId("ownership"),
      ticketId: ticket.id,
      eventType: "resale_transfer",
      previousOwnerId: transaction.sellerId,
      newOwnerId: transaction.buyerId,
      createdAt: completedAt
    });
    writeStore(store);
    return transaction;
  }

  function getTransactions(user, side, context) {
    requireUser(user);
    const store = syncTickets(readStore(), context);
    return store.transactions.filter(transaction =>
      transaction[side === "seller" ? "sellerId" : "buyerId"] === String(user.id)
    ).map(transaction => {
      const ticket = store.tickets.find(item => item.id === transaction.ticketId);
      const listing = store.listings.find(item => item.id === transaction.listingId);
      if (!ticket) return null;
      const { paymentReceiptKey, ...safeTransaction } = transaction;
      return {
        ...ticket,
        ...safeTransaction,
        id: transaction.id,
        transactionId: transaction.id,
        ticketId: ticket.id,
        listingId: transaction.listingId,
        resalePrice: transaction.amount,
        payoutQrUploaded: Boolean(listing?.payoutQrKey)
      };
    }).filter(Boolean);
  }

  function getAdminListings(filters = {}, context) {
    const store = syncTickets(readStore(), context);
    const users = context.users || [];
    const search = String(filters.search || "").toLowerCase();
    return store.listings.map(listing => {
      const ticket = store.tickets.find(item => item.id === listing.ticketId);
      if (!ticket) return null;
      const transaction = store.transactions.find(item => item.id === listing.transactionId);
      const seller = users.find(item => String(item.id) === listing.sellerId);
      const buyer = users.find(item => String(item.id) === String(transaction?.buyerId || listing.buyerId));
      return {
        ...listingView(listing, ticket, true),
        sellerEmail: seller?.email || "",
        buyerId: transaction?.buyerId || listing.buyerId || "",
        buyerName: transaction?.buyerName || buyer?.name || "",
        buyerEmail: buyer?.email || ""
      };
    }).filter(listing => listing &&
      (!filters.status || filters.status === "all" || listing.status === filters.status) &&
      (!search || `${listing.movieTitle} ${listing.sellerName} ${listing.buyerName} ${listing.sellerEmail} ${listing.buyerEmail}`.toLowerCase().includes(search)));
  }

  function getAdminTransactions(filters = {}, context) {
    const store = syncTickets(readStore(), context);
    const users = context.users || [];
    const search = String(filters.search || "").toLowerCase();
    return store.transactions.map(transaction => {
      const ticket = store.tickets.find(item => item.id === transaction.ticketId);
      const listing = store.listings.find(item => item.id === transaction.listingId);
      if (!ticket) return null;
      const seller = users.find(item => String(item.id) === transaction.sellerId);
      const buyer = users.find(item => String(item.id) === transaction.buyerId);
      return {
        ...ticket,
        ...transaction,
        id: transaction.id,
        transactionId: transaction.id,
        ticketId: ticket.id,
        resalePrice: transaction.amount,
        sellerName: transaction.sellerName || listing?.sellerName || seller?.name || "Unknown",
        sellerEmail: seller?.email || "",
        buyerName: transaction.buyerName || buyer?.name || "Unknown",
        buyerEmail: buyer?.email || "",
        payoutQrKey: listing?.payoutQrKey || ""
      };
    }).filter(transaction => transaction && transaction.status !== "pending_payment" &&
      (!filters.cinemaId || transaction.cinemaId === String(filters.cinemaId)) &&
      (!search || `${transaction.id} ${transaction.movieTitle} ${transaction.cinemaName} ${transaction.sellerName} ${transaction.buyerName} ${transaction.sellerEmail} ${transaction.buyerEmail}`.toLowerCase().includes(search)));
  }

  function getAdminOverview(context) {
    const store = syncTickets(readStore(), context);
    const completed = store.transactions.filter(transaction => transaction.status === "completed");
    const sumCents = key => completed.reduce((total, transaction) => total + Math.round(Number(transaction[key]) * 100), 0);
    const users = context.users || [];
    const ownershipHistory = store.ownershipHistory.map(entry => ({
      ...entry,
      previousOwnerName: users.find(item => String(item.id) === String(entry.previousOwnerId))?.name || "",
      newOwnerName: users.find(item => String(item.id) === String(entry.newOwnerId))?.name || ""
    }));
    return {
      stats: {
        totalListings: store.listings.length,
        activeListings: store.listings.filter(listing => listing.status === "available").length,
        soldTickets: store.listings.filter(listing => listing.status === "sold").length,
        transactionValue: sumCents("amount") / 100,
        cinemaCommission: sumCents("commission") / 100,
        sellerPayouts: sumCents("sellerPayout") / 100
      },
      ownershipHistory
    };
  }

  return {
    adminCancelListing,
    calculatePayout,
    cancelListing,
    completeSellerPayout,
    confirmBuyerPayment,
    createListing,
    getAdminListings,
    getAdminOverview,
    getAdminTransactions,
    getEligibleTickets,
    getListing,
    getListings,
    getMyListings,
    getTransactions,
    money,
    parseMoneyCents,
    rejectBuyerPayment,
    requestPurchase,
    submitBuyerPayment,
    updateListingPrice
  };
})();
