window.AuthService = {
  getToken: () => localStorage.getItem("cw_token") || "",
  getUser: () => JSON.parse(localStorage.getItem("cw_user") || "null")
};
