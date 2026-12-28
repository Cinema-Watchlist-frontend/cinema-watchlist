const localHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const localBackend = localHost && window.location.port === "3000";
const liveServer = localHost && !localBackend;
const query = new URLSearchParams(window.location.search);
const browserDemo = query.get("demo") === "1";
const backendRequested = query.get("backend") === "1";
const useBackend = localBackend || (liveServer && backendRequested && !browserDemo);

window.CinemaAPI = {
  liveServerBackend: liveServer && useBackend,
  demoMode: browserDemo || !useBackend,
  baseUrl: useBackend && !localBackend ? "http://localhost:3000" : ""
};
