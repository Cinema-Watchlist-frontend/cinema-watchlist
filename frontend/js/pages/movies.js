async function moviesRoute() {
  if (!state.movies.length) state.movies = await api("/api/movies");
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Discover</div><h2 style="font-size:32px;margin-top:8px">Movies</h2></div></div>
    <div class="toolbar">
      <div class="search-field"><span>⌕</span><input id="movieSearch" placeholder="${t("searchMovies")}" autocomplete="off"></div>
      <select class="filter-select" id="genreFilter"><option value="">All genres</option>${[...new Set(state.movies.flatMap(movie => movie.genre))].sort().map(genre => `<option>${genre}</option>`).join("")}</select>
      <select class="filter-select" id="ratingFilter"><option value="">Any rating</option><option value="8">8.0+</option><option value="7">7.0+</option></select>
      <select class="filter-select" id="statusFilter"><option value="">Any status</option><option>Popular</option><option>Top Rated</option><option>Now Showing</option><option>Classic</option></select>
      <select class="filter-select" id="yearFilter"><option value="">Any year</option>${[...new Set(state.movies.map(movie => new Date(movie.releaseDate).getFullYear()))].sort((a,b)=>b-a).map(year => `<option value="${year}">${year}</option>`).join("")}</select>
      <select class="filter-select" id="decadeFilter"><option value="">Any decade</option><option value="2020">2020s</option><option value="2010">2010s</option><option value="2000">2000s</option><option value="1990">1990s</option><option value="1970">1970s</option></select>
      <select class="filter-select" id="sortFilter"><option value="rating">Highest rated</option><option value="popularity">Most popular</option><option value="title">Title A-Z</option><option value="newest">Newest year</option><option value="oldest">Oldest year</option></select>
    </div>
    <div class="results-count" id="resultsCount"></div>
    <div class="movie-grid" id="movieGrid"></div>
  </div>`;
  function render() {
    const search = document.getElementById("movieSearch").value.toLowerCase();
    const genre = document.getElementById("genreFilter").value;
    const rating = Number(document.getElementById("ratingFilter").value);
    const status = document.getElementById("statusFilter").value;
    const year = document.getElementById("yearFilter").value;
    const decade = document.getElementById("decadeFilter").value;
    const sort = document.getElementById("sortFilter").value;
    let filtered = state.movies.filter(movie =>
      (!search || `${movie.title} ${movie.genre.join(" ")}`.toLowerCase().includes(search)) &&
      (!genre || movie.genre.includes(genre)) &&
      (!rating || movie.rating >= rating) &&
      (!status || movie.status === status) &&
      (!year || String(new Date(movie.releaseDate).getFullYear()) === year) &&
      (!decade || String(new Date(movie.releaseDate).getFullYear()).startsWith(decade)));
    filtered.sort((a,b) => sort === "title"
      ? a.title.localeCompare(b.title)
      : sort === "newest"
        ? new Date(b.releaseDate)-new Date(a.releaseDate)
        : sort === "oldest"
          ? new Date(a.releaseDate)-new Date(b.releaseDate)
          : sort === "popularity"
            ? (b.category === "Popular" ? 1 : 0) - (a.category === "Popular" ? 1 : 0) || b.rating-a.rating
            : b.rating-a.rating);
    document.getElementById("resultsCount").textContent = `${filtered.length} movie${filtered.length === 1 ? "" : "s"} found`;
    document.getElementById("movieGrid").innerHTML = filtered.length ? filtered.map(movieCard).join("") : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">⌕</div><h3>No movies found</h3><p>Try changing your search or filters.</p></div>`;
    bindSaveButtons();
  }
  ["movieSearch","genreFilter","ratingFilter","statusFilter","yearFilter","decadeFilter","sortFilter"].forEach(id => document.getElementById(id).addEventListener(id === "movieSearch" ? "input" : "change", render));
  render();
}

