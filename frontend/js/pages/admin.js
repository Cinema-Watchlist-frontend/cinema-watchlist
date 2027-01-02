let adminNotificationOutsideClickHandler = null;
let adminRowActionMenuListenersBound = false;
let adminSidebarCollapsed = localStorage.getItem("cw_admin_sidebar_collapsed") === "true";

async function adminRoute(section = "dashboard") {
  if (!state.user || state.user.role !== "admin") {
    openAuth("login");
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Administrator access required</h3><p>Please log in with the admin account.</p></div></div>`;
    return;
  }
  if (!state.token || (!window.CinemaAPI.demoMode && state.token.startsWith("demo-"))) {
    state.user = null;
    state.token = "";
    localStorage.removeItem("cw_token");
    localStorage.removeItem("cw_user");
    setUserUI();
    openAuth("login");
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Session expired</h3><p>Please log in again to access the Admin Dashboard.</p></div></div>`;
    return;
  }

  const existingShell = document.querySelector(".admin-shell");
  if (existingShell) {
    document.querySelectorAll("[data-admin-section]").forEach(link => {
      link.classList.toggle("active", link.dataset.adminSection === section);
    });
    await renderAdminContent(section);
    return;
  }
  clearInterval(window.adminNotificationRefreshTimer);

  app.innerHTML = `
    <div class="admin-shell ${adminSidebarCollapsed ? "sidebar-collapsed" : ""}">
      <aside class="admin-sidebar">
        <div class="admin-brand"><span class="brand-mark brand-logo"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema"></span><div class="admin-brand-copy"><strong>Mythic Cinema</strong><span>Admin Console</span></div><button class="admin-sidebar-toggle" id="adminSidebarToggle" type="button" aria-label="${adminSidebarCollapsed ? "Expand" : "Collapse"} sidebar" aria-expanded="${!adminSidebarCollapsed}" aria-controls="adminNavigation" title="${adminSidebarCollapsed ? "Expand" : "Collapse"} sidebar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button></div>
        <nav class="admin-nav" id="adminNavigation">
          <a href="#/admin" data-admin-section="dashboard" aria-label="Dashboard" title="Dashboard"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg></span><span class="admin-nav-label">Dashboard</span></a>
          <a href="#/admin/movies" data-admin-section="movies" aria-label="Movies" title="Movies"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v4M12 4v4M17 4v4M7 16v4M12 16v4M17 16v4M3 9h18M3 15h18"/></svg></span><span class="admin-nav-label">Movies</span></a>
          <a href="#/admin/showtimes" data-admin-section="showtimes" aria-label="Showtimes" title="Showtimes"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg></span><span class="admin-nav-label">Showtimes</span></a>
          <a href="#/admin/users" data-admin-section="users" aria-label="Users" title="Users"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM16 4.2a3.5 3.5 0 0 1 0 6.8M17 14.5a4 4 0 0 1 4 4V20"/></svg></span><span class="admin-nav-label">Users</span></a>
          <a href="#/admin/bookings" data-admin-section="bookings" aria-label="Bookings" title="Bookings"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z"/><path d="M14.5 3.5V8H19M8 12h8M8 16h8"/></svg></span><span class="admin-nav-label">Bookings</span></a>
          <a href="#/admin/scanner" data-admin-section="scanner" aria-label="Ticket Scanner" title="Ticket Scanner"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10M8 9h.01M12 9h.01M16 9h.01M8 15h.01M12 15h.01M16 15h.01"/></svg></span><span class="admin-nav-label">Ticket Scanner</span></a>
          <a href="#/admin/payments" data-admin-section="payments" aria-label="Payment Verification" title="Payment Verification"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 14h4M15 14h2"/></svg></span><span class="admin-nav-label">Payment Verification</span></a>
          <a href="#/admin/resale" data-admin-section="resale" aria-label="Ticket Resale" title="Ticket Resale"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h14l-3-3M20 16H6l3 3M18 8l2-2M6 16l-2 2"/></svg></span><span class="admin-nav-label">Ticket Resale</span></a>
          <a href="#/admin/reviews" data-admin-section="reviews" aria-label="Reviews & Comments" title="Reviews & Comments"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="m12 7.5 1.1 2.3 2.5.4-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.4L12 7.5Z"/></svg></span><span class="admin-nav-label">Reviews & Comments</span></a>
          <a href="#/admin/reports" data-admin-section="reports" aria-label="Reports & Analytics" title="Reports & Analytics"><span class="admin-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20V12M10 20V5M16 20v-8M22 20H2"/></svg></span><span class="admin-nav-label">Reports & Analytics</span></a>
        </nav>
        <button class="button ghost admin-logout" id="adminLogout">Logout</button>
      </aside>
      <main class="admin-main">
        <header class="admin-header"><div><span class="admin-kicker">Admin workspace</span><h1 id="adminPageTitle">Dashboard</h1></div><div class="admin-header-tools"><button class="admin-notification-button" id="adminNotificationsToggle" type="button" aria-label="Notifications" aria-expanded="false" aria-controls="adminNotificationMenu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span class="admin-notification-count" id="adminNotificationCount" hidden></span></button><section class="admin-notification-menu hidden" id="adminNotificationMenu" aria-label="Notifications"><header><div><strong>Notifications</strong><span id="adminNotificationSummary">Recent account activity</span></div><button type="button" class="admin-notification-mark-all" id="adminNotificationMarkAll">Mark all read</button></header><div class="admin-notification-list" id="adminNotificationList" aria-live="polite"><p class="admin-notification-empty">Loading notifications…</p></div></section></div></header>
        <div id="adminContent" class="admin-content"><div class="admin-loader">Loading…</div></div>
      </main>
    </div>`;

  document.getElementById("adminLogout").addEventListener("click", () => {
    state.user = null;
    state.token = "";
    localStorage.removeItem("cw_user");
    localStorage.removeItem("cw_token");
    setUserUI();
    location.hash = "#/";
  });

  document.querySelectorAll("[data-admin-section]").forEach(link => {
    link.classList.toggle("active", link.dataset.adminSection === section);
  });

  document.getElementById("adminSidebarToggle").addEventListener("click", () => {
    adminSidebarCollapsed = !adminSidebarCollapsed;
    document.querySelector(".admin-shell").classList.toggle("sidebar-collapsed", adminSidebarCollapsed);
    localStorage.setItem("cw_admin_sidebar_collapsed", String(adminSidebarCollapsed));
    const toggle = document.getElementById("adminSidebarToggle");
    const label = adminSidebarCollapsed ? "Expand" : "Collapse";
    toggle.setAttribute("aria-label", `${label} sidebar`);
    toggle.setAttribute("title", `${label} sidebar`);
    toggle.setAttribute("aria-expanded", String(!adminSidebarCollapsed));
  });
  setupAdminNotifications();
  await renderAdminContent(section);
}

function setupAdminNotifications() {
  const toggle = document.getElementById("adminNotificationsToggle");
  const menu = document.getElementById("adminNotificationMenu");
  if (!toggle || !menu) return;
  const refresh = async () => {
    try {
      const result = await api("/api/admin/notifications");
      renderAdminNotifications(result.notifications || [], Number(result.unreadCount) || 0);
    } catch (error) {
      const list = document.getElementById("adminNotificationList");
      if (list) list.innerHTML = `<p class="admin-notification-empty">${escapeHtml(error.message || "Could not load notifications.")}</p>`;
    }
  };
  if (window.adminNotificationStorageHandler) {
    window.removeEventListener("storage", window.adminNotificationStorageHandler);
  }
  window.adminNotificationStorageHandler = event => {
    if (event.key === "mc_admin_notifications" && document.getElementById("adminNotificationsToggle")) refresh();
  };
  window.addEventListener("storage", window.adminNotificationStorageHandler);
  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!isOpen));
    menu.classList.toggle("hidden", isOpen);
    if (!isOpen) refresh();
  });
  if (adminNotificationOutsideClickHandler) document.removeEventListener("click", adminNotificationOutsideClickHandler);
  adminNotificationOutsideClickHandler = event => {
    if (!menu.isConnected || menu.contains(event.target) || toggle.contains(event.target)) return;
    menu.classList.add("hidden");
    toggle.setAttribute("aria-expanded", "false");
  };
  document.addEventListener("click", adminNotificationOutsideClickHandler);
  menu.addEventListener("click", async event => {
    const markAll = event.target.closest("#adminNotificationMarkAll");
    const itemButton = event.target.closest("[data-notification-id]");
    if (!markAll && !itemButton) return;
    const destination = itemButton?.dataset.notificationTarget;
    try {
      if (markAll) await api("/api/admin/notifications/read-all", { method: "PATCH" });
      else await api(`/api/admin/notifications/${encodeURIComponent(itemButton.dataset.notificationId)}/read`, { method: "PATCH" });
    } catch (error) {
      toast(error.message, "error");
    }
    await refresh();
    if (destination) {
      menu.classList.add("hidden");
      toggle.setAttribute("aria-expanded", "false");
      const targetHash = `#/admin/${destination}`;
      if (window.location.hash === targetHash) {
        await route();
      } else {
        window.location.hash = targetHash;
      }
    }
  });
  refresh();
  window.adminNotificationRefreshTimer = setInterval(() => {
    if (document.getElementById("adminNotificationsToggle")) refresh();
  }, 30000);
}

function renderAdminNotifications(notifications, unreadCount) {
  const badge = document.getElementById("adminNotificationCount");
  const list = document.getElementById("adminNotificationList");
  const summary = document.getElementById("adminNotificationSummary");
  const markAll = document.getElementById("adminNotificationMarkAll");
  if (!badge || !list) return;
  badge.hidden = unreadCount < 1;
  badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
  if (summary) summary.textContent = unreadCount ? `${unreadCount} unread` : "You’re all caught up";
  if (markAll) markAll.disabled = unreadCount < 1;
  const dashboardAlert = document.getElementById("adminDashboardResaleAlert");
  if (dashboardAlert) dashboardAlert.outerHTML = renderDashboardResaleAlert(notifications);
  list.innerHTML = notifications.length ? notifications.map(item => {
    const date = item.createdAt ? new Date(item.createdAt).toLocaleString() : "";
    const isResale = item.type === "resale";
    const target = getAdminNotificationTarget(item);
    const category = isResale ? "Ticket resale" : item.type === "booking" ? "Booking" : "Account";
    const icon = isResale
      ? `<svg viewBox="0 0 24 24"><path d="M4 8h14l-3-3M20 16H6l3 3M18 8l2-2M6 16l-2 2"/></svg>`
      : item.type === "booking"
        ? `<svg viewBox="0 0 24 24"><path d="M4 7h16v4a2 2 0 0 0 0 4v2H4v-2a2 2 0 0 0 0-4V7Z"/><path d="M9 7v10m6-10v2m0 3v2"/></svg>`
        : `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`;
    return `<button type="button" class="admin-notification-item ${item.isRead ? "is-read" : "is-unread"}" data-notification-id="${escapeHtml(item.id)}" data-notification-type="${escapeHtml(item.type || "account")}" ${target ? `data-notification-target="${target}"` : ""}>
      <span class="admin-notification-item-icon" aria-hidden="true">${icon}</span>
      <span class="admin-notification-copy"><strong>${escapeHtml(item.title)}</strong><span class="admin-notification-category">${category}</span><span class="admin-notification-message">${escapeHtml(item.message)}</span><small>${escapeHtml(date)}</small></span>
      ${item.isRead ? "" : `<i aria-label="Unread"></i>`}
    </button>`;
  }).join("") : `<p class="admin-notification-empty">No notifications yet. New resale activity, bookings, and account updates will appear here.</p>`;
}

