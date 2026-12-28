window.WatchlistService = {
  list: () => fetch("/api/watchlist", { headers: { Authorization: `Bearer ${window.AuthService?.getToken() || ""}` } }).then(response => response.json())
};