async function trendingRoute() {
  if (!state.movies.length) state.movies = await api("/api/movies");
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">${t("navTrending")}</div><h2 style="font-size:32px;margin-top:8px">${t("trendingMovies")}</h2></div></div>
    <div class="movie-grid">${state.movies.filter(movie => movie.category === "Trending").map(movieCard).join("")}</div>
  </div>`;
  bindSaveButtons();
}

async function catalogRoute(type) {
  if (!state.movies.length) state.movies = await api("/api/movies");
  let title = "Movies";
  let eyebrow = "Mythic Cinema";
  let movies = state.movies;
  if (type === "new-releases") {
    title = "New Releases";
    eyebrow = "Recently Added";
    movies = [...state.movies]
      .filter(movie => movie.category === "Recently Added" || movie.status === "Now Showing")
      .sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));
  } else if (type === "popular") {
    title = "Popular Movies";
    eyebrow = "Most watched";
    movies = [...state.movies].sort((a, b) => b.rating - a.rating);
  }
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">${eyebrow}</div><h2 style="font-size:32px;margin-top:8px">${title}</h2></div></div>
    <div class="movie-grid">${movies.length ? movies.map(movieCard).join("") : `<div class="empty-state" style="grid-column:1/-1"><h3>No movies found</h3></div>`}</div>
  </div>`;
  bindSaveButtons();
}