function getAdminNotificationTarget(item) {
  const type = String(item?.type || "").toLowerCase();
  const text = `${item?.title || ""} ${item?.message || ""}`.toLowerCase();
  if (type === "resale" || /resale|receipt submitted|seller payout/.test(text)) return "resale";
  if (type === "booking" || /booking|ticket issued|ticket used/.test(text)) return "bookings";
  if (type === "payment" || /payment|receipt|verified payment|rejected payment/.test(text)) return "payments";
  if (/showtime/.test(text)) return "showtimes";
  if (/movie|added movie|updated movie|deleted movie/.test(text)) return "movies";
  if (/review|comment/.test(text)) return "reviews";
  if (/customer signed|customer registered|account|user|login/.test(text)) return "users";
  return "dashboard";
}

function renderDashboardResaleAlert(notifications, error = "") {
  const resaleNotifications = notifications.filter(item => item.type === "resale");
  const unreadCount = resaleNotifications.filter(item => !item.isRead).length;
  const latestNotification = resaleNotifications.find(item => !item.isRead) || resaleNotifications[0];
  const tone = error ? "has-error" : unreadCount ? "has-alert" : "is-clear";
  const status = error
    ? "Resale alerts are unavailable"
    : unreadCount
      ? `${unreadCount} new resale ${unreadCount === 1 ? "alert" : "alerts"}`
      : "No new resale alerts";
  const message = error
    ? error
    : unreadCount && latestNotification
      ? latestNotification.message
      : "New listings, purchase requests, and payment receipts will be highlighted here.";
  return `<section class="admin-panel admin-dashboard-resale-alert ${tone}" id="adminDashboardResaleAlert" aria-live="polite">
    <span class="admin-dashboard-resale-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h14l-3-3M20 16H6l3 3M18 8l2-2M6 16l-2 2"/></svg></span>
    <div class="admin-dashboard-resale-copy"><span class="admin-dashboard-resale-kicker">Marketplace activity</span><h2>${escapeHtml(status)}</h2><p>${escapeHtml(message)}</p></div>
    <a class="button ${unreadCount ? "primary" : "ghost"}" href="#/admin/resale">Review resale</a>
  </section>`;
}

