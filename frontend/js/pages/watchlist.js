async function watchlistRoute() {
  if (!(await requireAuth())) return;
  await loadPersonalData();
  let tab = "want";
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">My collection</div><h2 style="font-size:32px;margin-top:8px">Watchlist</h2></div></div>
    <div class="toolbar"><div class="search-field"><span>⌕</span><input id="watchSearch" placeholder="Search your watchlist..."></div></div>
    <div class="watchlist-tabs"><button class="tab active" data-tab="want">Want to Watch</button><button class="tab" data-tab="watched">Watched</button></div>
    <div class="movie-grid" id="watchGrid"></div>
  </div>`;
  function render() {
    const query = document.getElementById("watchSearch").value.toLowerCase();
    const entries = state.watchlist.filter(item => item.category === tab && (!query || state.movies.find(movie => movie.id === item.movieId)?.title.toLowerCase().includes(query)));
    document.getElementById("watchGrid").innerHTML = entries.length ? entries.map(item => {
      const movie = state.movies.find(entry => entry.id === item.movieId);
      if (!movie) return "";
      return `<article class="movie-card"><a class="poster-wrap" href="#/movie/${movie.id}"><img src="${movie.poster}" alt="${escapeHtml(movie.title)} official poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'"><span class="card-rating">${item.rating ? `★ ${item.rating}` : "Not rated"}</span></a><button class="card-save saved" data-save="${movie.id}" aria-label="Remove">✓</button><h3><a href="#/movie/${movie.id}">${escapeHtml(movie.title)}</a></h3><p>${tab === "want" ? `<button class="link-button" style="color:var(--gold)" data-mark-watched="${movie.id}">Mark as watched</button> · ` : ""}<button class="link-button" style="color:var(--gold)" data-rate="${movie.id}">${item.rating ? "Update rating" : "Rate movie"}</button></p></article>`;
    }).join("") : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">☆</div><h3>${tab === "want" ? "Your want-to-watch list is empty" : "No watched movies yet"}</h3><p><a class="button primary" href="#/movies">Discover movies</a></p></div>`;
    bindSaveButtons();
    document.querySelectorAll("[data-rate]").forEach(button => button.addEventListener("click", () => {
      const item = state.watchlist.find(entry => Number(entry.movieId) === Number(button.dataset.rate));
      openRate(button.dataset.rate, item?.rating || 0);
    }));
    document.querySelectorAll("[data-mark-watched]").forEach(button => button.addEventListener("click", async () => {
      try {
        await api("/api/watchlist", { method: "POST", body: JSON.stringify({ movieId: Number(button.dataset.markWatched), category: "watched" }) });
        await loadPersonalData();
        tab = "watched";
        document.querySelectorAll("[data-tab]").forEach(item => item.classList.toggle("active", item.dataset.tab === tab));
        render();
      } catch (error) {
        toast(error.message, "error");
      }
    }));
  }
  async function openRate(movieId, currentRating = 0) {
    openModal(`<h2>Rate this movie</h2><div class="form-grid" style="grid-template-columns:repeat(5,1fr)" id="starPicker">${[1,2,3,4,5].map(star => `<button class="choice ${star <= currentRating ? "active" : ""}" data-star="${star}" style="text-align:center">★<span>${star}</span></button>`).join("")}</div><button class="button primary full" style="margin-top:16px" id="saveRating" ${currentRating ? "" : "disabled"}>Save rating</button>`);
    let rating = Number(currentRating);
    document.querySelectorAll("[data-star]").forEach(button => button.addEventListener("click", () => {
      rating = Number(button.dataset.star);
      document.querySelectorAll("[data-star]").forEach((item, index) => item.classList.toggle("active", index < rating));
      document.getElementById("saveRating").disabled = false;
    }));
    document.getElementById("saveRating").addEventListener("click", async event => {
      const saveButton = event.currentTarget;
      saveButton.disabled = true;
      try {
        await api(`/api/watchlist/${movieId}/rating`, { method: "PUT", body: JSON.stringify({ rating }) });
        await loadPersonalData();
        closeModal();
        toast("Rating saved");
        render();
      } catch (error) {
        toast(error.message, "error");
        saveButton.disabled = false;
      }
    });
  }
  document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => {
    tab = button.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach(item => item.classList.toggle("active", item === button));
    render();
  }));
  document.getElementById("watchSearch").addEventListener("input", render);
  render();
}
