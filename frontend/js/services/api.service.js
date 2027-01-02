const localMoviePosters = {
  "the last projection": "assets/images/movies/last-projection.svg",
  "midnight at siam": "assets/images/movies/midnight-at-siam.svg",
  "orbit of ashes": "assets/images/movies/orbit-of-ashes.svg"
};

function getMoviePoster(posterUrl, title) {
  if (posterUrl) return posterUrl;
  const titleKey = String(title || "").trim().toLowerCase();
  return localMoviePosters[titleKey] || "assets/images/movies/movie-placeholder.svg";
}

async function api(path, options = {}) {
  if (!window.CinemaAPI.demoMode) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    if (state.token) headers["Authorization"] = `Bearer ${state.token}`;
    const method = (options.method || "GET").toUpperCase();
    const body = options.body instanceof FormData ? null : options.body ? JSON.parse(options.body) : {};
    const request = async (url, requestOptions = {}) => {
      let response;
      try {
        response = await fetch(`${window.CinemaAPI.baseUrl}${url}`, requestOptions);
      } catch {
        throw new Error(`Cannot connect to the API at ${window.CinemaAPI.baseUrl}. Start the backend and check its CORS_ORIGIN setting.`);
      }
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success === false) {
        const validationMessage = Array.isArray(result.errors)
          ? result.errors.map(item => item.message).filter(Boolean).join(" ")
          : "";
        throw new Error(validationMessage || result.message || result.error || `Request failed (${response.status})`);
      }
      return result.data ?? result;
    };
    const send = async (url, requestBody = body, requestMethod = method) => request(url, {
      method: requestMethod,
      headers,
      ...(requestMethod === "GET" || requestMethod === "HEAD" ? {} : { body: JSON.stringify(requestBody) })
    });
    const normalizeResaleListing = value => {
      const ticket = value?.tickets;
      const seat = ticket?.seats;
      const show = seat?.showtimes;
      const rawMovie = show?.movies;
      if (!ticket || !seat || !show || !rawMovie) return null;
      const cinema = state.siteSettings.branches?.[0];
      return {
        id: String(value.id), ticketId: String(ticket.id), sellerId: String(value.seller_id),
        sellerName: value.users?.full_name || "Cinema-goer",
        movieId: Number(rawMovie.id), movieTitle: rawMovie.title,
        showtimeId: Number(show.id),
        poster: getMoviePoster(rawMovie.poster_url, rawMovie.title),
        cinemaId: cinema?.id || "MC1", cinemaName: cinema?.name || "Cinema",
        showtimeId: Number(show.id),
        showDate: show.show_date ? String(show.show_date).slice(0, 10) : "",
        showTime: show.start_time ? new Date(show.start_time).toISOString().slice(11, 16) : "",
        seatLabel: seat.seat_number || "—", originalPrice: Number(show.ticket_price || ticket.bookings?.total_price || 0),
        resalePrice: Number(value.resale_price), status: String(value.resale_status || "available").toLowerCase(),
        createdAt: value.created_at || null
      };
    };
    const mapResaleTransaction = value => {
      const listing = normalizeResaleListing(value.resales);
      if (!listing) return null;
      return {
        ...listing, id: String(value.id), transactionId: String(value.id), listingId: String(value.resale_id),
        amount: Number(value.sale_price), commission: Number(value.commission), sellerPayout: Number(value.seller_amount),
        status: String(value.transaction_status || "pending").toLowerCase(), createdAt: value.created_at,
        buyerName: value.users_resale_transactions_buyer_idTousers?.full_name || "Buyer",
        sellerName: value.users_resale_transactions_seller_idTousers?.full_name || listing.sellerName,
        buyerEmail: value.users_resale_transactions_buyer_idTousers?.email || "",
        sellerEmail: value.users_resale_transactions_seller_idTousers?.email || "",
        rejectionReason: value.rejectionReason || value.payments?.find(payment => payment.rejection_reason)?.rejection_reason || "",
        paymentReceiptUrl: value.paymentReceiptData || ""
      };
    };
    if (path === "/api/resale/tickets" && method === "GET") {
      const response = await send("/api/tickets/mine");
      const currentTime = Date.now();
      return (response.tickets || []).filter(ticket => {
        const show = ticket.seats?.showtimes;
        const activeListing = (ticket.resale_listings || []).some(item => item.resale_status === "available");
        const showAt = show?.show_date && show?.start_time ? new Date(`${String(show.show_date).slice(0, 10)}T${new Date(show.start_time).toISOString().slice(11, 19)}`) : null;
        return ticket.ticket_status === "valid" && !activeListing && showAt && showAt.getTime() > currentTime;
      }).map(ticket => {
        const show = ticket.seats.showtimes;
        const bookingShow = ticket.bookings?.showtimes;
        const rawMovie = bookingShow?.movies;
        return {
          id: String(ticket.id), movieId: rawMovie?.id, movieTitle: rawMovie?.title || "Movie",
          poster: getMoviePoster(rawMovie?.poster_url, rawMovie?.title),
          cinemaId: state.siteSettings.branches?.[0]?.id || "MC1", cinemaName: state.siteSettings.branches?.[0]?.name || "Cinema",
          showDate: show.show_date ? String(show.show_date).slice(0, 10) : "",
          showTime: show.start_time ? new Date(show.start_time).toISOString().slice(11, 16) : "",
          seatLabel: ticket.seats?.seat_number || "—", originalPrice: Number(show.ticket_price || 0)
        };
      });
    }
    if (path === "/api/resale/my-listings" && method === "GET") {
      const response = await send("/api/resales/mine");
      return (response.listings || []).map(normalizeResaleListing).filter(Boolean);
    }
    if (["/api/resale/transactions/seller", "/api/resale/transactions/buyer"].includes(path) && method === "GET") {
      const response = await send("/api/resales/transactions/mine");
      const side = path.endsWith("/seller") ? "seller" : "buyer";
      const userId = String(state.user?.id || "");
      return (response.transactions || [])
        .filter(item => String(side === "seller" ? item.seller_id : item.buyer_id) === userId)
        .map(mapResaleTransaction).filter(Boolean);
    }
    if (path === "/api/resale/listings" && method === "POST") {
      const formData = options.body instanceof FormData ? options.body : null;
      const result = await send("/api/resales", {
        ticket_id: Number(formData?.get("ticketId") || body.ticket_id),
        resale_price: formData?.get("price") || body.resale_price
      }, "POST");
      return normalizeResaleListing(result.listing || result);
    }
    const resaleCancelMatch = path.match(/^\/api\/resale\/listings\/([^/]+)\/cancel$/);
    if (resaleCancelMatch && method === "POST") {
      const result = await send(`/api/resales/${encodeURIComponent(resaleCancelMatch[1])}/cancel`, {}, "PATCH");
      return normalizeResaleListing(result.listing || result);
    }
    const resalePriceMatch = path.match(/^\/api\/resale\/listings\/([^/]+)\/price$/);
    if (resalePriceMatch && method === "PATCH") {
      const result = await send(`/api/resales/${encodeURIComponent(resalePriceMatch[1])}/price`, { resale_price: body.price }, "PATCH");
      return normalizeResaleListing(result.listing || result);
    }
    const resaleReceiptMatch = path.match(/^\/api\/resale\/transactions\/([^/]+)\/payment-screenshot$/);
    if (resaleReceiptMatch && method === "POST") {
      const screenshot = options.body instanceof FormData ? options.body.get("screenshot") : null;
      if (!(screenshot instanceof Blob)) throw new Error("Choose a payment receipt image first.");
      const receiptData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the payment receipt image."));
        reader.readAsDataURL(screenshot);
      });
      const result = await send(`/api/resales/transactions/${encodeURIComponent(resaleReceiptMatch[1])}/payment-receipt`, { receiptData }, "POST");
      return result.transaction || result;
    }
    const resalePurchaseMatch = path.match(/^\/api\/resale\/listings\/([^/]+)\/purchase$/);
    if (resalePurchaseMatch && method === "POST") {
      const result = await send(`/api/resales/${encodeURIComponent(resalePurchaseMatch[1])}/purchase`, body, "POST");
      const value = result.transaction || result;
      const listing = normalizeResaleListing(value);
      return {
        ...listing,
        id: String(value.id), transactionId: String(value.id), listingId: String(value.listingId || value.id),
        amount: Number(value.amount ?? value.sale_price),
        commission: Number(value.commission), sellerPayout: Number(value.sellerPayout ?? value.seller_amount),
        status: String(value.status || value.transaction_status || "pending_payment").toLowerCase(),
        createdAt: value.createdAt || value.created_at
      };
    }
    const resaleListingMatch = path.match(/^\/api\/resale\/listings(?:\/([^?]+))?(?:\?(.*))?$/);
    if (resaleListingMatch && method === "GET") {
      const listingId = resaleListingMatch[1];
      const response = await send(listingId ? `/api/resales/${encodeURIComponent(listingId)}` : "/api/resales");
      const rawListings = listingId ? [response.listing || response] : (response.listings || []);
      let listings = rawListings.map(normalizeResaleListing).filter(Boolean);
      if (listingId) {
        if (!listings.length) throw new Error("Resale listing is missing its movie or seat information.");
        return listings[0];
      }
      const filters = new URLSearchParams(resaleListingMatch[2] || "");
      const search = (filters.get("search") || "").trim().toLowerCase();
      const minPrice = Number(filters.get("minPrice"));
      const maxPrice = Number(filters.get("maxPrice"));
      listings = listings.filter(item => {
        const haystack = `${item.movieTitle} ${item.cinemaName} ${item.sellerName}`.toLowerCase();
        return (!search || haystack.includes(search)) &&
          (!filters.get("cinemaId") || String(item.cinemaId) === filters.get("cinemaId")) &&
          (!filters.get("movieId") || String(item.movieId) === filters.get("movieId")) &&
          (!filters.get("minPrice") || (Number.isFinite(minPrice) && item.resalePrice >= minPrice)) &&
          (!filters.get("maxPrice") || (Number.isFinite(maxPrice) && item.resalePrice <= maxPrice));
      });
      listings.sort(filters.get("sort") === "price"
        ? (left, right) => left.resalePrice - right.resalePrice
        : (left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
      return listings;
    }
    if (path === "/api/admin/summary" && method === "GET") {
      const result = await send(path);
      return result.summary || result;
    }
    if (path === "/api/admin/resale" || path.startsWith("/api/admin/resale?")) {
      const result = await send(path);
      return {
        ...result,
        listings: (result.listings || []).map(value => ({ ...normalizeResaleListing(value), sellerEmail: "", buyerName: "", buyerEmail: "" })).filter(item => item.id)
      };
    }
    if (path === "/api/admin/resale/transactions" || path.startsWith("/api/admin/resale/transactions?")) {
      const result = await send(path);
      return (result.transactions || []).map(mapResaleTransaction).filter(Boolean);
    }
    const adminResaleAction = path.match(/^\/api\/admin\/resale\/(transactions\/([^/]+)\/(confirm-payment|reject-payment|confirm-payout)|listings\/([^/]+)\/cancel)$/);
    if (adminResaleAction && method === "POST") {
      const route = adminResaleAction[1];
      return send(`/api/admin/resale/${route}`, body, "POST");
    }
    if (path === "/api/admin/notifications" && method === "GET") {
      return send("/api/admin/notifications?limit=20");
    }
    if (path === "/api/admin/notifications/read-all" && method === "PATCH") {
      return send(path, {}, "PATCH");
    }
    const notificationReadMatch = path.match(/^\/api\/admin\/notifications\/(\d+)\/read$/);
    if (notificationReadMatch && method === "PATCH") {
      const result = await send(path, {}, "PATCH");
      return result.notification || result;
    }
    const movie = value => value && ({
      ...value,
      releaseDate: value.release_date ? String(value.release_date).slice(0, 10) : "",
      poster: getMoviePoster(value.poster_url, value.title),
      backdrop: value.poster_url || getMoviePoster("", value.title),
      genre: value.movie_genres?.map(item => item.genres?.name).filter(Boolean) || (value.genre ? value.genre.split(/[,/]/).map(item => item.trim()) : []),
      rating: value.ratings?.length ? value.ratings.reduce((sum, item) => sum + item.rating, 0) / value.ratings.length : 0,
      status: value.release_date && new Date(value.release_date) > new Date() ? "Coming Soon" : "Now Showing",
      cinemas: (value.showtimes || []).length ? state.siteSettings.branches.map((branch, index) => ({
        ...branch,
        showtimes: index === 0 ? value.showtimes.filter(item => Number(item.movie_id) === Number(value.id)).map(showtime) : []
      })) : []
    });
    const showtime = value => ({
      ...value,
      movieId: value.movie_id,
      date: value.show_date ? String(value.show_date).slice(0, 10) : "",
      time: value.start_time ? new Date(value.start_time).toISOString().slice(11, 16) : "",
      price: Number(value.ticket_price),
      cinemaId: "MC1",
      format: "Standard",
      movie: movie(value.movies) || state.movies.find(item => Number(item.id) === Number(value.movie_id)),
      cinema: state.siteSettings.branches[0],
      seats: (value.seats || []).map(seat => ({ ...seat, seatId: seat.id, seatNumber: seat.seat_number, booked: !seat.is_available }))
    });
    const booking = value => value && ({
      ...value,
      code: value.booking_code,
      movieId: value.showtimes?.movies?.id,
      showtimeId: value.showtime_id,
      customerName: value.customer_name,
      total: Number(value.total_price),
      status: value.booking_status,
      date: value.showtimes?.show_date ? String(value.showtimes.show_date).slice(0, 10) : "",
      time: value.showtimes?.start_time ? new Date(value.showtimes.start_time).toISOString().slice(11, 16) : "",
      seats: (value.booking_seats || []).map(item => item.seats?.seat_number).filter(Boolean),
      movie: movie(value.showtimes?.movies)
    });
    if (path === "/api/site-settings" && method === "GET") return DEFAULT_SITE_SETTINGS;
    if (path === "/api/cinemas" && method === "GET") return state.siteSettings.branches;
    const adminMovieMatch = path.match(/^\/api\/admin\/movies(?:\/(\d+))?$/);
    if (adminMovieMatch) {
      const id = adminMovieMatch[1];
      const payload = {
        title: body.title,
        description: body.description,
        genre: body.genre,
        duration: body.duration ? Number(body.duration) : undefined,
        release_date: body.releaseDate || undefined,
        poster_url: body.poster || undefined
      };
      if (!id) payload.default_showtime_price = Number(body.initialShowtimePrice ?? 14);
      if (!id && method === "GET") return ((await send("/api/movies")).items || []).map(movie);
      if (!id && method === "POST") return movie((await send("/api/movies", payload, "POST")).movie);
      if (id && method === "PUT") return movie((await send(`/api/movies/${id}`, payload, "PATCH")).movie);
      if (id && method === "DELETE") return send(`/api/movies/${id}`, {}, "DELETE");
    }
    const adminShowtimeMatch = path.match(/^\/api\/admin\/showtimes(?:\/(\d+))?$/);
    if (adminShowtimeMatch) {
      const id = adminShowtimeMatch[1];
      const payload = {
        movie_id: Number(body.movieId), show_date: body.date,
        start_time: body.time, ticket_price: Number(body.price)
      };
      if (!id && method === "GET") return ((await send("/api/showtimes/admin")).showtimes || []).map(showtime);
      if (!id && method === "POST") {
        payload.seat_numbers = Array.from({ length: 100 }, (_, index) => `${"ABCDEFGHIJ"[Math.floor(index / 10)]}${index % 10 + 1}`);
        return showtime((await send("/api/showtimes", payload, "POST")).showtime);
      }
      if (id && method === "PUT") {
        if (body.time) payload.seat_numbers = Array.from({ length: 100 }, (_, index) => `${"ABCDEFGHIJ"[Math.floor(index / 10)]}${index % 10 + 1}`);
        return showtime((await send(`/api/showtimes/${id}`, payload, "PATCH")).showtime);
      }
      if (id && method === "DELETE") return send(`/api/showtimes/${id}`, {}, "DELETE");
    }
    const adminUserMatch = path.match(/^\/api\/admin\/users(?:\/([^/]+))?$/);
    if (adminUserMatch) {
      const id = adminUserMatch[1];
      if (!id && method === "GET") {
        const users = (await send("/api/users?limit=100")).items || [];
        return users.map(user => ({ ...user, name: user.full_name, blocked: false }));
      }
      if (id && method === "PATCH" && typeof body.password === "string") {
        const result = await send(`/api/users/${encodeURIComponent(id)}`, { password: body.password }, "PATCH");
        return { ...result.user, name: result.user.full_name, blocked: false };
      }
      if (id && method === "PATCH" && body.role) {
        const result = await send(`/api/users/${encodeURIComponent(id)}`, { role: body.role }, "PATCH");
        return { ...result.user, name: result.user.full_name, blocked: false };
      }
      if (id && method === "DELETE") return send(`/api/users/${encodeURIComponent(id)}`, {}, "DELETE");
      if (id && method === "PATCH" && body.blocked !== undefined) throw new Error("Account blocking is not supported by the PostgreSQL user schema.");
    }
    if (path === "/api/movies" && method === "GET") {
      const data = await send(`/api/movies${new URLSearchParams(body).size ? `?${new URLSearchParams(body)}` : ""}`);
      return (data.items || []).map(movie);
    }
    const movieMatch = path.match(/^\/api\/movies\/(\d+)$/);
    if (movieMatch && method === "GET") return movie((await send(path)).movie);
    if (path === "/api/showtimes" && method === "GET") {
      const data = await send(path);
      const items = (data.showtimes || []).map(showtime);
      state.adminShowtimes = items;
      return items;
    }
    if (path === "/api/auth/register" && method === "POST") {
      await send(path, { full_name: body.name, email: body.email, password: body.password });
      return api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: body.email, password: body.password }) });
    }
    if (path === "/api/auth/login" && method === "POST") {
      const data = await send(path, body);
      return { ...data, user: { ...data.user, name: data.user.full_name } };
    }
    if (path === "/api/watchlist" && method === "GET") {
      const data = await send(path);
      const ratingsData = await send("/api/ratings/mine");
      const ratingsByMovie = new Map((ratingsData.ratings || []).map(item => [Number(item.movie_id), Number(item.rating)]));
      return (data.items || data.watchlist || data || []).map(item => ({
        ...item,
        movieId: item.movie_id,
        category: "want",
        rating: ratingsByMovie.get(Number(item.movie_id)) || 0,
        movie: movie(item.movies)
      }));
    }
    if (path === "/api/watchlist" && method === "POST") {
      await send(`/api/watchlist/${body.movieId}`, {});
      return api("/api/watchlist");
    }
    const watchlistMatch = path.match(/^\/api\/watchlist\/(\d+)$/);
    if (watchlistMatch && method === "DELETE") {
      await send(`/api/watchlist/${watchlistMatch[1]}`, {}, "DELETE");
      return api("/api/watchlist");
    }
    if (path === "/api/bookings" && method === "GET") {
      const data = await send("/api/bookings/mine");
      return (data.bookings || []).map(booking);
    }
    if (path === "/api/bookings" && method === "POST") {
      const available = (await send(`/api/showtimes/${body.showtimeId}/seats`)).seats || [];
      const seatIds = body.seats.map(name => available.find(seat => seat.seat_number === name)?.id).filter(Boolean);
      if (seatIds.length !== body.seats.length) throw new Error("Some selected seats are no longer available. Refresh and choose again.");
      return booking((await send(path, { showtime_id: body.showtimeId, seat_ids: seatIds, customer_name: body.customerName, phone: body.phone })).booking);
    }
    const availabilityMatch = path.match(/^\/api\/bookings\/availability\/(\d+)$/);
    if (availabilityMatch && method === "GET") {
      const seats = (await send(`/api/showtimes/${availabilityMatch[1]}/seats`)).seats || [];
      return {
        booked: seats.filter(seat => !seat.is_available).map(seat => seat.seat_number),
        reserved: [],
        seats: seats.map(seat => ({ id: seat.id, number: seat.seat_number, available: seat.is_available }))
      };
    }
    if (path === "/api/tickets" && method === "GET") {
      const data = await send("/api/tickets/mine");
      return (data.tickets || []).map(item => ({ ...item, booking: booking(item.bookings), movie: movie(item.bookings?.showtimes?.movies) }));
    }
    const reviewListMatch = path.match(/^\/api\/reviews\/(\d+)$/);
    if (reviewListMatch && method === "GET") return (await send(`/api/movies/${reviewListMatch[1]}/reviews`)).reviews || [];
    if (path === "/api/reviews" && method === "POST") {
      const data = await send(`/api/movies/${body.movieId}/reviews`, { review_title: body.title || null, review_text: body.comment || "" });
      if (body.rating) await send(`/api/movies/${body.movieId}/ratings`, { rating: Number(body.rating) });
      return data.review;
    }
    const discussionMatch = path.match(/^\/api\/movies\/(\d+)\/discussions(?:\/([^/]+))?(?:\/(replies|like))?$/);
    if (discussionMatch) {
      const [, movieId, commentId, action] = discussionMatch;
      const normalizeComment = value => ({
        id: String(value.id), userId: value.user_id, userName: value.users?.full_name || "Member",
        createdAt: value.created_at, updatedAt: value.updated_at, text: value.comment_text,
        isSpoiler: false, likes: [], replies: []
      });
      if (!commentId && method === "GET") return ((await send(`/api/movies/${movieId}/comments`)).comments || []).map(normalizeComment);
      if (!commentId && method === "POST") {
        const result = await send(`/api/movies/${movieId}/comments`, { comment_text: body.text });
        return normalizeComment(result.comment);
      }
      if (action === "replies" || action === "like") throw new Error("Replies and likes are not supported by the connected PostgreSQL schema yet.");
      if (method === "PUT") {
        const result = await send(`/api/comments/${commentId}`, { comment_text: body.text }, "PATCH");
        return normalizeComment(result.comment);
      }
      if (method === "DELETE") return send(`/api/comments/${commentId}`, {}, "DELETE");
    }
    const ratingMatch = path.match(/^\/api\/watchlist\/(\d+)\/rating$/);
    if (ratingMatch && method === "PUT") {
      const movieId = Number(ratingMatch[1]);
      const ratingsData = await send("/api/ratings/mine");
      const hasRating = (ratingsData.ratings || []).some(item => Number(item.movie_id) === movieId);
      return send(`/api/movies/${movieId}/ratings`, { rating: Number(body.rating) }, hasRating ? "PUT" : "POST");
    }
    const legacyBookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);
    if (legacyBookingMatch && method === "DELETE") {
      const mine = (await send("/api/bookings/mine")).bookings || [];
      const current = mine.find(item => item.booking_code === decodeURIComponent(legacyBookingMatch[1]));
      if (!current) throw new Error("Booking not found.");
      return booking((await send(`/api/bookings/${current.id}/cancel`, {}, "PATCH")).booking);
    }
    if (path.startsWith("/api/movies/") && path.endsWith("/comments")) {
      const result = await send(path, { comment_text: body.comment_text || body.text || body.comment });
      return result.comments || result.comment || result;
    }
    if (path === "/api/feedback" && method === "POST") {
      if (!state.token) throw new Error("Log in before sending feedback.");
      return send(path, { subject: body.subject || "Website feedback", message: body.message || "" });
    }
    if (path.startsWith("/api/admin/") || path.startsWith("/api/payment-config")) {
      throw new Error("This page action is not available in the connected API yet.");
    }
    return send(path);
  }

  const method = (options.method || "GET").toUpperCase();
  const body = options.body instanceof FormData ? {} : options.body ? JSON.parse(options.body) : {};

  if (path.startsWith("/api/admin") && state.user?.role !== "admin") {
    throw new Error("Administrator access required");
  }
  if (
    path.startsWith("/api/bookings") ||
    path.startsWith("/api/admin/bookings") ||
    path.startsWith("/api/admin/payments") ||
    path.startsWith("/api/admin/tickets") ||
    path.startsWith("/api/resale") ||
    path.startsWith("/api/admin/resale") ||
    path === "/api/admin/summary"
  ) {
    refreshDemoBookings();
  }

  if (path === "/api/site-settings" && method === "GET") return state.siteSettings;
  if (path === "/api/movies") return state.movies;
  if (/^\/api\/movies\/\d+$/.test(path)) {
    const id = Number(path.split("/").pop());
    const movie = state.movies.find(item => item.id === id);
    if (!movie) throw new Error("Movie not found");
    return {
      ...movie,
      cinemas: state.siteSettings.branches.map(cinema => ({
        ...cinema,
        showtimes: state.adminShowtimes.filter(show => show.movieId === id && show.cinemaId === cinema.id && show.time && ShowtimeDateTime.isValidShowtime(show.date, show.time))
      }))
    };
  }
  if (path === "/api/cinemas") return state.siteSettings.branches;
  if (path === "/api/showtimes") {
    return state.adminShowtimes.filter(show => show.time && ShowtimeDateTime.isValidShowtime(show.date, show.time)).map(show => ({
      ...show,
      movie: state.movies.find(movie => movie.id === show.movieId),
      cinema: state.siteSettings.branches.find(cinema => cinema.id === show.cinemaId)
    }));
  }

  if (path === "/api/auth/register" && method === "POST") {
    if (!body.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email || "") || (body.password || "").length < 6) {
      throw new Error("Enter your name, a valid email, and a password with at least 6 characters.");
    }
    const email = body.email.trim().toLowerCase();
    if (state.adminUsers.some(item => item.email.toLowerCase() === email)) throw new Error("An account with this email already exists. Please log in.");
    const user = { id: Date.now(), name: body.name.trim(), email, role: "user" };
    localStorage.setItem("cw_user", JSON.stringify(user));
    localStorage.setItem("cw_token", "demo-token");
    if (!state.adminUsers.some(item => item.email === user.email)) {
      state.adminUsers.push({ ...user, blocked: false, createdAt: new Date().toISOString() });
      localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    }
    saveAdminNotification("Customer registered", `${user.name} created an account.`, "login");
    return { token: "demo-token", user };
  }
  if (path === "/api/auth/login" && method === "POST") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email || "") || !body.password) throw new Error("Enter a valid email and password.");
    const email = body.email.trim().toLowerCase();
    if (email === "admin@mythiccinema.com") {
      if (String(body.password).trim() !== "admin123") {
        throw new Error("For Live Server, use the sample admin password shown above: admin123.");
      }
      const user = { id: "admin", name: "Mythic Cinema Admin", email, role: "admin" };
      state.user = user;
      localStorage.setItem("cw_user", JSON.stringify(user));
      localStorage.setItem("cw_token", "demo-admin-token");
      return { token: "demo-admin-token", user };
    }
    if ((body.password || "").length < 6) throw new Error("Password must be at least 6 characters.");
    const account = state.adminUsers.find(item => item.email.toLowerCase() === email);
    if (account?.blocked) throw new Error("This account is blocked.");
    const user = state.user?.email === email
      ? state.user
      : account
        ? { id: account.id, name: account.name, email, role: account.role || "user" }
        : { id: Date.now(), name: body.email.split("@")[0], email, role: "user" };
    localStorage.setItem("cw_user", JSON.stringify(user));
    localStorage.setItem("cw_token", "demo-token");
    if (!state.adminUsers.some(item => item.email === user.email)) {
      state.adminUsers.push({ ...user, blocked: false, createdAt: new Date().toISOString() });
      localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    }
    if (user.role !== "admin") saveAdminNotification("Customer signed in", `${user.name} signed in to Cinema Watchlist.`, "login");
    return { token: "demo-token", user };
  }

  if (path === "/api/watchlist" && method === "GET") return state.watchlist;
  if (path === "/api/watchlist" && method === "POST") {
    const movieId = Number(body.movieId);
    const existing = state.watchlist.find(item => item.movieId === movieId);
    if (existing) {
      existing.category = body.category || existing.category;
    } else {
      state.watchlist.push({ id: `${state.user?.id || "demo"}-${movieId}`, userId: state.user?.id || "demo", movieId, category: body.category || "want", rating: 0 });
    }
    saveDemoWatchlist();
    return state.watchlist;
  }
  if (/^\/api\/watchlist\/\d+$/.test(path) && method === "DELETE") {
    const movieId = Number(path.split("/").pop());
    state.watchlist = state.watchlist.filter(item => item.movieId !== movieId);
    saveDemoWatchlist();
    return state.watchlist;
  }
  if (/^\/api\/watchlist\/\d+\/rating$/.test(path) && method === "PUT") {
    const movieId = Number(path.split("/")[3]);
    const item = state.watchlist.find(entry => entry.movieId === movieId);
    if (!item) throw new Error("Movie is not in your watchlist");
    item.rating = Math.max(1, Math.min(5, Number(body.rating)));
    item.category = "watched";
    saveDemoWatchlist();
    return item;
  }

  if (path === "/api/bookings" && method === "POST") {
    if (!state.siteSettings.bookingEnabled) throw new Error("Online bookings are temporarily unavailable.");
    if (!body.customerName || String(body.customerName).trim().length < 2 || !body.phone || String(body.phone).trim().length < 6 || !Array.isArray(body.seats) || !body.seats.length) throw new Error("Enter your name, a valid phone number, and select at least one seat.");
    const show = state.adminShowtimes.find(item => item.id === Number(body.showtimeId));
    if (!show) throw new Error("Showtime not found");
    if (!ShowtimeDateTime.isValidShowtime(show.date, show.time)) throw new Error(t("invalidShowtimeData"));
    if (!ShowtimeDateTime.isUpcomingShowtime(show.date, show.time)) throw new Error(t("pastShowtimeError"));
    const seats = [...new Set(body.seats.map(seat => String(seat).trim().toUpperCase()))];
    if (seats.some(seat => !/^[A-J](?:10|[1-9])$/.test(seat))) throw new Error("One or more seats are invalid.");
    const duplicate = state.bookings.some(booking => booking.showtimeId === show.id && !["Payment Rejected", "Booking Expired", "cancelled"].includes(booking.status) && booking.seats.some(seat => seats.includes(seat)));
    if (duplicate) throw new Error("One or more selected seats are already booked.");
    const priceBreakdown = window.CinemaSiteSettings.calculateTicketPrice(seats, show, state.siteSettings);
    const booking = { id: `BK-${Date.now()}`, code: `CW-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, userId: state.user?.id, showtimeId: show.id, movieId: show.movieId, cinemaId: show.cinemaId, date: show.date, time: show.time, seats, priceBreakdown, total: priceBreakdown.total, customerName: String(body.customerName).trim(), phone: String(body.phone).trim(), status: "Pending Payment", createdAt: new Date().toISOString() };
    state.bookings.push(booking);
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
    saveAdminNotification("New booking", `${booking.code} was created for ${movie?.title || "a movie"}.`, "booking");
    return booking;
  }

  if (path === "/api/bookings" && method === "GET") return state.bookings;
  const customerBookingMatch = /^\/api\/bookings\/([^/]+)$/.exec(path);
  if (customerBookingMatch && ["PATCH", "DELETE"].includes(method)) {
    const code = decodeURIComponent(customerBookingMatch[1]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Booking not found");
    if (String(booking.userId) !== String(state.user?.id)) throw new Error("You cannot update another customer's booking.");
    if (booking.status !== "Pending Payment" || booking.screenshot) {
      throw new Error("Only bookings awaiting payment can be changed or cancelled.");
    }
    if (method === "DELETE") {
      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
      return { message: "Booking cancelled. Its seats are now available.", booking };
    }
    const customerName = String(body.customerName || "").trim();
    const phone = String(body.phone || "").trim();
    if (customerName.length < 2 || phone.length < 6) {
      throw new Error("Enter a name with at least 2 characters and a phone number with at least 6 characters.");
    }
    booking.customerName = customerName;
    booking.phone = phone;
    booking.updatedAt = new Date().toISOString();
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return booking;
  }
  if (/^\/api\/bookings\/availability\/\d+$/.test(path) && method === "GET") {
    const showtimeId = Number(path.split("/").pop());
    const seededShowtimeIds = new Set((window.CinemaDemoData?.showtimes || []).map(show => Number(show.id)));
    const booked = new Set(seededShowtimeIds.has(showtimeId) ? [
      "A2","A3","A8","B4","B7","B9","C2","C3","C7","D5","D9","E1","E5","E10",
      "F8","G1","G2","G6","H6","H9"
    ] : []);
    state.bookings.forEach(booking => {
      if (booking.showtimeId === showtimeId && !["Payment Rejected", "Booking Expired", "cancelled"].includes(booking.status)) {
        booking.seats.forEach(seat => booked.add(seat));
      }
    });
    return { booked: [...booked], reserved: [] };
  }
  if (path === "/api/payment-config" || /^\/api\/payment-config\/\d+$/.test(path)) {
    const movieId = Number(path.split("/").pop());
    const movie = movieId ? state.adminMovies.find(item => Number(item.id) === movieId) : null;
    const movieQrImage = movie?.hasQr ? await demoMovieQrUrl(movie.id) : "";
    const seededMovieIds = new Set((window.CinemaDemoData?.movies || []).map(item => Number(item.id)));
    return {
      qrImage: movieQrImage || await demoPaymentQrUrl(),
      qrSource: movieQrImage ? "movie" : "cinema",
      isSeededMovie: movie ? seededMovieIds.has(Number(movie.id)) : false,
      instructions: "Scan the cinema QR code, then upload a clear payment receipt."
    };
  }
  if (/^\/api\/bookings\/[^/]+\/payment-screenshot$/.test(path) && method === "POST") {
    const code = decodeURIComponent(path.split("/")[3]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Booking not found");
    if (String(booking.userId) !== String(state.user?.id)) throw new Error("You cannot update another customer's booking.");
    if (booking.status !== "Pending Payment") throw new Error("This booking is not awaiting payment.");
    if (!(options.body instanceof FormData) || !options.body.get("screenshot")) throw new Error("A payment screenshot is required.");
    const screenshot = options.body.get("screenshot");
    await saveDemoImage(`payment-screenshot:${booking.code}`, screenshot);
    booking.screenshot = {
      storageKey: `payment-screenshot:${booking.code}`,
      fileName: screenshot.name,
      mimeType: screenshot.type,
      size: screenshot.size,
      uploadedAt: new Date().toISOString()
    };
    booking.status = "Pending Verification";
    booking.paymentSubmittedAt = new Date().toISOString();
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return { message: "Your payment receipt was submitted and is waiting for administrator verification.", booking };
  }

  if (/^\/api\/movies\/\d+\/discussions(?:\/[^/]+(?:\/(?:replies|like))?)?$/.test(path)) {
    const parts = path.split("/");
    const movieId = Number(parts[3]);
    const movie = state.movies.find(item => Number(item.id) === movieId);
    if (!movie) throw new Error("Movie not found");
    let discussions;
    try {
      const saved = JSON.parse(localStorage.getItem("mythicCinema_discussions") || "{}");
      discussions = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
      discussions = {};
    }
    if (!Object.prototype.hasOwnProperty.call(discussions, String(movieId))) {
      discussions[movieId] = window.CinemaDiscussionSeeds.forMovie(movie);
      localStorage.setItem("mythicCinema_discussions", JSON.stringify(discussions));
    }
    if (!Array.isArray(discussions[movieId])) {
      discussions[movieId] = [];
      localStorage.setItem("mythicCinema_discussions", JSON.stringify(discussions));
    }
    const thread = discussions[movieId];
    const persistDiscussions = () => localStorage.setItem("mythicCinema_discussions", JSON.stringify(discussions));
    const requireDiscussionUser = () => {
      if (!state.user) throw new Error(t("discussionSignInRequired"));
    };
    const validateDiscussionText = () => {
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!text || text.length > 2000) throw new Error("Comments must be between 1 and 2000 characters.");
      return text;
    };
    const createDiscussionItem = () => ({
      id: `discussion-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      movieId,
      userId: state.user.id,
      userName: state.user.name,
      userAvatar: state.user.avatar || null,
      text: validateDiscussionText(),
      isSpoiler: Boolean(body.isSpoiler),
      createdAt: new Date().toISOString(),
      updatedAt: null,
      likes: [],
      replies: []
    });

    if (parts.length === 5 && method === "GET") return thread;
    if (parts.length === 5 && method === "POST") {
      requireDiscussionUser();
      const created = createDiscussionItem();
      thread.unshift(created);
      persistDiscussions();
      return created;
    }
    const targetId = decodeURIComponent(parts[5] || "");
    const parent = thread.find(item => item.id === targetId);
    if (!parent) {
      const owner = thread.find(item => item.replies.some(reply => reply.id === targetId));
      if (!owner) throw new Error("Comment not found");
      const reply = owner.replies.find(item => item.id === targetId);
      if (parts[6] === "like" && method === "POST") {
        requireDiscussionUser();
        const liked = reply.likes.some(id => String(id) === String(state.user.id));
        reply.likes = liked ? reply.likes.filter(id => String(id) !== String(state.user.id)) : [...reply.likes, state.user.id];
        persistDiscussions();
        return reply;
      }
      if (method === "PUT") {
        requireDiscussionUser();
        if (String(reply.userId) !== String(state.user.id)) throw new Error("You can only edit your own comments.");
        reply.text = validateDiscussionText();
        reply.isSpoiler = Boolean(body.isSpoiler);
        reply.updatedAt = new Date().toISOString();
        persistDiscussions();
        return reply;
      }
      if (method === "DELETE") {
        requireDiscussionUser();
        if (String(reply.userId) !== String(state.user.id) && state.user.role !== "admin") throw new Error("You can only delete your own comments.");
        owner.replies = owner.replies.filter(item => item.id !== targetId);
        persistDiscussions();
        return { message: "Comment deleted" };
      }
      throw new Error("Comment not found");
    }
    if (parts[6] === "replies" && method === "POST") {
      requireDiscussionUser();
      const created = createDiscussionItem();
      delete created.movieId;
      delete created.replies;
      parent.replies.push(created);
      persistDiscussions();
      return created;
    }
    if (parts[6] === "like" && method === "POST") {
      requireDiscussionUser();
      const liked = parent.likes.some(id => String(id) === String(state.user.id));
      parent.likes = liked ? parent.likes.filter(id => String(id) !== String(state.user.id)) : [...parent.likes, state.user.id];
      persistDiscussions();
      return parent;
    }
    if (method === "PUT") {
      requireDiscussionUser();
      if (String(parent.userId) !== String(state.user.id)) throw new Error("You can only edit your own comments.");
      parent.text = validateDiscussionText();
      parent.isSpoiler = Boolean(body.isSpoiler);
      parent.updatedAt = new Date().toISOString();
      persistDiscussions();
      return parent;
    }
    if (method === "DELETE") {
      requireDiscussionUser();
      if (String(parent.userId) !== String(state.user.id) && state.user.role !== "admin") throw new Error("You can only delete your own comments.");
      discussions[movieId] = thread.filter(item => item.id !== targetId);
      persistDiscussions();
      return { message: "Comment deleted" };
    }
  }

  if (/^\/api\/reviews\/\d+$/.test(path) && method === "GET") {
    const movieId = Number(path.split("/").pop());
    return state.reviews[movieId] || [];
  }
  if (path === "/api/reviews" && method === "POST") {
    if (!body.comment || !Number(body.rating)) throw new Error("Add a rating and comment.");
    const review = { id: `RV-${Date.now()}`, movieId: Number(body.movieId), userName: state.user?.name || "Guest", rating: Math.min(5, Math.max(1, Number(body.rating))), comment: body.comment.trim(), createdAt: new Date().toISOString() };
    state.reviews[review.movieId] = [...(state.reviews[review.movieId] || []), review];
    localStorage.setItem("cw_reviews", JSON.stringify(state.reviews));
    return review;
  }
  if (path === "/api/feedback" && method === "POST") {
    if (!body.message) throw new Error("Message is required");
    state.feedback.push({ id: `FB-${Date.now()}`, ...body, createdAt: new Date().toISOString() });
    localStorage.setItem("cw_feedback", JSON.stringify(state.feedback));
    return { message: "Thank you for your feedback!" };
  }

  function saveAdminActivity(action, details) {
    state.adminActivity.unshift({ id: `LOG-${Date.now()}`, action, details, createdAt: new Date().toISOString() });
    state.adminActivity = state.adminActivity.slice(0, 100);
    localStorage.setItem("mc_admin_activity", JSON.stringify(state.adminActivity));
  }

  function saveAdminNotification(title, message, type) {
    state.adminNotifications.unshift({ id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title, message, type, isRead: false, createdAt: new Date().toISOString() });
    state.adminNotifications = state.adminNotifications.slice(0, 100);
    localStorage.setItem("mc_admin_notifications", JSON.stringify(state.adminNotifications));
  }

  function refreshAdminNotifications() {
    const saved = localStorage.getItem("mc_admin_notifications");
    if (saved === null) return;
    const notifications = JSON.parse(saved);
    if (!Array.isArray(notifications)) throw new Error("Saved admin notification data is invalid.");
    state.adminNotifications = notifications;
  }

  if (path === "/api/admin/notifications" && method === "GET") {
    refreshAdminNotifications();
    const notifications = state.adminNotifications.slice(0, 20);
    return { notifications, unreadCount: state.adminNotifications.filter(item => !item.isRead).length };
  }
  if (path === "/api/admin/notifications/read-all" && method === "PATCH") {
    refreshAdminNotifications();
    state.adminNotifications.forEach(item => { item.isRead = true; });
    localStorage.setItem("mc_admin_notifications", JSON.stringify(state.adminNotifications));
    return { updatedCount: state.adminNotifications.length };
  }
  const demoNotificationMatch = path.match(/^\/api\/admin\/notifications\/([^/]+)\/read$/);
  if (demoNotificationMatch && method === "PATCH") {
    refreshAdminNotifications();
    const notification = state.adminNotifications.find(item => item.id === decodeURIComponent(demoNotificationMatch[1]));
    if (!notification) throw new Error("Notification not found.");
    notification.isRead = true;
    localStorage.setItem("mc_admin_notifications", JSON.stringify(state.adminNotifications));
    return notification;
  }

  if (path === "/api/admin/summary" && method === "GET") {
    const reviews = Object.entries(state.reviews)
      .flatMap(([movieId, items]) => items.map(review => ({ ...review, movieId: Number(movieId) })));
    const analytics = window.CinemaAnalytics.summarize({
      bookings: state.bookings,
      reviews
    }, state.adminMovies, state.siteSettings.branches);
    return {
      ...analytics,
      totalMovies: state.adminMovies.length,
      totalUsers: state.adminUsers.filter(user => user.role !== "admin").length,
      recentActivities: state.adminActivity.slice(0, 8),
    };
  }
  if (path === "/api/admin/movies" && method === "GET") return state.adminMovies;
  if (path === "/api/admin/movies" && method === "POST") {
    const movie = {
      id: Math.max(0, ...state.adminMovies.map(item => Number(item.id) || 0)) + 1,
      title: String(body.title || "").trim(),
      genre: Array.isArray(body.genre) ? body.genre : String(body.genre || "").split(",").map(item => item.trim()).filter(Boolean),
      duration: Number(body.duration),
      releaseDate: body.releaseDate,
      rating: Number(body.rating) || 0,
      status: ["Now Showing", "Coming Soon", "Ended"].includes(body.status) ? body.status : "Now Showing",
      description: String(body.description || "").trim(),
      director: String(body.director || ""),
      cast: Array.isArray(body.cast) ? body.cast : String(body.cast || "").split(",").map(item => item.trim()).filter(Boolean),
      language: "English",
      ratingSource: "Admin",
      poster: body.poster || "assets/images/movies/movie-placeholder.svg",
      backdrop: body.backdrop || body.poster || "assets/images/movies/movie-placeholder.svg"
    };
    if (!movie.title || !movie.description || !movie.duration || !movie.releaseDate) throw new Error("Title, description, duration, and release date are required");
    state.adminMovies.push(movie);
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    state.movies = state.adminMovies;
    saveAdminActivity("Added movie", movie.title);
    const showDate = movie.releaseDate || new Date().toISOString().slice(0, 10);
    const draftShowtime = {
      id: Math.max(100, ...state.adminShowtimes.map(item => Number(item.id) || 0)) + 1,
      movieId: Number(movie.id),
      cinemaId: state.siteSettings.branches[0]?.id || "MC1",
      date: showDate,
      time: "",
      format: "Standard",
      price: Number(body.initialShowtimePrice ?? state.siteSettings.pricing.standard)
    };
    state.adminShowtimes.push(draftShowtime);
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Created draft showtime", `${movie.title} · ${showDate}`);
    return movie;
  }
  if (/^\/api\/admin\/movies\/\d+\/qr$/.test(path) && method === "POST") {
    const movieId = Number(path.split("/")[4]);
    const movie = state.adminMovies.find(item => Number(item.id) === movieId);
    if (!movie) throw new Error("Movie not found");
    const image = options.body instanceof FormData ? options.body.get("qr") : null;
    if (!image || !["image/png", "image/jpeg", "image/webp"].includes(image.type) || image.size > 5 * 1024 * 1024) {
      throw new Error(t("invalidImageFormat"));
    }
    await saveDemoImage(`movie-payment-qr:${movieId}`, image);
    revokeDemoMovieQrUrl(movieId);
    movie.hasQr = true;
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    saveAdminActivity("Updated movie payment QR", movie.title);
    return { qrImage: await demoMovieQrUrl(movieId) };
  }
  if (/^\/api\/admin\/movies\/\d+$/.test(path) && method === "PUT") {
    const id = Number(path.split("/").pop());
    const index = state.adminMovies.findIndex(movie => movie.id === id);
    if (index === -1) throw new Error("Movie not found");
    state.adminMovies[index] = {
      ...state.adminMovies[index],
      ...body,
      genre: Array.isArray(body.genre) ? body.genre : String(body.genre || state.adminMovies[index].genre.join(",")).split(",").map(item => item.trim()).filter(Boolean),
      cast: Array.isArray(body.cast) ? body.cast : String(body.cast || state.adminMovies[index].cast?.join(",") || "").split(",").map(item => item.trim()).filter(Boolean),
      duration: Number(body.duration || state.adminMovies[index].duration),
      rating: Number(body.rating ?? state.adminMovies[index].rating)
    };
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    state.movies = state.adminMovies;
    saveAdminActivity("Updated movie", state.adminMovies[index].title);
    return state.adminMovies[index];
  }
  if (/^\/api\/admin\/movies\/\d+$/.test(path) && method === "DELETE") {
    const id = Number(path.split("/").pop());
    const index = state.adminMovies.findIndex(movie => movie.id === id);
    if (index === -1) throw new Error("Movie not found");
    const removed = state.adminMovies.splice(index, 1)[0];
    if (removed.hasQr) {
      await deleteDemoImage(`movie-payment-qr:${id}`);
      revokeDemoMovieQrUrl(id);
    }
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    saveAdminActivity("Deleted movie", removed.title);
    return { message: "Movie deleted", movie: removed };
  }
  if (path === "/api/admin/showtimes" && method === "GET") return state.adminShowtimes;
  if (path === "/api/admin/showtimes" && method === "POST") {
    if (!body.movieId || !body.cinemaId || !body.date || !body.time || !Number(body.price)) throw new Error("Movie, branch, date, time, and price are required");
    if (!ShowtimeDateTime.isValidShowtime(body.date, body.time)) throw new Error(t("invalidShowtimeData"));
    if (state.adminShowtimes.some(show => show.movieId === Number(body.movieId) && show.cinemaId === body.cinemaId && show.date === body.date && show.time === body.time)) throw new Error("Duplicate showtime");
    const show = { id: Math.max(100, ...state.adminShowtimes.map(item => Number(item.id) || 0)) + 1, movieId: Number(body.movieId), cinemaId: body.cinemaId, date: body.date, time: body.time, format: body.format || "Standard", price: Number(body.price) };
    state.adminShowtimes.push(show);
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Created showtime", `${body.date} ${body.time}`);
    return show;
  }
  if (/^\/api\/admin\/showtimes\/\d+$/.test(path) && method === "PUT") {
    const id = Number(path.split("/").pop());
    const index = state.adminShowtimes.findIndex(show => show.id === id);
    if (index === -1) throw new Error("Showtime not found");
    const updatedDate = body.date ?? state.adminShowtimes[index].date;
    const updatedTime = body.time ?? state.adminShowtimes[index].time;
    if (!ShowtimeDateTime.isValidShowtime(updatedDate, updatedTime)) throw new Error(t("invalidShowtimeData"));
    const duplicate = state.adminShowtimes.some((show, showIndex) => showIndex !== index && show.movieId === Number(body.movieId ?? show.movieId) && show.cinemaId === (body.cinemaId ?? show.cinemaId) && show.date === (body.date ?? show.date) && show.time === (body.time ?? show.time));
    if (duplicate) throw new Error("Duplicate showtime");
    state.adminShowtimes[index] = { ...state.adminShowtimes[index], ...body, movieId: Number(body.movieId ?? state.adminShowtimes[index].movieId), price: Number(body.price ?? state.adminShowtimes[index].price) };
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Updated showtime", String(id));
    return state.adminShowtimes[index];
  }
  if (/^\/api\/admin\/showtimes\/\d+$/.test(path) && method === "DELETE") {
    const id = Number(path.split("/").pop());
    const index = state.adminShowtimes.findIndex(show => show.id === id);
    if (index === -1) throw new Error("Showtime not found");
    state.adminShowtimes.splice(index, 1);
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Deleted showtime", String(id));
    return { message: "Showtime deleted" };
  }
  if (path === "/api/admin/users" && method === "GET") return state.adminUsers;
  if (/^\/api\/admin\/users\/[^/]+$/.test(path) && method === "PATCH") {
    const id = decodeURIComponent(path.split("/").pop());
    const user = state.adminUsers.find(item => String(item.id) === id);
    if (!user) throw new Error("User not found");
    if (body.role && !["user", "admin"].includes(body.role)) throw new Error("Invalid role");
    if (user.role === "admin" && body.role === "user") {
      const admins = state.adminUsers.filter(item => item.role === "admin" && !item.blocked);
      if (admins.length <= 1) throw new Error("Cannot remove the last active administrator");
    }
    if (body.role) user.role = body.role;
    if (typeof body.blocked === "boolean") user.blocked = body.blocked;
    if (typeof body.password === "string") user.password = body.password;
    localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    saveAdminActivity("Updated user", user.email);
    const { password, ...safeUser } = user;
    return safeUser;
  }
  if (/^\/api\/admin\/users\/[^/]+$/.test(path) && method === "DELETE") {
    const id = decodeURIComponent(path.split("/").pop());
    const user = state.adminUsers.find(item => String(item.id) === id);
    if (!user) throw new Error("User not found");
    if (user.role === "admin") {
      const admins = state.adminUsers.filter(item => item.role === "admin" && !item.blocked);
      if (admins.length <= 1) throw new Error("Cannot delete the last active administrator");
    }
    state.adminUsers = state.adminUsers.filter(item => String(item.id) !== id);
    localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    saveAdminActivity("Deleted user", user.email);
    return { message: "User deleted" };
  }
  if (path === "/api/admin/bookings" && method === "GET") return state.bookings;
  if (/^\/api\/admin\/bookings\/.+$/.test(path) && method === "PATCH") {
    const code = decodeURIComponent(path.split("/").pop());
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Booking not found");
    booking.status = ["confirmed", "cancelled", "completed"].includes(body.status) ? body.status : booking.status;
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    saveAdminActivity("Updated booking", booking.code);
    return booking;
  }
  if (path === "/api/admin/payments" && method === "GET") {
    return state.bookings.map(booking => {
      const movie = state.adminMovies.find(item => Number(item.id) === Number(booking.movieId));
      const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
      const customer = state.adminUsers.find(item => String(item.id) === String(booking.userId));
      return {
        code: booking.code,
        customerName: booking.customerName || "Customer",
        customerEmail: booking.customerEmail || customer?.email || "",
        movieTitle: movie?.title || "Unknown movie",
        cinemaName: cinema?.name || booking.cinemaId || "Unknown branch",
        showDate: booking.date,
        showtime: booking.time,
        seats: Array.isArray(booking.seats) ? booking.seats : [],
        amount: Number(booking.total) || 0,
        status: booking.status,
        screenshotUrl: booking.screenshot ? `/api/admin/payments/${encodeURIComponent(booking.code)}/screenshot` : null
      };
    });
  }
  const paymentActionMatch = /^\/api\/admin\/payments\/([^/]+)\/(confirm|reject)$/.exec(path);
  if (paymentActionMatch && method === "POST") {
    const code = decodeURIComponent(paymentActionMatch[1]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Payment not found");
    if (!booking.screenshot) throw new Error("No payment receipt was uploaded for this booking");
    if (booking.status !== "Pending Verification") throw new Error("This payment is not awaiting verification");
    if (paymentActionMatch[2] === "confirm") {
      booking.status = "Ticket Issued";
      booking.paymentConfirmedAt = new Date().toISOString();
      booking.ticketIssuedAt = booking.paymentConfirmedAt;
      saveAdminActivity("Confirmed payment", booking.code);
    } else {
      const reason = String(body.reason || "").trim();
      if (!reason) throw new Error("Enter a reason for rejecting this payment");
      booking.status = "Payment Rejected";
      booking.rejectionReason = reason;
      booking.paymentRejectedAt = new Date().toISOString();
      saveAdminActivity("Rejected payment", `${booking.code}: ${reason}`);
    }
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return booking;
  }
  const ticketUseMatch = /^\/api\/admin\/tickets\/([^/]+)\/use$/.exec(path);
  if (ticketUseMatch && method === "POST") {
    const code = decodeURIComponent(ticketUseMatch[1]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Ticket not found");
    if (booking.status !== "Ticket Issued") {
      throw new Error(booking.status === "Ticket Used" ? "This ticket has already been used" : "This ticket is not valid for entry");
    }
    if (!ShowtimeDateTime.isValidShowtime(booking.date, booking.time)) {
      throw new Error("This ticket has invalid showtime information");
    }
    if (!ShowtimeDateTime.isUpcomingShowtime(booking.date, booking.time)) {
      throw new Error("This ticket has expired");
    }
    booking.status = "Ticket Used";
    booking.usedAt = new Date().toISOString();
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    saveAdminActivity("Used ticket", booking.code);
    return { message: "Ticket validated and marked as used", ticket: booking };
  }
  const ticketLookupMatch = /^\/api\/admin\/tickets\/([^/]+)$/.exec(path);
  if (ticketLookupMatch && method === "GET") {
    const code = decodeURIComponent(ticketLookupMatch[1]);
    const booking = state.bookings.find(item => item.code.toLowerCase() === code.toLowerCase());
    if (!booking) throw new Error("No ticket was found with that code");
    const movie = state.adminMovies.find(item => Number(item.id) === Number(booking.movieId));
    const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
    return {
      code: booking.code,
      movieTitle: movie?.title || "Unknown movie",
      cinemaName: cinema?.name || booking.cinemaId || "Unknown branch",
      showDate: booking.date,
      showtime: booking.time,
      seats: Array.isArray(booking.seats) ? booking.seats : [],
      amount: Number(booking.total) || 0,
      status: booking.status,
      usedAt: booking.usedAt || null
    };
  }
  if ((path === "/api/admin/resale" || path.startsWith("/api/admin/resale?")) && method === "GET") {
    const params = new URLSearchParams(path.split("?")[1] || "");
    const context = getDemoResaleContext();
    return {
      ...window.ResaleDemoService.getAdminOverview(context),
      listings: window.ResaleDemoService.getAdminListings({
        status: params.get("status") || "all",
        search: params.get("search") || ""
      }, context)
    };
  }
  if ((path === "/api/admin/resale/transactions" || path.startsWith("/api/admin/resale/transactions?")) && method === "GET") {
    const params = new URLSearchParams(path.split("?")[1] || "");
    return window.ResaleDemoService.getAdminTransactions({
      search: params.get("search") || "",
      cinemaId: params.get("cinemaId") || ""
    }, getDemoResaleContext());
  }
  const adminResaleActionMatch = /^\/api\/admin\/resale\/transactions\/([^/]+)\/(confirm-payment|reject-payment|confirm-payout)$/.exec(path);
  if (adminResaleActionMatch && method === "POST") {
    const transactionId = decodeURIComponent(adminResaleActionMatch[1]);
    const context = getDemoResaleContext();
    const transaction = window.ResaleDemoService.getAdminTransactions({}, context)
      .find(item => item.id === transactionId);
    if (!transaction) throw new Error("Resale payment request not found.");
    let result;
    if (adminResaleActionMatch[2] === "confirm-payment") {
      if (!transaction.paymentReceiptKey || !await readDemoImage(transaction.paymentReceiptKey)) {
        throw new Error("The buyer's payment receipt is unavailable.");
      }
      result = window.ResaleDemoService.confirmBuyerPayment(transactionId, context);
      saveAdminActivity("Verified resale buyer payment", transactionId);
    } else if (adminResaleActionMatch[2] === "reject-payment") {
      result = window.ResaleDemoService.rejectBuyerPayment(transactionId, body.reason, context);
      saveAdminActivity("Rejected resale buyer payment", transactionId);
    } else {
      if (!transaction.payoutQrKey || !await readDemoImage(transaction.payoutQrKey)) {
        throw new Error("The seller's payout QR is unavailable.");
      }
      result = window.ResaleDemoService.completeSellerPayout(transactionId, context);
      saveAdminActivity("Paid resale seller and transferred ticket", transactionId);
    }
    return result;
  }
  const adminResaleCancelMatch = /^\/api\/admin\/resale\/listings\/([^/]+)\/cancel$/.exec(path);
  if (adminResaleCancelMatch && method === "POST") {
    const listing = window.ResaleDemoService.adminCancelListing(
      decodeURIComponent(adminResaleCancelMatch[1]),
      getDemoResaleContext()
    );
    saveAdminActivity("Cancelled resale listing", listing.id);
    return listing;
  }
  if (path === "/api/admin/reviews" && method === "GET") {
    return Object.entries(state.reviews).flatMap(([movieId, reviews]) => reviews.map(review => ({ ...review, movieId: Number(movieId) })));
  }
  if (/^\/api\/admin\/reviews\/[^/]+$/.test(path) && method === "DELETE") {
    const id = decodeURIComponent(path.split("/").pop());
    let removed = null;
    Object.keys(state.reviews).forEach(movieId => {
      const index = state.reviews[movieId].findIndex(review => String(review.id) === id);
      if (index !== -1) removed = state.reviews[movieId].splice(index, 1)[0];
    });
    if (!removed) throw new Error("Review not found");
    localStorage.setItem("cw_reviews", JSON.stringify(state.reviews));
    saveAdminActivity("Deleted review", removed.id);
    return { message: "Review deleted" };
  }
  if (path === "/api/admin/feedback" && method === "GET") return state.feedback;
  if (path === "/api/admin/logs" && method === "GET") return state.adminActivity;
  if (path === "/api/admin/settings" && method === "GET") {
    return { ...state.siteSettings, paymentQrImage: await demoPaymentQrUrl() };
  }
  if (path === "/api/admin/settings" && method === "PUT") {
    state.siteSettings = window.CinemaSiteSettings.mergeSiteSettings(body, state.movies);
    localStorage.setItem("mc_admin_settings", JSON.stringify(state.siteSettings));
    applySiteSettings();
    saveAdminActivity("Updated website settings", "Website settings");
    return state.siteSettings;
  }
  if (path === "/api/admin/payment-qr" && method === "POST") {
    const image = options.body instanceof FormData ? options.body.get("qr") : null;
    if (!image || !["image/png", "image/jpeg", "image/webp"].includes(image.type) || image.size > 5 * 1024 * 1024) {
      throw new Error(t("invalidImageFormat"));
    }
    await saveDemoImage("cinema-payment-qr", image);
    revokeDemoPaymentQrUrl();
    localStorage.removeItem("mc_demo_payment_qr_removed");
    saveAdminActivity("Updated payment QR", image.name);
    return { qrImage: await demoPaymentQrUrl() };
  }
  if (path === "/api/admin/payment-qr" && method === "DELETE") {
    await deleteDemoImage("cinema-payment-qr");
    revokeDemoPaymentQrUrl();
    localStorage.setItem("mc_demo_payment_qr_removed", "true");
    saveAdminActivity("Removed payment QR", "Cinema payment QR");
    return { qrImage: "" };
  }
  throw new Error("This preview action is not available");
}