async function renderAdminContent(section) {
  const content = document.getElementById("adminContent");
  const title = document.getElementById("adminPageTitle");
  if (!content) return;
  const titles = {
    dashboard: "Dashboard",
    movies: "Movie Management",
    showtimes: "Showtime Management",
    users: "User Management",
    bookings: "Booking Management",
    scanner: "Ticket Scanner",
    payments: "Payment Verification",
    resale: "Ticket Resale",
    reviews: "Reviews & Comments",
    reports: "Reports & Analytics"
  };
  title.text = titles[section] || "Dashboard";
  title.textContent = titles[section] || "Dashboard";

  try {
    if (section === "dashboard") {
      const summary = await api("/api/admin/summary");
      let notifications = [];
      let notificationError = "";
      try {
        const result = await api("/api/admin/notifications");
        notifications = result.notifications || [];
      } catch (error) {
        notificationError = error.message || "Could not load resale alerts.";
      }
      content.innerHTML = `
        <div class="admin-dashboard">
          <section class="admin-panel admin-dashboard-welcome">
            <div><span class="admin-dashboard-eyebrow">Workspace overview</span><h2>Welcome back, ${escapeHtml(state.user.name)}</h2><p>Here’s the latest activity across your cinema.</p><div class="admin-dashboard-context"><span><strong>${Number(summary.totalMovies || 0).toLocaleString()}</strong> movies</span><span><strong>${Number(summary.totalShowtimes || 0).toLocaleString()}</strong> showtimes</span><span><strong>${Number(summary.totalUsers || 0).toLocaleString()}</strong> accounts</span></div></div>
            <nav class="admin-dashboard-actions" aria-label="Dashboard shortcuts">
              <a class="button primary" href="#/admin/movies">Manage movies</a>
              <a class="button ghost" href="#/admin/showtimes">Manage showtimes</a>
              <a class="button ghost" href="#/admin/bookings">Review bookings</a>
              <a class="button ghost" href="#/admin/payments">Verify payments</a>
            </nav>
          </section>
          ${renderDashboardResaleAlert(notifications, notificationError)}
          ${renderAnalyticsReport(summary)}
        </div>`;
    } else if (section === "scanner") {
      content.innerHTML = `<section class="admin-panel ticket-scanner-panel"><div class="admin-panel-head"><div><span>Entry control</span><h2>Verify a ticket</h2></div></div><p class="ticket-scanner-help">Enter the code shown on the customer's ticket. A valid ticket can only be used once.</p><form id="adminTicketVerifyForm" class="ticket-scanner-form"><div class="form-field"><label for="adminTicketCode">Ticket code</label><input id="adminTicketCode" type="text" autocomplete="off" placeholder="Example: CW-ABC123" required></div><button class="button primary" id="adminTicketVerifyButton" type="submit">Verify ticket</button></form><div id="adminTicketVerificationResult" aria-live="polite"></div><p class="table-subtext">Demo verification is saved in this browser. A real cinema needs shared server-side ticket validation.</p></section>`;
      const form = document.getElementById("adminTicketVerifyForm");
      const result = document.getElementById("adminTicketVerificationResult");
      const verifyTicket = async code => {
        result.innerHTML = `<p class="ticket-scanner-help">Checking ticket…</p>`;
        try {
          const ticket = await api(`/api/admin/tickets/${encodeURIComponent(code)}`);
          const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(ticket.status, ticket.showDate, ticket.showtime);
          const isValid = ticketStatus.isValid;
          const stateLabel = isValid ? "Valid — ready for entry" : ticketStatus.className === "expired" ? "Expired — showtime has passed" : ticket.status === "Ticket Used" ? "Already used" : `Not valid for entry — ${ticket.status}`;
          result.innerHTML = `<article class="ticket-scan-result ${isValid ? "valid" : "invalid"}"><div class="ticket-scan-result-head"><div><span class="eyebrow">${isValid ? "Ticket verified" : "Ticket check"}</span><h3>${escapeHtml(stateLabel)}</h3></div><strong>${escapeHtml(ticket.code)}</strong></div><div class="ticket-scan-details"><div><span>Movie</span><strong>${escapeHtml(ticket.movieTitle)}</strong></div><div><span>Cinema</span><strong>${escapeHtml(ticket.cinemaName)}</strong></div><div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showtime, state.language) || t("invalidShowtimeData"))}</strong></div><div><span>Seats</span><strong>${escapeHtml(ticket.seats.join(", "))}</strong></div></div>${ticket.usedAt ? `<p class="table-subtext">Used at ${escapeHtml(new Date(ticket.usedAt).toLocaleString())}</p>` : ""}${isValid ? `<button class="button primary" id="adminUseTicket" type="button">Mark ticket as used</button>` : ""}</article>`;
          document.getElementById("adminUseTicket")?.addEventListener("click", async event => {
            event.currentTarget.disabled = true;
            try {
              const response = await api(`/api/admin/tickets/${encodeURIComponent(ticket.code)}/use`, { method: "POST", body: "{}" });
              toast(response.message);
              await verifyTicket(ticket.code);
            } catch (error) {
              event.currentTarget.disabled = false;
              toast(error.message, "error");
            }
          });
        } catch (error) {
          result.innerHTML = `<div class="ticket-scan-result invalid"><span class="eyebrow">Ticket not found</span><p>${escapeHtml(error.message)}</p></div>`;
        }
      };
      form.addEventListener("submit", event => {
        event.preventDefault();
        verifyTicket(document.getElementById("adminTicketCode").value.trim());
      });
    } else if (section === "movies") {
      const movies = await api("/api/admin/movies");
      content.innerHTML = `
        <section class="admin-panel">
          <div class="admin-panel-head"><div><span>Catalog</span><h2>Manage movies</h2></div><button class="button primary" id="addMovie">+ Add Movie</button></div>
          <div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminMovieSearch" placeholder="Search movies"></div><select id="adminMovieStatus" class="filter-select"><option value="">All statuses</option><option>Now Showing</option><option>Coming Soon</option><option>Ended</option></select></div>
          <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Movie</th><th>Genre</th><th>Duration</th><th>Status</th><th>Rating</th><th>Actions</th></tr></thead><tbody id="adminMovieRows"></tbody></table></div>
        </section>`;
      const renderRows = () => {
        const query = document.getElementById("adminMovieSearch").value.toLowerCase();
        const status = document.getElementById("adminMovieStatus").value;
        const filtered = movies
          .filter(movie => (!query || movie.title.toLowerCase().includes(query)) && (!status || movie.status === status))
          .sort((left, right) => Number(right.id) - Number(left.id));
        document.getElementById("adminMovieRows").innerHTML = filtered.map(movie => `<tr><td><div class="table-movie"><img src="${escapeHtml(movie.poster)}" onerror="this.src='assets/images/movies/movie-placeholder.svg'" alt=""><strong>${escapeHtml(movie.title)}</strong></div></td><td>${escapeHtml(movie.genre.join(", "))}</td><td>${movie.duration} min</td><td><span class="status-tag">${escapeHtml(movie.status)}</span></td><td>★ ${movie.rating}</td><td class="admin-row-actions-cell"><div class="admin-row-actions"><button class="button ghost" data-view-movie="${movie.id}">View</button><div class="admin-row-action-menu"><button class="admin-row-action-toggle" type="button" data-toggle-row-actions aria-label="More actions for ${escapeHtml(movie.title)}" aria-haspopup="true" aria-expanded="false">⋮</button><div class="admin-row-action-menu-panel"><button type="button" data-edit-movie="${movie.id}">Edit movie</button><button type="button" class="danger-action" data-delete-movie="${movie.id}">Delete movie</button></div></div></div></td></tr>`).join("") || `<tr><td colspan="6" class="admin-empty">No movies found.</td></tr>`;
        bindAdminMovieActions(movies);
      };
      document.getElementById("adminMovieSearch").addEventListener("input", renderRows);
      document.getElementById("adminMovieStatus").addEventListener("change", renderRows);
      renderRows();
      document.getElementById("addMovie").addEventListener("click", () => openAdminMovieModal());
    } else if (section === "showtimes") {
      const [showtimes, movies] = await Promise.all([api("/api/admin/showtimes"), api("/api/admin/movies")]);
      content.innerHTML = `<section class="admin-panel"><div class="admin-panel-head"><div><span>Schedules</span><h2>Manage showtimes</h2></div><button class="button primary" id="addShowtime">+ Add Showtime</button></div><div class="admin-toolbar"><div class="search-field"><span aria-hidden="true">⌕</span><input id="adminShowtimeSearch" type="search" placeholder="Search movie, branch, date, or format" aria-label="Search showtimes"></div></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Movie</th><th>Branch</th><th>Showtime</th><th>Format</th><th>Price</th><th>Actions</th></tr></thead><tbody id="adminShowtimeRows"></tbody></table></div></section>`;
      const renderShowtimes = () => {
        const query = document.getElementById("adminShowtimeSearch").value.trim().toLowerCase();
        const filtered = [...showtimes]
          .sort((left, right) => {
            if (latestCreatedShowtimeId !== null) {
              if (String(left.id) === String(latestCreatedShowtimeId)) return -1;
              if (String(right.id) === String(latestCreatedShowtimeId)) return 1;
            }
            return Number(right.id) - Number(left.id);
          })
          .filter(show => {
            const movie = movies.find(item => item.id === show.movieId);
            const cinema = getCinemaBranches().find(item => item.id === show.cinemaId);
            const showtime = ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language) || "";
            return `${movie?.title || "Unknown"} ${cinema?.name || show.cinemaId} ${show.date} ${show.time} ${showtime} ${show.format} ${show.price}`
              .toLowerCase()
              .includes(query);
          });
        document.getElementById("adminShowtimeRows").innerHTML = filtered.map(show => {
          const movie = movies.find(item => item.id === show.movieId);
          const cinema = getCinemaBranches().find(item => item.id === show.cinemaId);
          const movieTitle = movie?.title || "Unknown";
          const showtimeLabel = show.time
            ? ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language)
            : `${show.date} · Time not set`;
          return `<tr><td>${escapeHtml(movieTitle)}</td><td>${escapeHtml(cinema?.name || show.cinemaId)}</td><td>${escapeHtml(showtimeLabel || t("invalidShowtimeData"))}</td><td>${escapeHtml(show.format)}</td><td>$${Number(show.price).toFixed(2)}</td><td class="admin-row-actions-cell"><div class="admin-row-actions"><div class="admin-row-action-menu"><button class="admin-row-action-toggle" type="button" data-toggle-row-actions aria-label="More actions for ${escapeHtml(movieTitle)} showtime" aria-haspopup="true" aria-expanded="false">⋮</button><div class="admin-row-action-menu-panel"><button type="button" data-edit-show="${show.id}">${show.time ? "Edit showtime" : "Set screening time"}</button><button type="button" class="danger-action" data-delete-show="${show.id}">Delete showtime</button></div></div></div></td></tr>`;
        }).join("") || `<tr><td colspan="6" class="admin-empty">No showtimes found.</td></tr>`;
        bindAdminRowActionMenus(document.getElementById("adminShowtimeRows"));
        content.querySelectorAll("[data-edit-show]").forEach(button => button.addEventListener("click", () => openAdminShowtimeModal(showtimes.find(show => show.id === Number(button.dataset.editShow)), movies)));
        content.querySelectorAll("[data-delete-show]").forEach(button => button.addEventListener("click", async () => {
          closeAdminRowActionMenus();
          if (!confirm("Delete this showtime?")) return;
          await api(`/api/admin/showtimes/${button.dataset.deleteShow}`, { method: "DELETE" });
          toast("Showtime deleted");
          adminRoute("showtimes");
        }));
      };
      document.getElementById("adminShowtimeSearch").addEventListener("input", renderShowtimes);
      renderShowtimes();
      document.getElementById("addShowtime").addEventListener("click", () => openAdminShowtimeModal(null, movies));
    } else if (section === "users") {
      const users = await api("/api/admin/users");
      content.innerHTML = `<section class="admin-panel admin-users-panel"><header class="admin-users-heading"><div><span class="admin-dashboard-eyebrow">Accounts & access</span><h2>Registered users</h2><p>Manage account roles and reset customer sign-in passwords.</p></div><div class="admin-users-count"><strong>${users.length.toLocaleString()}</strong><span>accounts</span></div></header><aside class="admin-password-notice"><strong>Password privacy</strong><span>Existing passwords are hashed and cannot be viewed. A reset creates a new temporary password that is shown once so you can share it with the customer.</span></aside><div class="admin-users-toolbar"><label class="search-field" for="adminUserSearch"><span aria-hidden="true">⌕</span><input id="adminUserSearch" type="search" placeholder="Search by name or email" autocomplete="off"></label></div><div class="admin-table-wrap"><table class="admin-table admin-users-table"><thead><tr><th scope="col">User</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Account actions</th></tr></thead><tbody id="adminUserRows"></tbody></table></div></section>`;
      const renderUsers = () => {
        const query = document.getElementById("adminUserSearch").value.toLowerCase();
        document.getElementById("adminUserRows").innerHTML = users.filter(user => `${user.name} ${user.email}`.toLowerCase().includes(query)).map(user => `<tr><td data-label="User"><div class="admin-user-identity"><span class="admin-user-avatar" aria-hidden="true">${escapeHtml((user.name || user.email).trim().charAt(0).toUpperCase())}</span><div><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.email)}</small></div></div></td><td data-label="Role"><span class="admin-role-tag">${escapeHtml(user.role)}</span></td><td data-label="Status"><span class="status-tag ${user.blocked ? "danger-tag" : ""}">${user.blocked ? "Blocked" : "Active"}</span></td><td data-label="Account actions" class="admin-row-actions-cell"><div class="admin-row-actions admin-user-row-actions"><div class="admin-row-action-menu"><button class="admin-row-action-toggle" type="button" data-toggle-row-actions aria-label="More actions for ${escapeHtml(user.name)}" aria-haspopup="true" aria-expanded="false">⋮</button><div class="admin-row-action-menu-panel">${window.CinemaAPI.demoMode ? `<button type="button" data-block-user="${user.id}">${user.blocked ? "Unblock account" : "Block account"}</button>` : ""}<button type="button" data-reset-password="${escapeHtml(user.id)}">Change password</button><button type="button" data-role-user="${escapeHtml(user.id)}">${user.role === "admin" ? "Make user" : "Make admin"}</button><button type="button" class="danger-action" data-delete-user="${escapeHtml(user.id)}" ${user.role === "admin" ? "disabled" : ""}>Delete account</button></div></div></div></td></tr>`).join("") || `<tr><td colspan="4" class="admin-empty">No users match your search.</td></tr>`;
        bindAdminRowActionMenus(document.getElementById("adminUserRows"));
      };
      document.getElementById("adminUserSearch").addEventListener("input", renderUsers);
      renderUsers();
      document.getElementById("adminUserRows").addEventListener("click", async event => {
        const button = event.target.closest("button");
        if (!button) return;
        if (button.dataset.resetPassword) {
          const user = users.find(item => String(item.id) === button.dataset.resetPassword);
          if (user) openAdminPasswordReset(user);
          return;
        }
        try {
          if (button.dataset.blockUser) {
            const user = users.find(item => String(item.id) === button.dataset.blockUser);
            if (!user) return;
            await api(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "PATCH", body: JSON.stringify({ blocked: !user.blocked }) });
            user.blocked = !user.blocked;
            toast(user.blocked ? "User unblocked" : "User blocked");
          } else if (button.dataset.roleUser) {
            const user = users.find(item => String(item.id) === button.dataset.roleUser);
            if (!user) return;
            const role = user.role === "admin" ? "user" : "admin";
            await api(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "PATCH", body: JSON.stringify({ role }) });
            user.role = role;
          } else if (button.dataset.deleteUser) {
            if (!confirm("Delete this user account?")) return;
            await api(`/api/admin/users/${encodeURIComponent(button.dataset.deleteUser)}`, { method: "DELETE" });
            const index = users.findIndex(item => String(item.id) === button.dataset.deleteUser);
            if (index !== -1) users.splice(index, 1);
          } else {
            return;
          }
          renderUsers();
        } catch (error) {
          toast(error.message, "error");
        }
      });
    } else if (section === "bookings") {
      const bookings = await api("/api/admin/bookings");
      content.innerHTML = `<section class="admin-panel"><div class="admin-panel-head"><div><span>Transactions</span><h2>Customer bookings</h2></div></div>${window.CinemaAPI.demoMode ? `<p class="table-subtext">Demo bookings are stored per browser and site address. Use the same URL and port for customer and admin.</p>` : ""}<div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminBookingSearch" placeholder="Search booking code"></div><select id="adminBookingStatus" class="filter-select"><option value="">All statuses</option><option>Pending Payment</option><option>Pending Verification</option><option>Payment Confirmed</option><option>Payment Rejected</option><option>Ticket Issued</option><option>Ticket Expired</option><option>Ticket Used</option><option>confirmed</option><option>completed</option><option>cancelled</option></select></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Code</th><th>Customer</th><th>Seats</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody id="adminBookingRows"></tbody></table></div></section>`;
      const renderBookings = () => {
        const query = document.getElementById("adminBookingSearch").value.toLowerCase();
        const status = document.getElementById("adminBookingStatus").value;
        document.getElementById("adminBookingRows").innerHTML = bookings
          .map(booking => ({ booking, displayStatus: bookingDisplayStatus(booking) }))
          .filter(({ booking, displayStatus }) => (!query || booking.code.toLowerCase().includes(query)) && (!status || displayStatus === status))
          .map(({ booking, displayStatus }) => {
            const screenshotAction = booking.screenshot
              ? `<button type="button" data-view-booking-screenshot="${escapeHtml(booking.code)}">${escapeHtml(t("viewPaymentScreenshot"))}</button>`
              : `<button type="button" disabled>${booking.status === "cancelled" ? "No actions available" : escapeHtml(t("noScreenshotAvailable"))}</button>`;
            const cancelAction = booking.status !== "cancelled"
              ? `<button type="button" class="danger-action" data-cancel-booking="${escapeHtml(booking.code)}">Cancel booking</button>`
              : "";
            return `<tr><td><strong>${escapeHtml(booking.code)}</strong></td><td>${escapeHtml(booking.customerName)}<small class="table-subtext">${escapeHtml(booking.phone)}</small></td><td>${escapeHtml(booking.seats.join(", "))}</td><td>$${Number(booking.total).toFixed(2)}</td><td><span class="status-tag">${escapeHtml(displayStatus)}</span></td><td class="admin-row-actions-cell"><div class="admin-row-actions"><div class="admin-row-action-menu"><button class="admin-row-action-toggle" type="button" data-toggle-row-actions aria-label="More actions for booking ${escapeHtml(booking.code)}" aria-haspopup="true" aria-expanded="false">⋮</button><div class="admin-row-action-menu-panel">${screenshotAction}${cancelAction}</div></div></div></td></tr>`;
          }).join("") || `<tr><td colspan="6" class="admin-empty">No bookings found.</td></tr>`;
        bindAdminRowActionMenus(document.getElementById("adminBookingRows"));
        content.querySelectorAll("[data-view-booking-screenshot]").forEach(button => button.addEventListener("click", () => {
          closeAdminRowActionMenus();
          openBookingPaymentScreenshot(button.dataset.viewBookingScreenshot);
        }));
        content.querySelectorAll("[data-cancel-booking]").forEach(button => button.addEventListener("click", async () => {
          closeAdminRowActionMenus();
          if (!confirm("Cancel this booking?")) return;
          try {
            await api(`/api/admin/bookings/${encodeURIComponent(button.dataset.cancelBooking)}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
            toast("Booking cancelled");
            adminRoute("bookings");
          } catch (error) {
            toast(error.message, "error");
          }
        }));
      };
      document.getElementById("adminBookingSearch").addEventListener("input", renderBookings);
      document.getElementById("adminBookingStatus").addEventListener("change", renderBookings);
      renderBookings();
    } else if (section === "payments") {
      const payments = await api("/api/admin/payments");
      content.innerHTML = `<section class="admin-panel"><div class="admin-panel-head"><div><span>Manual verification</span><h2>Payment verification</h2></div></div>${window.CinemaAPI.demoMode ? `<p class="table-subtext">Demo bookings are stored per browser and site address. Use the same URL and port for customer and admin.</p>` : ""}<div class="watchlist-tabs"><button class="tab active" data-payment-filter="pending">Pending</button><button class="tab" data-payment-filter="confirmed">Payment Confirmed</button><button class="tab" data-payment-filter="rejected">Payment Rejected</button></div><div id="paymentReviewGrid" class="payment-admin-grid"></div></section>`;
      let filter = "pending";
      let paymentScreenshotUrls = [];
      const renderPayments = () => {
        paymentScreenshotUrls.forEach(URL.revokeObjectURL);
        paymentScreenshotUrls = [];
        const filtered = payments.filter(payment => {
          if (filter === "confirmed") return ["Payment Confirmed", "Ticket Issued", "Ticket Used"].includes(payment.status);
          if (filter === "rejected") return payment.status === "Payment Rejected";
          return ["Pending Payment", "Pending Verification"].includes(payment.status);
        });
        const emptyMessage = filter === "pending" ? "No pending bookings or payments" : filter === "confirmed" ? "No confirmed payments" : "No rejected payments";
        document.getElementById("paymentReviewGrid").innerHTML = filtered.length
          ? filtered.map(payment => {
            const receipt = payment.screenshotUrl
              ? `<img data-payment-image="${escapeHtml(payment.code)}" alt="Payment screenshot for ${escapeHtml(payment.code)}">`
              : `<div class="payment-receipt-pending"><strong>Receipt not uploaded</strong><span>Waiting for the customer to submit payment proof.</span></div>`;
            const actions = payment.status === "Pending Verification" && payment.screenshotUrl
              ? `<div class="digital-ticket-actions"><button class="button primary" data-confirm-payment="${escapeHtml(payment.code)}">Confirm Payment</button><button class="button danger" data-reject-payment="${escapeHtml(payment.code)}">Reject Payment</button></div>`
              : "";
            return `<article class="payment-review-card">${receipt}<div class="summary-line"><span>Booking</span><strong>${escapeHtml(payment.code)}</strong></div><div class="summary-line"><span>Customer</span><strong>${escapeHtml(payment.customerName)}</strong></div><div class="summary-line"><span>Email</span><strong>${escapeHtml(payment.customerEmail)}</strong></div><div class="summary-line"><span>Movie / Branch</span><strong>${escapeHtml(payment.movieTitle)} · ${escapeHtml(payment.cinemaName)}</strong></div><div class="summary-line"><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(payment.showDate, payment.showtime, state.language) || t("invalidShowtimeData"))}</strong></div><div class="summary-line"><span>Seats</span><strong>${escapeHtml(payment.seats.join(", "))}</strong></div><div class="summary-line"><span>Total</span><strong>$${Number(payment.amount).toFixed(2)}</strong></div><div class="summary-line"><span>Status</span><strong>${escapeHtml(payment.status)}</strong></div>${actions}</article>`;
          }).join("")
          : `<div class="empty-state" style="grid-column:1/-1"><h3>${emptyMessage}</h3><p>Bookings appear here after they are created. Payment receipts appear after the customer uploads proof of payment.</p></div>`;
        filtered.forEach(payment => {
          const image = payment.screenshotUrl ? document.querySelector(`[data-payment-image="${CSS.escape(payment.code)}"]`) : null;
          if (image) {
            const imageBlob = window.CinemaAPI.demoMode
              ? readDemoImage(`payment-screenshot:${payment.code}`)
              : fetch(payment.screenshotUrl, { headers: { Authorization: `Bearer ${state.token}` } }).then(response => {
                if (!response.ok) throw new Error(t("screenshotUnavailable"));
                return response.blob();
              });
            imageBlob.then(blob => {
              if (!blob) throw new Error(t("screenshotUnavailable"));
              if (!image.isConnected) return;
              const imageUrl = URL.createObjectURL(blob);
              paymentScreenshotUrls.push(imageUrl);
              image.src = imageUrl;
            }).catch(error => {
              if (!image.isConnected) return;
              image.alt = `Payment screenshot unavailable for ${payment.code}`;
              toast(error.message || t("screenshotUnavailable"), "error");
            });
          }
          image?.addEventListener("click", () => {
            if (image.getAttribute("src")) openModal(`<img src="${image.src}" alt="Full payment screenshot" style="width:100%;max-height:75vh;object-fit:contain">`);
          });
        });
        content.querySelectorAll("[data-confirm-payment]").forEach(button => button.addEventListener("click", async () => {
          if (!confirm("Confirm that this actual payment was received in full?")) return;
          try {
            await api(`/api/admin/payments/${encodeURIComponent(button.dataset.confirmPayment)}/confirm`, { method: "POST", body: "{}" });
            toast("Payment confirmed and ticket issued"); adminRoute("payments");
          } catch (error) { toast(error.message, "error"); }
        }));
        content.querySelectorAll("[data-reject-payment]").forEach(button => button.addEventListener("click", () => {
          openModal(`<h2>Reject payment</h2><div class="form-field"><label>Rejection reason</label><textarea id="paymentRejectionReason" class="form-control" style="width:100%" placeholder="Explain why this payment cannot be accepted"></textarea></div><button class="button danger full" id="submitPaymentRejection">Reject Payment</button>`);
          document.getElementById("submitPaymentRejection").addEventListener("click", async () => {
            try {
              await api(`/api/admin/payments/${encodeURIComponent(button.dataset.rejectPayment)}/reject`, { method: "POST", body: JSON.stringify({ reason: document.getElementById("paymentRejectionReason").value }) });
              closeModal(); toast("Payment rejected"); adminRoute("payments");
            } catch (error) { toast(error.message, "error"); }
          });
        }));
      };
      content.querySelectorAll("[data-payment-filter]").forEach(button => button.addEventListener("click", () => {
        filter = button.dataset.paymentFilter;
        content.querySelectorAll("[data-payment-filter]").forEach(item => item.classList.toggle("active", item === button));
        renderPayments();
      }));
      renderPayments();
    } else if (section === "resale") {
      revokeResaleAdminImageUrls();
      const [data, transactions] = await Promise.all([
        api("/api/admin/resale"),
        api("/api/admin/resale/transactions")
      ]);
      const stats = data.stats;
      content.innerHTML = `<section class="admin-panel admin-resale-panel">
        <div class="admin-panel-head"><div><span>Marketplace oversight</span><h2>Ticket resale</h2></div></div>
        <div class="resale-admin-stats">
          <article><span>Total resale listings</span><strong>${Number(stats.totalListings)}</strong></article>
          <article><span>Active listings</span><strong>${Number(stats.activeListings)}</strong></article>
          <article><span>Sold tickets</span><strong>${Number(stats.soldTickets)}</strong></article>
          <article><span>Resale transaction value</span><strong>$${Number(stats.transactionValue).toFixed(2)}</strong></article>
          <article><span>5% cinema commission</span><strong>$${Number(stats.cinemaCommission).toFixed(2)}</strong></article>
          <article><span>95% seller payouts</span><strong>$${Number(stats.sellerPayouts).toFixed(2)}</strong></article>
        </div>
        <div class="admin-panel-head"><div><span>Manual payment workflow</span><h2>Resale purchase requests</h2></div></div>
        <div class="resale-admin-workflow" aria-label="Resale purchase process">
          <span><b>1</b> Buyer uploads receipt</span><i aria-hidden="true">→</i>
          <span><b>2</b> Verify buyer payment</span><i aria-hidden="true">→</i>
          <span><b>3</b> Pay seller manually</span><i aria-hidden="true">→</i>
          <span><b>4</b> Confirm payout &amp; transfer ticket</span>
        </div>
        <p class="resale-admin-workflow-note">Verifying buyer payment does not transfer the ticket. Confirm seller payout only after the seller has been paid.</p>
        <div class="resale-admin-requests" id="adminResaleRequests"></div>
        <div class="admin-panel-head"><div><span>Listings</span><h2>Marketplace inventory</h2></div></div>
        <div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminResaleSearch" placeholder="Search movie, seller, buyer"></div><select id="adminResaleStatus" class="filter-select"><option value="all">All listings</option><option value="available">Listed for Resale</option><option value="pending_payment">Awaiting buyer payment</option><option value="pending_verification">Receipt review</option><option value="pending_seller_payout">Seller payout pending</option><option value="sold">Sold</option><option value="cancelled">Cancelled</option></select></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Ticket</th><th>Seller / buyer</th><th>Original</th><th>Resale price</th><th>Commission / payout</th><th>Status</th><th>Action</th></tr></thead><tbody id="adminResaleRows"></tbody></table></div>
        <div class="admin-panel-head"><div><span>Payment and ownership record</span><h2>Resale transactions</h2></div></div>
        <div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminResaleTransactionSearch" placeholder="Search transaction, movie, seller, buyer"></div><select id="adminResaleTransactionCinema" class="filter-select"><option value="">All branches</option>${getCinemaBranches().map(branch => `<option value="${escapeHtml(branch.id)}">${escapeHtml(branch.name)}</option>`).join("")}</select></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Transaction</th><th>Ticket</th><th>Seller / buyer</th><th>Resale price</th><th>Commission (5%)</th><th>Seller payout (95%)</th><th>Status</th><th>Date</th></tr></thead><tbody id="adminResaleTransactionRows"></tbody></table></div>
        <div class="admin-panel-head"><div><span>Audit trail</span><h2>Ticket ownership history</h2></div></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Ticket</th><th>Event</th><th>Previous owner</th><th>New owner</th><th>Date</th></tr></thead><tbody>${data.ownershipHistory.map(entry => `<tr><td>${escapeHtml(entry.ticketId)}</td><td>${escapeHtml(entry.eventType)}</td><td>${escapeHtml(entry.previousOwnerName || "—")}</td><td>${escapeHtml(entry.newOwnerName || "—")}</td><td>${new Date(entry.createdAt).toLocaleString()}</td></tr>`).join("") || `<tr><td colspan="5" class="admin-empty">No ownership events found.</td></tr>`}</tbody></table></div>
      </section>`;

      const renderPurchaseRequests = () => {
        const requests = transactions.filter(transaction =>
          ["pending_verification", "pending_seller_payout"].includes(transaction.status)
        );
        const container = document.getElementById("adminResaleRequests");
        container.innerHTML = requests.length ? requests.map(transaction => {
          const receipt = transaction.paymentReceiptKey
            ? `<img data-admin-resale-image data-image-key="${escapeHtml(transaction.paymentReceiptKey)}" alt="Buyer payment receipt">`
            : transaction.paymentReceiptUrl
              ? `<img src="${escapeHtml(transaction.paymentReceiptUrl)}" alt="Buyer payment receipt">`
              : `<div class="payment-receipt-pending"><strong>Receipt not uploaded</strong><span>Waiting for the buyer to submit payment proof.</span></div>`;
          const payoutQr = transaction.payoutQrKey
            ? `<img data-admin-resale-image data-image-key="${escapeHtml(transaction.payoutQrKey)}" alt="Seller payout QR code">`
            : transaction.payoutQrUrl
              ? `<img src="${escapeHtml(transaction.payoutQrUrl)}" alt="Seller payout QR code">`
              : `<div class="payment-receipt-pending"><strong>Manual seller payout</strong><span>Use the seller’s agreed payment method. Confirm only after the payout is sent.</span></div>`;
          const action = transaction.status === "pending_verification"
            ? `<div class="table-actions"><button class="button danger" data-reject-resale-payment="${escapeHtml(transaction.id)}">Reject receipt</button><button class="button primary" data-confirm-resale-payment="${escapeHtml(transaction.id)}">Verify buyer payment</button></div>`
            : transaction.status === "pending_seller_payout"
              ? `<div class="table-actions"><button class="button primary" data-confirm-resale-payout="${escapeHtml(transaction.id)}">Confirm seller paid & transfer ticket</button></div>`
              : `<p class="table-subtext">The ticket has not transferred. This request is not ready for admin approval.</p>`;
          return `<article class="resale-admin-request">
            <header><div><span class="status-tag">${escapeHtml(resaleText(transaction.status))}</span><h3>${escapeHtml(transaction.movieTitle)}</h3></div><strong>$${Number(transaction.amount).toFixed(2)}</strong></header>
            <div class="resale-admin-request-details">
              <span><strong>Buyer</strong>${escapeHtml(transaction.buyerName || "Unknown")} · ${escapeHtml(transaction.buyerEmail || "")}</span>
              <span><strong>Seller</strong>${escapeHtml(transaction.sellerName || "Unknown")} · ${escapeHtml(transaction.sellerEmail || "")}</span>
              <span><strong>Ticket</strong>${escapeHtml(transaction.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)}</span>
              <span><strong>Seller receives</strong>$${Number(transaction.sellerPayout).toFixed(2)} <small>(95%; cinema commission $${Number(transaction.commission).toFixed(2)})</small></span>
            </div>
            <div class="resale-admin-qr-grid">
              <div><h4>Buyer payment receipt</h4>${receipt}</div>
              <div><h4>Seller payout QR</h4>${payoutQr}</div>
            </div>
            <p class="table-subtext">This demo records manual payment verification only; it does not send or receive money.</p>
            ${action}
          </article>`;
        }).join("") : `<div class="empty-state resale-admin-empty"><span class="resale-admin-empty-icon" aria-hidden="true">✓</span><h3>No resale requests need attention</h3><p>New buyer receipts and seller payout steps will appear here.</p></div>`;

        container.querySelectorAll("[data-admin-resale-image]").forEach(async image => {
          try {
            const blob = await readDemoImage(image.dataset.imageKey);
            if (!blob) throw new Error("Image was not found in local demo storage.");
            if (!image.isConnected) return;
            const imageUrl = URL.createObjectURL(blob);
            resaleAdminImageUrls.push(imageUrl);
            image.src = imageUrl;
          } catch (error) {
            if (!image.isConnected) return;
            const unavailable = document.createElement("div");
            unavailable.className = "payment-receipt-pending";
            unavailable.textContent = `Image could not be loaded: ${error.message}`;
            image.replaceWith(unavailable);
          }
        });

        container.querySelectorAll("[data-confirm-resale-payment]").forEach(button => button.addEventListener("click", async () => {
          if (!confirm("Verify that the buyer's payment was actually received in full? The seller must still be paid before the ticket transfers.")) return;
          button.disabled = true;
          try {
            await api(`/api/admin/resale/transactions/${encodeURIComponent(button.dataset.confirmResalePayment)}/confirm-payment`, { method: "POST", body: "{}" });
            toast("Buyer payment verified. Pay the seller using the payout QR.");
            adminRoute("resale");
          } catch (error) {
            toast(error.message, "error");
            button.disabled = false;
          }
        }));
        container.querySelectorAll("[data-reject-resale-payment]").forEach(button => button.addEventListener("click", () => {
          openModal(`<h2>Reject resale payment</h2><div class="form-field"><label for="resalePaymentRejectionReason">Rejection reason</label><textarea id="resalePaymentRejectionReason" class="form-control" style="width:100%" placeholder="Explain why this payment cannot be accepted"></textarea></div><button class="button danger full" id="submitResalePaymentRejection">Reject receipt</button>`);
          document.getElementById("submitResalePaymentRejection").addEventListener("click", async () => {
            const reason = document.getElementById("resalePaymentRejectionReason").value.trim();
            if (!reason) {
              toast("Enter a reason for rejecting this payment.", "error");
              return;
            }
            try {
              await api(`/api/admin/resale/transactions/${encodeURIComponent(button.dataset.rejectResalePayment)}/reject-payment`, { method: "POST", body: JSON.stringify({ reason }) });
              closeModal();
              toast("Payment rejected. The listing is available again.");
              adminRoute("resale");
            } catch (error) {
              toast(error.message, "error");
            }
          });
        }));
        container.querySelectorAll("[data-confirm-resale-payout]").forEach(button => button.addEventListener("click", async () => {
          const transaction = requests.find(item => item.id === button.dataset.confirmResalePayout);
          if (!transaction || !confirm(`Confirm that you manually paid $${Number(transaction.sellerPayout).toFixed(2)} to the seller? The ticket will transfer to the buyer only after this confirmation.`)) return;
          button.disabled = true;
          try {
            await api(`/api/admin/resale/transactions/${encodeURIComponent(transaction.id)}/confirm-payout`, { method: "POST", body: "{}" });
            toast("Seller payout recorded and ticket transferred.");
            adminRoute("resale");
          } catch (error) {
            toast(error.message, "error");
            button.disabled = false;
          }
        }));
      };

      const renderListings = async () => {
        const params = new URLSearchParams({
          status: document.getElementById("adminResaleStatus").value,
          search: document.getElementById("adminResaleSearch").value.trim()
        });
        try {
          const current = await api(`/api/admin/resale?${params.toString()}`);
          document.getElementById("adminResaleRows").innerHTML = current.listings.map(listing => {
            const amount = Math.round(Number(listing.resalePrice) * 100);
            const commission = Math.round(amount * 5 / 100);
            const statusLabel = listing.status === "available"
              ? resaleText("listedForResale")
              : ["pending_payment", "pending_verification", "pending_seller_payout"].includes(listing.status)
                ? resaleText("resalePending")
                : resaleText(listing.status);
            const statusClass = ["available", "sold"].includes(listing.status)
              ? "success-tag"
              : listing.status === "cancelled" ? "danger-tag" : "pending-tag";
            return `<tr><td><strong>${escapeHtml(listing.movieTitle)}</strong><small class="table-subtext">${escapeHtml(listing.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(listing.seatLabel)}</small></td><td>${escapeHtml(listing.sellerName || "Unknown")}<small class="table-subtext">${escapeHtml(listing.sellerEmail || "")}</small>${listing.buyerName ? `<small class="table-subtext">Buyer: ${escapeHtml(listing.buyerName)} · ${escapeHtml(listing.buyerEmail || "")}</small>` : ""}</td><td>$${Number(listing.originalPrice).toFixed(2)}</td><td>$${Number(listing.resalePrice).toFixed(2)}</td><td>$${(commission / 100).toFixed(2)} / $${((amount - commission) / 100).toFixed(2)}</td><td><span class="status-tag ${statusClass}">${escapeHtml(statusLabel)}</span></td><td>${listing.status === "available" ? `<button class="button danger" data-admin-cancel-resale="${escapeHtml(listing.id)}">Cancel</button>` : "—"}</td></tr>`;
          }).join("") || `<tr><td colspan="7" class="admin-empty">No listings match.</td></tr>`;
          document.querySelectorAll("[data-admin-cancel-resale]").forEach(button => button.addEventListener("click", async () => {
            if (!confirm("Cancel this invalid resale listing?")) return;
            try {
              await api(`/api/admin/resale/listings/${encodeURIComponent(button.dataset.adminCancelResale)}/cancel`, { method: "POST", body: "{}" });
              toast("Resale listing cancelled");
              adminRoute("resale");
            } catch (error) { toast(error.message, "error"); }
          }));
        } catch (error) {
          document.getElementById("adminResaleRows").innerHTML = `<tr><td colspan="7" class="admin-empty">${escapeHtml(error.message)}</td></tr>`;
        }
      };
      const renderTransactions = async () => {
        const params = new URLSearchParams({
          search: document.getElementById("adminResaleTransactionSearch").value.trim(),
          cinemaId: document.getElementById("adminResaleTransactionCinema").value
        });
        try {
          const rows = await api(`/api/admin/resale/transactions?${params.toString()}`);
          const visibleRows = rows.filter(transaction => transaction.status !== "pending_payment");
          document.getElementById("adminResaleTransactionRows").innerHTML = visibleRows.map(transaction => `<tr><td>${escapeHtml(transaction.id)}</td><td><strong>${escapeHtml(transaction.movieTitle)}</strong><small class="table-subtext">${escapeHtml(transaction.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)}</small></td><td>${escapeHtml(transaction.sellerName || "Unknown")}<small class="table-subtext">${escapeHtml(transaction.sellerEmail || "")}</small><small class="table-subtext">Buyer: ${escapeHtml(transaction.buyerName || "Unknown")} · ${escapeHtml(transaction.buyerEmail || "")}</small></td><td>$${Number(transaction.amount).toFixed(2)}</td><td>$${Number(transaction.commission).toFixed(2)}</td><td>$${Number(transaction.sellerPayout).toFixed(2)}</td><td><span class="status-tag">${escapeHtml(resaleText(transaction.status))}</span>${transaction.rejectionReason ? `<small class="table-subtext">${escapeHtml(transaction.rejectionReason)}</small>` : ""}</td><td>${new Date(transaction.createdAt).toLocaleString()}</td></tr>`).join("") || `<tr><td colspan="8" class="admin-empty">No transactions match.</td></tr>`;
        } catch (error) {
          document.getElementById("adminResaleTransactionRows").innerHTML = `<tr><td colspan="8" class="admin-empty">${escapeHtml(error.message)}</td></tr>`;
        }
      };
      document.getElementById("adminResaleSearch").addEventListener("input", renderListings);
      document.getElementById("adminResaleStatus").addEventListener("change", renderListings);
      document.getElementById("adminResaleTransactionSearch").addEventListener("input", renderTransactions);
      document.getElementById("adminResaleTransactionCinema").addEventListener("change", renderTransactions);
      renderPurchaseRequests();
      renderListings();
      renderTransactions();
    } else if (section === "reviews") {
      const reviews = await api("/api/admin/reviews");
      content.innerHTML = `<section class="admin-panel"><div class="admin-panel-head"><div><span>Moderation</span><h2>Reviews & Comments</h2></div></div><div class="review-admin-list">${reviews.length ? reviews.map(review => `<article><div><strong>${escapeHtml(review.userName)}</strong><span class="gold-text">★ ${review.rating}</span></div><p>${escapeHtml(review.comment)}</p><button class="button danger" data-delete-review="${review.id}">Delete</button></article>`).join("") : `<p class="admin-empty">No reviews have been submitted.</p>`}</div></section>`;
      content.querySelectorAll("[data-delete-review]").forEach(button => button.addEventListener("click", async () => {
        if (!confirm("Delete this review?")) return;
        await api(`/api/admin/reviews/${encodeURIComponent(button.dataset.deleteReview)}`, { method: "DELETE" }); toast("Review deleted"); adminRoute("reviews");
      }));
    } else if (section === "reports") {
      const summary = await api("/api/admin/summary");
      content.innerHTML = renderAnalyticsReport(summary);
    }
  } catch (error) {
    content.innerHTML = `<div class="admin-error"><strong>Unable to load this section</strong><p>${escapeHtml(error.message)}</p></div>`;
  }
}

function getCinemaBranches() {
  return state.siteSettings.branches;
}

function renderAnalyticsReport(summary) {
  const currency = amount => `$${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const sourceNote = window.CinemaAPI.demoMode
    ? "Using browser demo records. Booking values are simulated; no real payments are processed."
    : "Using connected backend records. Booking values are simulated; no real payments are processed.";
  const bookingMax = Math.max(1, ...summary.monthly.map(item => item.bookings));
  const revenueMax = Math.max(1, ...summary.monthly.map(item => item.revenue));
  const movieMax = Math.max(1, ...summary.popularMovies.map(movie => movie.ticketsSold));
  const movieActivity = summary.popularMovies.filter(movie => movie.bookings || movie.ticketsSold || movie.reviewCount);
  const branchActivity = summary.branches.filter(branch => branch.bookings || branch.ticketsSold || branch.revenue);
  const branchRevenueMax = Math.max(1, ...branchActivity.map(branch => branch.revenue));
  const monthlyBars = (items, key, max, value) => items.map(item => {
    const amount = Number(item[key]) || 0;
    const height = amount ? Math.max(3, amount / max * 100) : 0;
    return `<div title="${escapeHtml(item.label)}: ${value(item)}"><span style="height:${height}%"></span><small>${escapeHtml(item.label)}</small></div>`;
  }).join("");
  const monthlyBookings = summary.totalBookings
    ? monthlyBars(summary.monthly, "bookings", bookingMax, item => `${item.bookings} bookings`)
    : `<p class="admin-empty">No booking records yet.</p>`;
  const monthlyRevenue = summary.confirmedBookings
    ? monthlyBars(summary.monthly, "revenue", revenueMax, item => currency(item.revenue))
    : `<p class="admin-empty">No confirmed booking value yet.</p>`;
  const movieRows = movieActivity.length ? movieActivity.map((movie, index) =>
    `<div class="analytics-rank"><span class="rank-number">${index + 1}</span><div class="analytics-rank-main"><strong>${escapeHtml(movie.title)}</strong><span>${movie.bookings} bookings · ${movie.ticketsSold} confirmed tickets · ★ ${movie.averageRating} (${movie.reviewCount} reviews)</span><div class="analytics-track"><i style="width:${movie.ticketsSold ? Math.max(2, movie.ticketsSold / movieMax * 100) : 0}%"></i></div></div><b>${currency(movie.revenue)}</b></div>`
  ).join("") : `<p class="admin-empty">No movie activity yet.</p>`;
  const branchRows = branchActivity.length ? branchActivity.map(branch =>
    `<div class="analytics-branch"><div><strong>${escapeHtml(branch.name)}</strong><span>${branch.bookings} bookings · ${branch.ticketsSold} confirmed tickets · ${currency(branch.revenue)}</span></div><div class="analytics-track"><i style="width:${branch.revenue ? Math.max(2, branch.revenue / branchRevenueMax * 100) : 0}%"></i></div></div>`
  ).join("") : `<p class="admin-empty">${summary.branchReportingAvailable === false ? "Branch comparisons are not available because the backend does not store cinema locations yet." : "No branch activity yet."}</p>`;
  const branchRevenueRows = branchActivity.map(branch =>
    `<div><span>${escapeHtml(branch.id)}</span><i style="width:${branch.revenue ? Math.max(2, branch.revenue / branchRevenueMax * 100) : 0}%"></i><b>${currency(branch.revenue)}</b></div>`
  ).join("") || `<p class="admin-empty">${summary.branchReportingAvailable === false ? "Branch comparisons are not available because the backend does not store cinema locations yet." : "No branch revenue yet."}</p>`;

  return `<div class="analytics-dashboard">
    <p class="table-subtext analytics-source-note">${sourceNote}</p>
    <div class="stat-grid analytics-kpis">
      <article class="stat-card"><div class="stat-icon">▤</div><div><span>Total bookings</span><strong>${summary.totalBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">✓</div><div><span>Confirmed bookings</span><strong>${summary.confirmedBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">◷</div><div><span>Pending</span><strong>${summary.pendingBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">×</div><div><span>Cancelled / rejected</span><strong>${summary.cancelledBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">♙</div><div><span>Paid tickets</span><strong>${summary.totalTicketsSold.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">$</div><div><span>Confirmed booking value</span><strong>${currency(summary.totalRevenue)}</strong></div></article>
    </div>
    <div class="revenue-period-grid">
      <article><span>Today · confirmed booking value</span><strong>${currency(summary.dailyRevenue)}</strong></article>
      <article><span>Last 7 days · confirmed booking value</span><strong>${currency(summary.weeklyRevenue)}</strong></article>
      <article><span>This month · confirmed booking value</span><strong>${currency(summary.monthlyRevenue)}</strong></article>
      <article><span>Movie reviews</span><strong>${summary.totalReviews.toLocaleString()}</strong></article>
    </div>
    <div class="admin-grid-2 analytics-charts">
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Customer bookings</span><h2>Monthly booking trend</h2></div></div><div class="bar-chart">${monthlyBookings}</div></section>
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Confirmed booking value · simulated</span><h2>Monthly booking value trend</h2></div></div><div class="bar-chart">${monthlyRevenue}</div></section>
    </div>
    <div class="admin-grid-2 analytics-comparisons">
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Ticket sales & reviews</span><h2>Movie performance</h2></div></div><div class="analytics-rank-list">${movieRows}</div></section>
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Bookings and payments</span><h2>Branch performance</h2></div></div><div class="analytics-rank-list">${branchRows}</div></section>
    </div>
    <section class="admin-panel"><div class="admin-panel-head"><div><span>Confirmed booking value · simulated</span><h2>Branch value comparison</h2></div></div><div class="analytics-branch-bars">${branchRevenueRows}</div></section>
  </div>`;
}

function createTemporaryAdminPassword() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-_";
  const randomValues = new Uint32Array(20);
  window.crypto.getRandomValues(randomValues);
  return Array.from(randomValues, value => characters[value % characters.length]).join("");
}

function openAdminPasswordReset(user) {
  let temporaryPassword = createTemporaryAdminPassword();
  const safeName = escapeHtml(user.name || user.email);
  openModal(`<section class="admin-password-reset"><span class="admin-dashboard-eyebrow">Account security</span><h2>Set a new password</h2><p>Choose a new sign-in password for <strong>${safeName}</strong>. The new password is visible and editable here. The existing password is securely hashed and cannot be recovered.</p><form id="adminPasswordResetForm"><label for="adminTemporaryPassword">New password</label><div class="admin-password-control"><input id="adminTemporaryPassword" type="text" value="${escapeHtml(temporaryPassword)}" minlength="8" maxlength="72" required autocomplete="new-password"><button id="toggleAdminTemporaryPassword" class="button ghost" type="button" aria-controls="adminTemporaryPassword" aria-pressed="true">Hide</button></div><p id="adminPasswordResetError" class="admin-password-error" role="alert"></p><div class="admin-password-modal-actions"><button id="cancelAdminPasswordReset" class="button ghost" type="button">Cancel</button><button id="confirmAdminPasswordReset" class="button primary" type="submit">Save new password</button></div></form></section>`);

  const form = document.getElementById("adminPasswordResetForm");
  const passwordInput = document.getElementById("adminTemporaryPassword");
  const toggleButton = document.getElementById("toggleAdminTemporaryPassword");
  document.getElementById("cancelAdminPasswordReset").addEventListener("click", closeModal);
  toggleButton.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    toggleButton.textContent = isHidden ? "Hide" : "Show";
    toggleButton.setAttribute("aria-pressed", String(isHidden));
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    temporaryPassword = passwordInput.value;
    const submitButton = document.getElementById("confirmAdminPasswordReset");
    const errorMessage = document.getElementById("adminPasswordResetError");
    if (temporaryPassword.length < 8 || temporaryPassword.length > 72) {
      errorMessage.textContent = "Use a password between 8 and 72 characters.";
      return;
    }
    submitButton.disabled = true;
    errorMessage.textContent = "";
    try {
      await api(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ password: temporaryPassword })
      });
      openModal(`<section class="admin-password-reset"><span class="admin-password-success-mark" aria-hidden="true">✓</span><span class="admin-dashboard-eyebrow">Password updated</span><h2>Share the temporary password</h2><p>The password for <strong>${safeName}</strong> was reset. Copy it and share it with the customer through a private channel. Ask them to change it after signing in.</p><label for="adminTemporaryPasswordResult">Temporary password</label><div class="admin-password-control"><input id="adminTemporaryPasswordResult" type="text" value="${escapeHtml(temporaryPassword)}" readonly autocomplete="off"><button id="copyAdminTemporaryPassword" class="button ghost" type="button">Copy</button></div><p id="adminPasswordCopyStatus" class="admin-password-help" role="status"></p><div class="admin-password-modal-actions"><button class="button primary" id="finishAdminPasswordReset" type="button">Done</button></div></section>`);
      document.getElementById("copyAdminTemporaryPassword").addEventListener("click", async event => {
        try {
          await navigator.clipboard.writeText(temporaryPassword);
          document.getElementById("adminPasswordCopyStatus").textContent = "Temporary password copied.";
          event.currentTarget.textContent = "Copied";
        } catch {
          const resultInput = document.getElementById("adminTemporaryPasswordResult");
          resultInput.focus();
          resultInput.select();
          document.getElementById("adminPasswordCopyStatus").textContent = "Select the highlighted password and copy it.";
        }
      });
      document.getElementById("finishAdminPasswordReset").addEventListener("click", closeModal);
      toast("Customer password reset");
    } catch (error) {
      submitButton.disabled = false;
      errorMessage.textContent = error.message || "Could not reset this password.";
    }
  });
}

