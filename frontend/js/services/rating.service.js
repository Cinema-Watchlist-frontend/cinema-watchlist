window.RatingService = {
  save: (movieId, rating) => fetch(`/api/watchlist/${movieId}/rating`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${window.AuthService?.getToken() || ""}` },
    body: JSON.stringify({ rating })
  }).then(response => response.json())
};
