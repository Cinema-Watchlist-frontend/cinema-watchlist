async function detailsRoute(id) {
  const movie = await api(`/api/movies/${id}`);
  const reviews = await api(`/api/reviews/${id}`).catch(() => []);
  const movieShowtimes = (movie.cinemas || []).flatMap(cinema => (cinema.showtimes || []).map(show => ({ ...show, cinema })));
  const genres = Array.isArray(movie.genre) ? movie.genre : [];
  const cast = Array.isArray(movie.cast) ? movie.cast : [];
  app.innerHTML = `
    <section class="details-hero" style="background-image:url('${movie.backdrop}')">
      <div class="details-layout">
        <img class="details-poster" src="${movie.poster}" alt="${escapeHtml(movie.title)} official poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'">
        <div class="details-info">
          <div class="eyebrow">${genres.join(" · ")}</div>
          <h1>${escapeHtml(movie.title)}</h1>
          <div class="hero-meta"><span class="rating-pill">★ ${movie.rating}</span><span>${movie.duration} min</span><span>${new Date(movie.releaseDate).getFullYear()}</span><span>${movie.status}</span></div>
          <p>${escapeHtml(movie.description)}</p>
          <div class="hero-meta"><span>Directed by ${escapeHtml(movie.director || "")}</span><span>${escapeHtml(movie.language || "")}</span><span>${escapeHtml(cast.join(", "))}</span></div>
          <p style="margin-top:8px;color:var(--muted);font-size:12px">Rating: ${movie.rating}/10 · ${escapeHtml(movie.ratingSource)}</p>
          <div class="hero-actions"><a class="button primary" href="#/showtimes?movie=${movie.id}">Buy tickets</a><button class="button ghost" id="detailSave">＋ Watchlist</button></div>
        </div>
      </div>
    </section>
    <div class="page">
      <div class="details-body">
        <section class="panel">
          <h3>Showtimes</h3>
          <div id="movieShowtimeFilters"></div>
          <p class="showtime-date-warning hidden" id="movieShowtimeWarning"></p>
          <div class="showtime-list" id="movieShowtimeList"></div>
        </section>
        <aside class="panel">
          <h3>Audience reviews</h3>
          <button class="button primary full" id="writeReview">Write a review</button>
          <div class="review-list">
            ${reviews.length ? reviews.map(review => `<div class="review"><div class="review-head"><strong>${escapeHtml(review.userName)}</strong><span style="color:var(--gold)">★ ${review.rating}</span></div><p>${escapeHtml(review.comment)}</p></div>`).join("") : `<div class="review"><div class="review-head"><strong>Maya Chen</strong><span style="color:var(--gold)">★ 5</span></div><p>A must-see experience. The visuals and sound are unforgettable.</p></div>`}
          </div>
        </aside>
      </div>
      <section class="panel discussion-panel" id="movieDiscussion" aria-label="${t("discussionComments")}"></section>
    </div>`;
  let selectedDate = "";
  const dateStorageKey = `mc_showtime_date_movie_${movie.id}`;
  function renderMovieShowtimes() {
    const now = new Date();
    const validShowtimes = movieShowtimes.filter(show => ShowtimeDateTime.isValidShowtime(show.date, show.time));
    const invalidCount = movieShowtimes.length - validShowtimes.length;
    const upcoming = validShowtimes.filter(show => ShowtimeDateTime.isUpcomingShowtime(show.date, show.time, now));
    const dates = ShowtimeDateTime.getUpcomingShowtimeDateKeys(upcoming, now);
    if (!dates.includes(selectedDate)) selectedDate = getInitialShowtimeDate(dates, dateStorageKey);
    renderShowtimeDateFilters(document.getElementById("movieShowtimeFilters"), dates, selectedDate, date => {
      selectedDate = date;
      localStorage.setItem(dateStorageKey, date);
      renderMovieShowtimes();
    });
    const warning = document.getElementById("movieShowtimeWarning");
    warning.textContent = invalidCount ? t("invalidShowtimesHidden") : "";
    warning.classList.toggle("hidden", !invalidCount);
    const shows = upcoming.filter(show => show.date === selectedDate);
    document.getElementById("movieShowtimeList").innerHTML = shows.length ? shows.map(show => {
      const dateParts = ShowtimeDateTime.formatShowtimeDateParts(show.date, show.time, state.language);
      const branchName = show.cinema.name.replace(/^[A-Z]{2}\s*\d+\s*[–—-]\s*/, "");
      const timeBlock = dateParts
        ? `<div class="showtime-time-block"><div class="showtime-date-badge"><span>${escapeHtml(dateParts.weekday)}</span><strong>${escapeHtml(dateParts.day)}</strong><small>${escapeHtml(dateParts.month)} ${escapeHtml(dateParts.year)}</small></div><strong class="showtime-time-value">${escapeHtml(dateParts.time)}</strong></div>`
        : `<strong class="time">${escapeHtml(t("invalidShowtimeData"))}</strong>`;
      return `<div class="showtime-row"><div><strong>${escapeHtml(show.cinema.id || show.cinemaId)} — ${escapeHtml(branchName)}</strong><span>${escapeHtml(show.cinema.location)} · ${escapeHtml(show.format)}</span></div>${timeBlock}<strong>$${Number(show.price).toFixed(2)}</strong><a class="button primary" href="#/booking/${encodeURIComponent(show.id)}">Book</a></div>`;
    }).join("") : `<div class="empty-state"><h3>${escapeHtml(t("noUpcomingShowtimes"))}</h3><p>${escapeHtml(t("noShowtimesForSelectedDate"))}</p></div>`;
  }
  renderMovieShowtimes();
  window.MovieDiscussion.mount({
    movieId: Number(id), movie, user: state.user, request: api, onAuth: requireAuth,
    notify: toast, t, language: state.language
  });
  document.getElementById("detailSave").addEventListener("click", () => toggleWatchlist(movie.id));
  document.getElementById("writeReview").addEventListener("click", async () => {
    if (!(await requireAuth())) return;
    openModal(`<h2>Write a review</h2><div class="form-field"><label>Rating</label><select id="reviewRating" class="form-control" style="width:100%"><option value="5">5 - Excellent</option><option value="4">4 - Very good</option><option value="3">3 - Good</option><option value="2">2 - Fair</option><option value="1">1 - Poor</option></select></div><div class="form-field"><label>Your review</label><textarea id="reviewComment" class="form-control" style="width:100%" placeholder="Share your thoughts..."></textarea></div><button class="button primary full" id="submitReview">Post review</button>`);
    document.getElementById("submitReview").addEventListener("click", async () => {
      try {
        await api("/api/reviews", { method: "POST", body: JSON.stringify({ movieId: movie.id, rating: document.getElementById("reviewRating").value, comment: document.getElementById("reviewComment").value }) });
        closeModal(); toast("Review posted"); route();
      } catch (error) { toast(error.message, "error"); }
    });
  });
}