function renderHeroSlideRows(slides, movies) {
  return slides.map((slide, index) => `<article class="hero-slide-editor" data-slide-row="${index}">
    <header><strong>Slide ${index + 1}</strong><label class="inline-toggle"><input data-slide-field="enabled" type="checkbox" ${slide.enabled ? "checked" : ""}> Enabled</label><button class="button danger" type="button" data-remove-slide="${index}">Remove</button></header>
    <div class="form-grid">
      <div class="form-field"><label>Movie</label><select class="form-control" data-slide-field="movieId"><option value="">Choose movie</option>${movies.map(movie => `<option value="${movie.id}" ${String(slide.movieId) === String(movie.id) ? "selected" : ""}>${escapeHtml(movie.title)}</option>`).join("")}</select></div>
      <div class="form-field"><label>Display order</label><input data-slide-field="order" type="number" min="1" max="12" value="${slide.order}"></div>
      <div class="form-field"><label>Hero title</label><input data-slide-field="title" value="${escapeHtml(slide.title)}"></div>
      <div class="form-field"><label>Backdrop image URL</label><input data-slide-field="backdrop" value="${escapeHtml(slide.backdrop)}" placeholder="https://..."></div>
      <div class="form-field"><label>Poster image URL</label><input data-slide-field="poster" value="${escapeHtml(slide.poster)}" placeholder="https://..."></div>
      <div class="form-field"><label>Description</label><textarea class="form-control" data-slide-field="description">${escapeHtml(slide.description)}</textarea></div>
    </div>
  </article>`).join("");
}

