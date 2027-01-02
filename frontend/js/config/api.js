const query = new URLSearchParams(window.location.search);
const browserDemo = query.get("demo") === "1";
const localHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const configuredBaseUrl = query.get("api") || window.localStorage.getItem("cw_api_url") || "http://localhost:5000";
const useBackend = !browserDemo;

window.CinemaAPI = {
  liveServerBackend: localHost && useBackend,
  demoMode: browserDemo,
  baseUrl: useBackend ? configuredBaseUrl.replace(/\/$/, "") : "",
  setBaseUrl(url) {
    const normalized = String(url || "").trim().replace(/\/$/, "");
    if (!/^https?:\/\//i.test(normalized)) throw new Error("API URL must start with http:// or https://");
    window.localStorage.setItem("cw_api_url", normalized);
    this.baseUrl = normalized;
    this.demoMode = false;
  }
};