async function genresRoute(query) {
  if (!state.movies.length) state.movies = await api("/api/movies");
  const genre = decodeURIComponent(String(query || "").replace(/^\?/, "").trim());
  const normalizedGenre = genre ? genre.charAt(0).toUpperCase() + genre.slice(1).toLowerCase() : "";
  const matches = normalizedGenre
    ? state.movies.filter(movie => movie.genre.some(item => item.toLowerCase() === normalizedGenre.toLowerCase()))
    : state.movies;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Browse by genre</div><h2 style="font-size:32px;margin-top:8px">${normalizedGenre || "All Genres"} Movies</h2></div></div>
    <div class="genre-pills">${["Action","Adventure","Comedy","Horror","Romance","Drama","Science Fiction"].map(item => `<a class="tab ${item.toLowerCase() === normalizedGenre.toLowerCase() ? "active" : ""}" href="#/genres?${encodeURIComponent(item)}">${item}</a>`).join("")}</div>
    <div class="movie-grid">${matches.length ? matches.map(movieCard).join("") : `<div class="empty-state" style="grid-column:1/-1"><h3>No movies found in this genre</h3></div>`}</div>
  </div>`;
  bindSaveButtons();
}

async function showtimesRoute() {
  const [movies, cinemas, showtimes] = await Promise.all([api("/api/movies"), api("/api/cinemas"), api("/api/showtimes")]);
  const scheduledMovieIds = new Set(showtimes.map(show => String(show.movieId)));
  const pendingMovies = movies.filter(movie =>
    movie.status !== "Ended" && !scheduledMovieIds.has(String(movie.id))
  );
  const pendingMovieIds = new Set(pendingMovies.map(movie => String(movie.id)));
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const preselected = params.get("movie");
  const preselectedBranch = params.get("branch") || state.branchId;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Plan your movie night</div><h2 style="font-size:32px;margin-top:8px">Cinema showtimes</h2></div></div>
    <div class="toolbar">
      <select class="filter-select" id="showMovie"><option value="">All movies</option>${movies.map(movie => `<option value="${movie.id}" ${String(movie.id) === preselected ? "selected" : ""}>${escapeHtml(movie.title)}${pendingMovieIds.has(String(movie.id)) ? " · Time not set" : ""}</option>`).join("")}</select>
      <select class="filter-select" id="showCinema"><option value="">All branches</option>${cinemas.map(cinema => `<option value="${cinema.id}" ${cinema.id === preselectedBranch ? "selected" : ""}>${escapeHtml(cinema.name)}</option>`).join("")}</select>
    </div>
    <div id="showDateFilters"></div>
    <p class="showtime-date-warning hidden" id="showtimeWarning"></p>
    <div id="showtimeResults" class="panel"></div>
  </div>`;
  let selectedDate = "";
  const dateStorageKey = "mc_showtime_date_all";
  function render() {
    const movieId = document.getElementById("showMovie").value;
    const cinemaId = document.getElementById("showCinema").value;
    if (cinemaId) {
      state.branchId = cinemaId;
      localStorage.setItem("mc_branch", cinemaId);
    }
    const filtered = showtimes.filter(show => (!movieId || String(show.movieId) === movieId) && (!cinemaId || String(show.cinemaId) === cinemaId));
    const invalidCount = filtered.filter(show => !ShowtimeDateTime.isValidShowtime(show.date, show.time)).length;
    const upcoming = filtered.filter(show => ShowtimeDateTime.isUpcomingShowtime(show.date, show.time));
    const dates = ShowtimeDateTime.getUpcomingShowtimeDateKeys(upcoming);
    if (!dates.includes(selectedDate)) selectedDate = getInitialShowtimeDate(dates, dateStorageKey);
    renderShowtimeDateFilters(document.getElementById("showDateFilters"), dates, selectedDate, date => {
      selectedDate = date;
      localStorage.setItem(dateStorageKey, date);
      render();
    });
    const warning = document.getElementById("showtimeWarning");
    warning.textContent = invalidCount ? t("invalidShowtimesHidden") : "";
    warning.classList.toggle("hidden", !invalidCount);
    const selectedShowtimes = upcoming.filter(show => show.date === selectedDate);
    const showtimeRows = selectedShowtimes.map(show => {
      const startingPrice = window.CinemaSiteSettings.calculateTicketPrice(["C5"], show, state.siteSettings).total;
      const dateParts = ShowtimeDateTime.formatShowtimeDateParts(show.date, show.time, state.language);
      const branchName = (show.cinema?.name || "Unknown branch").replace(/^[A-Z]{2}\s*\d+\s*[–—-]\s*/, "");
      const timeBlock = dateParts
        ? `<div class="showtime-time-block"><div class="showtime-date-badge"><span>${escapeHtml(dateParts.weekday)}</span><strong>${escapeHtml(dateParts.day)}</strong><small>${escapeHtml(dateParts.month)} ${escapeHtml(dateParts.year)}</small></div><strong class="showtime-time-value">${escapeHtml(dateParts.time)}</strong></div>`
        : `<strong class="time">${escapeHtml(t("invalidShowtimeData"))}</strong>`;
      return `<div class="showtime-row"><div><strong>${escapeHtml(show.movie?.title || "Unknown movie")}</strong><span>${escapeHtml(show.cinema?.id || show.cinemaId)} — ${escapeHtml(branchName)} · ${escapeHtml(show.cinema?.location || "")} · ${escapeHtml(show.format)}</span></div>${timeBlock}<strong>From $${startingPrice.toFixed(2)}</strong><a class="button primary" href="#/booking/${encodeURIComponent(show.id)}" ${state.siteSettings.bookingEnabled ? "" : "aria-disabled=\"true\""}>${state.siteSettings.bookingEnabled ? "Select seats" : "Bookings paused"}</a></div>`;
    }).join("");
    const visiblePendingMovies = pendingMovies.filter(movie => !movieId || String(movie.id) === movieId);
    const pendingMarkup = visiblePendingMovies.length ? `<section class="showtime-pending-section" aria-labelledby="showtimePendingHeading">
      <div class="showtime-pending-heading"><div><span class="eyebrow">Scheduling in progress</span><h3 id="showtimePendingHeading">Showtimes not announced yet</h3><p>The cinema team will set the screening time before tickets can be booked.</p></div><span class="showtime-pending-count">${visiblePendingMovies.length} ${visiblePendingMovies.length === 1 ? "movie" : "movies"}</span></div>
      <div class="showtime-pending-grid">${visiblePendingMovies.map(movie => `<article class="showtime-pending-card">
        <img src="${escapeHtml(movie.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(movie.title)} poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'">
        <div class="showtime-pending-copy"><strong>${escapeHtml(movie.title)}</strong><span>${escapeHtml(Array.isArray(movie.genre) ? movie.genre.join(", ") : movie.genre || "")}</span></div>
        <span class="showtime-pending-status">Time not set</span>
      </article>`).join("")}</div>
    </section>` : "";
    const emptyMarkup = `<div class="empty-state"><h3>${escapeHtml(t("noUpcomingShowtimes"))}</h3><p>${escapeHtml(t("noShowtimesForSelectedDate"))}</p></div>`;
    document.getElementById("showtimeResults").innerHTML = `${showtimeRows}${pendingMarkup}${showtimeRows || pendingMarkup ? "" : emptyMarkup}`;
  }
  ["showMovie","showCinema"].forEach(id => document.getElementById(id).addEventListener("change", render));
  render();
}