function renderSettingsForm(settings, movies, paymentQrImage = "") {
  const branches = settings.branches.map(branch => `<fieldset class="settings-section branch-settings"><legend>${escapeHtml(branch.id)} branch details</legend><div class="form-grid">
    <div class="form-field"><label>Branch name</label><input data-branch="${branch.id}" data-branch-field="name" value="${escapeHtml(branch.name)}"></div>
    <div class="form-field"><label>Location</label><input data-branch="${branch.id}" data-branch-field="location" value="${escapeHtml(branch.location)}"></div>
    <div class="form-field"><label>Sample address</label><input data-branch="${branch.id}" data-branch-field="address" value="${escapeHtml(branch.address)}"></div>
    <div class="form-field"><label>Branch contact</label><input data-branch="${branch.id}" data-branch-field="contact" value="${escapeHtml(branch.contact)}"></div>
    <div class="form-field"><label>Number of screens</label><input data-branch="${branch.id}" data-branch-field="screens" type="number" min="1" max="50" value="${branch.screens}"></div>
    <div class="form-field"><label>Opening hours</label><input data-branch="${branch.id}" data-branch-field="hours" value="${escapeHtml(branch.hours)}"></div>
    <div class="form-field"><label>Facilities (comma separated)</label><input data-branch="${branch.id}" data-branch-field="rooms" value="${escapeHtml(branch.rooms.join(", "))}"></div>
    <div class="form-field"><label>Branch image URL</label><input data-branch="${branch.id}" data-branch-field="image" value="${escapeHtml(branch.image)}" placeholder="https://..."></div>
    <div class="form-field"><label>Branch description</label><textarea class="form-control" data-branch="${branch.id}" data-branch-field="description">${escapeHtml(branch.description)}</textarea></div>
  </div></fieldset>`).join("");

  return `<form id="adminSettingsForm">
    <fieldset class="settings-section"><legend>Website identity</legend><div class="form-field"><label>Website name</label><input id="settingsName" value="${escapeHtml(settings.siteName)}"></div></fieldset>
    <div class="settings-toggle"><label><input id="bookingEnabled" type="checkbox" ${settings.bookingEnabled ? "checked" : ""}> Accept online bookings</label></div>
    <fieldset class="settings-section"><legend>Hero banner management</legend>
      <div class="form-grid"><div class="form-field"><label><input id="heroAutoplay" type="checkbox" ${settings.hero.autoplay ? "checked" : ""}> Enable automatic sliding</label></div><div class="form-field"><label>Slide interval (ms)</label><input id="heroInterval" type="number" min="1000" max="30000" step="100" value="${settings.hero.interval}"></div></div>
      <div id="heroSlideRows">${renderHeroSlideRows(settings.hero.slides, movies)}</div><button class="button ghost" type="button" id="addHeroSlide">+ Add slide</button>
    </fieldset>
    <fieldset class="settings-section"><legend>Theme and appearance</legend><div class="form-grid">
      <div class="form-field"><label>Accent color</label><input id="accentColor" type="color" value="${settings.appearance.accentColor}"></div>
      <div class="form-field"><label>Primary button color</label><input id="primaryButtonColor" type="color" value="${settings.appearance.primaryButtonColor}"></div>
      <div class="form-field"><label>Secondary / wine color</label><input id="secondaryColor" type="color" value="${settings.appearance.secondaryColor}"></div>
      <div class="form-field"><label>Default theme</label><select id="defaultTheme" class="form-control"><option value="dark" ${settings.appearance.defaultTheme === "dark" ? "selected" : ""}>Dark Burgundy Cinematic</option><option value="light" ${settings.appearance.defaultTheme === "light" ? "selected" : ""}>Light Burgundy</option></select></div>
    </div><p class="settings-help">Brand defaults: charcoal #100D0E · burgundy #260B10 · wine #400E16 · cinema red #C9182B.</p></fieldset>
    <fieldset class="settings-section"><legend>Cinema branch management</legend>${branches}</fieldset>
    <fieldset class="settings-section"><legend>Ticket price</legend><p class="settings-help">Each seat costs $14.00 total. No tax, service fee, or time-based surcharge is added.</p></fieldset>
    <fieldset class="settings-section"><legend>About Us content</legend><div class="form-grid">
      <div class="form-field"><label>Cinema introduction</label><textarea id="aboutIntroduction" class="form-control">${escapeHtml(settings.about.introduction)}</textarea></div>
      <div class="form-field"><label>Company story</label><textarea id="aboutStory" class="form-control">${escapeHtml(settings.about.story)}</textarea></div>
      <div class="form-field"><label>Mission</label><textarea id="aboutMission" class="form-control">${escapeHtml(settings.about.mission)}</textarea></div>
      <div class="form-field"><label>Vision</label><textarea id="aboutVision" class="form-control">${escapeHtml(settings.about.vision)}</textarea></div>
      <div class="form-field"><label>Cinema experiences (one per line)</label><textarea id="aboutExperiences" class="form-control">${escapeHtml(settings.about.experiences)}</textarea></div>
    </div></fieldset>
    <fieldset class="settings-section"><legend>Footer and contact information</legend><div class="form-grid">
      <div class="form-field"><label>Footer description</label><textarea id="footerDescriptionSetting" class="form-control">${escapeHtml(settings.footer.description)}</textarea></div>
      <div class="form-field"><label>Contact email</label><input id="footerEmailSetting" type="email" value="${escapeHtml(settings.footer.contactEmail)}"></div>
      <div class="form-field"><label>Support phone</label><input id="footerPhoneSetting" value="${escapeHtml(settings.footer.phone)}"></div>
      <div class="form-field"><label>Opening hours</label><input id="footerHoursSetting" value="${escapeHtml(settings.footer.hours)}"></div>
      <div class="form-field"><label>Copyright text</label><input id="footerCopyrightSetting" value="${escapeHtml(settings.footer.copyright)}"></div>
      <div class="form-field"><label>Facebook URL (https)</label><input id="socialFacebook" type="url" value="${escapeHtml(settings.footer.social.facebook)}"></div>
      <div class="form-field"><label>Instagram URL (https)</label><input id="socialInstagram" type="url" value="${escapeHtml(settings.footer.social.instagram)}"></div>
      <div class="form-field"><label>Telegram URL (https)</label><input id="socialTelegram" type="url" value="${escapeHtml(settings.footer.social.telegram)}"></div>
      <div class="form-field"><label>YouTube URL (https)</label><input id="socialYoutube" type="url" value="${escapeHtml(settings.footer.social.youtube)}"></div>
    </div></fieldset>
    <div class="settings-actions"><button class="button primary" type="submit">Save Changes</button><button class="button ghost" type="button" id="cancelSettings">Cancel</button></div>
  </form>
  <section class="admin-panel payment-qr-management" style="margin-top:16px"><div class="admin-panel-head"><div><span>Payment configuration</span><h2>${escapeHtml(t("paymentQrManagement"))}</h2></div></div><div class="payment-qr" style="max-width:320px">${paymentQrImage ? `<img src="${escapeHtml(paymentQrImage)}" alt="Currently active Mythic Cinema payment QR">` : `<div class="empty-state"><h3>${escapeHtml(t("noQrConfigured"))}</h3></div>`}</div><div class="form-field"><label for="paymentQrInput">${escapeHtml(t(paymentQrImage ? "replaceQrCode" : "uploadQrCode"))}</label><input id="paymentQrInput" type="file" accept="image/png,image/jpeg,image/webp"></div><div id="paymentQrUploadPreview"></div><div class="table-actions"><button class="button primary" type="button" id="savePaymentQr" disabled>${escapeHtml(t("saveQrCode"))}</button>${paymentQrImage ? `<button class="button danger" type="button" id="removePaymentQr">${escapeHtml(t("removeQrCode"))}</button>` : ""}</div></section>`;
}

