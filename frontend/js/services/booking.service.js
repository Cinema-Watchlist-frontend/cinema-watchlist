window.BookingService = {
  create: payload => fetch("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${window.AuthService?.getToken() || ""}` },
    body: JSON.stringify(payload)
  }).then(response => response.json())
};