function bindAdminMovieActions(movies) {
  bindAdminRowActionMenus(document.getElementById("adminMovieRows"));
  document.querySelectorAll("[data-view-movie]").forEach(button => button.addEventListener("click", () => {
    closeAdminRowActionMenus();
    const movie = movies.find(item => item.id === Number(button.dataset.viewMovie));
    if (movie) openAdminMovieDetails(movie);
  }));
  document.querySelectorAll("[data-edit-movie]").forEach(button => button.addEventListener("click", () => {
    closeAdminRowActionMenus();
    const movie = movies.find(item => item.id === Number(button.dataset.editMovie));
    if (movie) openAdminMovieModal(movie);
  }));
  document.querySelectorAll("[data-delete-movie]").forEach(button => button.addEventListener("click", async () => {
    closeAdminRowActionMenus();
    if (!confirm("Delete this movie?")) return;
    await api(`/api/admin/movies/${button.dataset.deleteMovie}`, { method: "DELETE" });
    toast("Movie deleted");
    adminRoute("movies");
  }));
}

function bindAdminRowActionMenus(container) {
  if (!adminRowActionMenuListenersBound) {
    document.addEventListener("click", event => {
      if (!event.target.closest(".admin-row-action-menu")) closeAdminRowActionMenus();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      const openMenu = document.querySelector(".admin-row-action-menu.is-open");
      if (!openMenu) return;
      const toggle = openMenu.querySelector("[data-toggle-row-actions]");
      closeAdminRowActionMenus();
      toggle?.focus();
    });
    window.addEventListener("scroll", closeAdminRowActionMenus, true);
    window.addEventListener("resize", closeAdminRowActionMenus);
    adminRowActionMenuListenersBound = true;
  }

  container.querySelectorAll("[data-toggle-row-actions]").forEach(button => button.addEventListener("click", () => {
    const menu = button.closest(".admin-row-action-menu");
    const isOpening = !menu.classList.contains("is-open");
    closeAdminRowActionMenus();
    if (!isOpening) return;
    menu.classList.add("is-open");
    button.setAttribute("aria-expanded", "true");
    positionAdminRowActionMenu(menu, button);
  }));
  container.querySelectorAll(".admin-row-action-menu-panel button:not(:disabled)").forEach(button => button.addEventListener("click", closeAdminRowActionMenus));
}

function closeAdminRowActionMenus() {
  document.querySelectorAll(".admin-row-action-menu.is-open").forEach(menu => {
    menu.classList.remove("is-open");
    menu.querySelector("[data-toggle-row-actions]")?.setAttribute("aria-expanded", "false");
    menu.querySelector(".admin-row-action-menu-panel")?.removeAttribute("style");
  });
}

function positionAdminRowActionMenu(menu, button) {
  const panel = menu.querySelector(".admin-row-action-menu-panel");
  const triggerRect = button.getBoundingClientRect();
  const panelRect = panel.getBoundingClientRect();
  const edgePadding = 8;
  const left = Math.max(edgePadding, Math.min(triggerRect.right - panelRect.width, window.innerWidth - panelRect.width - edgePadding));
  const spaceBelow = window.innerHeight - triggerRect.bottom - edgePadding;
  const top = spaceBelow >= panelRect.height + 6
    ? triggerRect.bottom + 6
    : Math.max(edgePadding, triggerRect.top - panelRect.height - 6);
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
}

function openAdminMovieDetails(movie) {
  const genres = Array.isArray(movie.genre) && movie.genre.length ? movie.genre.join(", ") : "Not provided";
  const cast = Array.isArray(movie.cast) && movie.cast.length ? movie.cast.join(", ") : "Not provided";
  const releaseDate = movie.releaseDate ? new Date(`${movie.releaseDate}T00:00:00`) : null;
  const releaseDateText = releaseDate && !Number.isNaN(releaseDate.getTime())
    ? releaseDate.toLocaleDateString(state.language === "km" ? "km-KH" : "en-US", { year: "numeric", month: "long", day: "numeric" })
    : "Not provided";
  const rating = Number(movie.rating);
  const ratingText = Number.isFinite(rating) ? `${rating.toFixed(1)} / 10` : "Not rated";
  const detail = (label, value) => `<div><dt>${label}</dt><dd>${escapeHtml(value || "Not provided")}</dd></div>`;

  openModal(`<article class="admin-movie-details" id="adminMovieDetails">
    <header class="admin-movie-details-header">
      <img src="${escapeHtml(movie.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(movie.title)} poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'">
      <div><span class="admin-kicker">Movie details</span><h2>${escapeHtml(movie.title)}</h2><p>${escapeHtml(movie.description || "No description provided.")}</p></div>
    </header>
    <dl class="admin-movie-details-grid">
      ${detail("Status", movie.status)}
      ${detail("Genre", genres)}
      ${detail("Release date", releaseDateText)}
      ${detail("Duration", movie.duration ? `${movie.duration} minutes` : "Not provided")}
      ${detail("Rating", ratingText)}
      ${detail("Director", movie.director)}
      ${detail("Language", movie.language)}
      ${detail("Cast", cast)}
    </dl>
  </article>`);
  document.querySelector(".modal-backdrop .modal")?.classList.add("modal-wide");
}

async function openAdminMovieModal(movie = null) {
  let currentQrUrl = movie?.qrImage || "";
  try {
    if (movie && window.CinemaAPI.demoMode && movie.hasQr) {
      currentQrUrl = await demoMovieQrUrl(movie.id);
    }
  } catch (error) {
    toast(error.message, "error");
    return;
  }
  openModal(`
    <h2>${movie ? "Edit Movie" : "Add Movie"}</h2>
    <div class="form-grid">
      <div class="form-field"><label>Title</label><input id="adminMovieTitle" value="${escapeHtml(movie?.title || "")}"></div>
      <div class="form-field"><label>Release date</label><input id="adminMovieDate" type="date" value="${movie?.releaseDate || ""}"></div>
      <div class="form-field"><label>Genres</label><input id="adminMovieGenre" value="${escapeHtml(movie?.genre?.join(", ") || "")}" placeholder="Action, Drama"></div>
      <div class="form-field"><label>Duration (minutes)</label><input id="adminMovieDuration" type="number" value="${movie?.duration || ""}"></div>
      <div class="form-field"><label>Rating</label><input id="adminMovieRating" type="number" min="0" max="10" step="0.1" value="${movie?.rating || ""}"></div>
      <div class="form-field"><label>Status</label><select id="adminMovieStatus"><option ${movie?.status === "Now Showing" ? "selected" : ""}>Now Showing</option><option ${movie?.status === "Coming Soon" ? "selected" : ""}>Coming Soon</option><option ${movie?.status === "Ended" ? "selected" : ""}>Ended</option></select></div>
      <div class="form-field"><label>Director</label><input id="adminMovieDirector" value="${escapeHtml(movie?.director || "")}"></div>
      <div class="form-field"><label>Cast</label><input id="adminMovieCast" value="${escapeHtml(movie?.cast?.join(", ") || "")}"></div>
      <div class="form-field" style="grid-column:1/-1"><label>Poster URL</label><input id="adminMoviePoster" value="${escapeHtml(movie?.poster || "")}" placeholder="https://..."></div>
      <div class="form-field" style="grid-column:1/-1"><label>Backdrop URL</label><input id="adminMovieBackdrop" value="${escapeHtml(movie?.backdrop || "")}" placeholder="https://..."></div>
      <div class="form-field" style="grid-column:1/-1"><label>Description</label><textarea id="adminMovieDescription" class="form-control" style="width:100%">${escapeHtml(movie?.description || "")}</textarea></div>
      <div class="form-field" style="grid-column:1/-1"><label for="adminMovieQr">Movie payment QR image</label><input id="adminMovieQr" type="file" accept="image/png,image/jpeg,image/webp"><small class="table-subtext">Optional per-movie override. Leave empty to automatically use the configured cinema QR.</small>${currentQrUrl ? `<img id="adminMovieQrCurrent" src="${escapeHtml(currentQrUrl)}" alt="${escapeHtml(movie?.title || "Movie")} payment QR code" style="display:block;max-width:220px;max-height:220px;object-fit:contain;margin-top:12px">` : ""}<div id="adminMovieQrPreview"></div></div>
    </div>
    <button class="button primary full" id="saveAdminMovie">${movie ? "Save Changes" : "Add Movie"}</button>`);
  const qrInput = document.getElementById("adminMovieQr");
  const qrPreview = document.getElementById("adminMovieQrPreview");
  const currentQrPreview = document.getElementById("adminMovieQrCurrent");
  let selectedQrUrl = "";
  qrInput.addEventListener("change", () => {
    if (selectedQrUrl) URL.revokeObjectURL(selectedQrUrl);
    selectedQrUrl = "";
    qrPreview.innerHTML = "";
    const file = qrInput.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast(t("invalidImageFormat"), "error");
      qrInput.value = "";
      return;
    }
    selectedQrUrl = URL.createObjectURL(file);
    qrPreview.innerHTML = `<img src="${selectedQrUrl}" alt="Selected movie payment QR preview" style="display:block;max-width:220px;max-height:220px;object-fit:contain;margin-top:12px">`;
    if (currentQrPreview) currentQrPreview.hidden = true;
  });
  let movieToSave = movie;
  document.getElementById("saveAdminMovie").addEventListener("click", async () => {
    const body = {
      title: document.getElementById("adminMovieTitle").value,
      releaseDate: document.getElementById("adminMovieDate").value,
      genre: document.getElementById("adminMovieGenre").value,
      duration: document.getElementById("adminMovieDuration").value,
      rating: document.getElementById("adminMovieRating").value,
      status: document.getElementById("adminMovieStatus").value,
      director: document.getElementById("adminMovieDirector").value,
      cast: document.getElementById("adminMovieCast").value,
      poster: document.getElementById("adminMoviePoster").value,
      backdrop: document.getElementById("adminMovieBackdrop").value,
      description: document.getElementById("adminMovieDescription").value,
      initialShowtimePrice: state.siteSettings.pricing.standard
    };
    try {
      movieToSave = await api(movieToSave ? `/api/admin/movies/${movieToSave.id}` : "/api/admin/movies", { method: movieToSave ? "PUT" : "POST", body: JSON.stringify(body) });
      const qrImage = qrInput.files[0];
      if (qrImage) {
        const formData = new FormData();
        formData.append("qr", qrImage);
        await api(`/api/admin/movies/${movieToSave.id}/qr`, { method: "POST", body: formData });
      }
      if (selectedQrUrl) URL.revokeObjectURL(selectedQrUrl);
      closeModal();
      toast(movie ? "Movie updated" : "Movie added with a draft showtime");
      adminRoute("movies");
    } catch (error) { toast(error.message, "error"); }
  });
}

function openAdminShowtimeModal(show, movies, preferredMovieId = null) {
  const selectedMovieId = show?.movieId ?? preferredMovieId;
  const isDraft = Boolean(show && !show.time);
  openModal(`
    <h2>${isDraft ? "Set Screening Time" : show ? "Edit Showtime" : "Add Showtime"}</h2>
    ${isDraft ? `<p class="table-subtext">This draft is private until you add a screening time.</p>` : ""}
    <div class="form-grid">
      <div class="form-field"><label>Movie</label><select id="adminShowMovie" class="form-control">${movies.map(movie => `<option value="${movie.id}" ${String(selectedMovieId) === String(movie.id) ? "selected" : ""}>${escapeHtml(movie.title)}</option>`).join("")}</select></div>
      <div class="form-field"><label>Branch</label><select id="adminShowBranch" class="form-control">${getCinemaBranches().map(branch => `<option value="${branch.id}" ${show?.cinemaId === branch.id ? "selected" : ""}>${escapeHtml(branch.name)}</option>`).join("")}</select></div>
      <div class="form-field"><label>Date</label><input id="adminShowDate" type="date" value="${show?.date || ""}" required></div>
      <div class="form-field"><label>Screening time</label><input id="adminShowTime" type="time" value="${show?.time || ""}" required></div>
      <div class="form-field"><label>Format</label><select id="adminShowFormat" class="form-control"><option ${show?.format === "IMAX" ? "selected" : ""}>IMAX</option><option ${show?.format === "Dolby Atmos" ? "selected" : ""}>Dolby Atmos</option><option ${show?.format === "VIP" ? "selected" : ""}>VIP</option><option ${show?.format === "4DX" ? "selected" : ""}>4DX</option><option ${show?.format === "Standard" ? "selected" : ""}>Standard</option></select></div>
      <div class="form-field"><label>Ticket price</label><input id="adminShowPrice" type="number" min="1" step="0.01" value="${show?.price || state.siteSettings.pricing.standard}"></div>
    </div>
    <button class="button primary full" id="saveAdminShowtime">${isDraft ? "Schedule Showtime" : show ? "Save Showtime" : "Add Showtime"}</button>`);
  document.getElementById("saveAdminShowtime").addEventListener("click", async () => {
    const body = {
      movieId: document.getElementById("adminShowMovie").value,
      cinemaId: document.getElementById("adminShowBranch").value,
      date: document.getElementById("adminShowDate").value,
      time: document.getElementById("adminShowTime").value,
      format: document.getElementById("adminShowFormat").value,
      price: document.getElementById("adminShowPrice").value
    };
    if (!body.time) {
      toast("Enter a screening time to schedule this showtime.", "error");
      return;
    }
    try {
      const savedShowtime = await api(show ? `/api/admin/showtimes/${show.id}` : "/api/admin/showtimes", { method: show ? "PUT" : "POST", body: JSON.stringify(body) });
      if (!show && savedShowtime?.id != null) latestCreatedShowtimeId = savedShowtime.id;
      closeModal(); toast(isDraft ? "Showtime scheduled" : show ? "Showtime updated" : "Showtime added"); adminRoute("showtimes");
    } catch (error) { toast(error.message, "error"); }
  });
}
