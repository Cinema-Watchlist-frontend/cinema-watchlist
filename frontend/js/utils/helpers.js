(function (root) {
  const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
  const timePattern = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d+))?)?$/;

  function parseShowtime(date, time) {
    const dateMatch = datePattern.exec(String(date == null ? "" : date));
    const timeMatch = timePattern.exec(String(time == null ? "" : time));
    if (!dateMatch || !timeMatch) return null;

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const calendarDate = new Date(0);
    calendarDate.setUTCHours(0, 0, 0, 0);
    calendarDate.setUTCFullYear(year, month - 1, day);
    if (calendarDate.getUTCFullYear() !== year ||
        calendarDate.getUTCMonth() !== month - 1 ||
        calendarDate.getUTCDate() !== day) return null;

    return {
      year,
      month,
      day,
      hour: Number(timeMatch[1]),
      minute: Number(timeMatch[2]),
      second: Number(timeMatch[3] || 0),
      millisecond: timeMatch[4] ? Number(`0.${timeMatch[4]}`) * 1000 : 0
    };
  }

  function formatShowtimeTime(value) {
    const match = timePattern.exec(String(value == null ? "" : value));
    if (!match) return null;
    const hour24 = Number(match[1]);
    const hour12 = hour24 % 12 || 12;
    const minute = match[2];
    return `${hour12}:${minute} ${hour24 < 12 ? "AM" : "PM"}`;
  }

  function isValidShowtime(date, time) {
    return parseShowtime(date, time) !== null;
  }

  function isUpcomingShowtime(date, time, now = new Date()) {
    const parts = parseShowtime(date, time);
    const currentTime = now instanceof Date ? now : now == null ? new Date(NaN) : new Date(now);
    if (!parts || !Number.isFinite(currentTime.getTime())) return false;

    const showtime = new Date(0);
    showtime.setFullYear(parts.year, parts.month - 1, parts.day);
    showtime.setHours(parts.hour, parts.minute, parts.second, parts.millisecond);
    return Number.isFinite(showtime.getTime()) && showtime.getTime() >= currentTime.getTime();
  }

  function getEntryTicketStatus(status, date, time, now = new Date()) {
    if (status === "Ticket Used") return { label: "USED", className: "used", isValid: false };
    if (status === "Ticket Expired") return { label: "EXPIRED", className: "expired", isValid: false };
    if (status !== "Ticket Issued" || !isValidShowtime(date, time)) {
      return { label: "NOT VALID", className: "invalid", isValid: false };
    }
    if (!isUpcomingShowtime(date, time, now)) {
      return { label: "EXPIRED", className: "expired", isValid: false };
    }
    return { label: "READY TO SHOW", className: "ready", isValid: true };
  }

  function getUpcomingShowtimeDateKeys(showtimes, now = new Date()) {
    if (!Array.isArray(showtimes)) return [];
    return [...new Set(showtimes
      .filter(showtime => showtime && isUpcomingShowtime(showtime.date, showtime.time, now))
      .map(showtime => String(showtime.date)))]
      .sort();
  }

  function formatShowtimeDateTime(date, time, language) {
    const parts = parseShowtime(date, time);
    const formattedTime = formatShowtimeTime(time);
    if (!parts || !formattedTime) return null;

    const locales = { en: "en-US", km: "km-KH" };
    const locale = locales[language] || "en-US";
    const calendarDate = new Date(0);
    calendarDate.setUTCHours(12, 0, 0, 0);
    calendarDate.setUTCFullYear(parts.year, parts.month - 1, parts.day);
    const formattedDate = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    }).format(calendarDate);
    return `${formattedDate} · ${formattedTime}`;
  }

  function formatShowtimeDateParts(date, time, language) {
    const parts = parseShowtime(date, time);
    const formattedTime = formatShowtimeTime(time);
    if (!parts || !formattedTime) return null;
    const locales = { en: "en-US", km: "km-KH" };
    const locale = locales[language] || "en-US";
    const calendarDate = new Date(0);
    calendarDate.setUTCHours(12, 0, 0, 0);
    calendarDate.setUTCFullYear(parts.year, parts.month - 1, parts.day);
    const dateParts = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    }).formatToParts(calendarDate);
    const value = type => dateParts.find(item => item.type === type)?.value || "";
    const formattedDate = new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      timeZone: "UTC"
    }).format(calendarDate);
    const formattedMonth = new Intl.DateTimeFormat(locale, {
      month: "short",
      timeZone: "UTC"
    }).format(calendarDate);
    return {
      weekday: value("weekday"),
      date: formattedDate,
      month: formattedMonth,
      day: value("day"),
      year: value("year"),
      time: formattedTime
    };
  }

  const helpers = {
    escapeHtml: value => String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[char])),
    formatShowtimeTime,
    isValidShowtime,
    isUpcomingShowtime,
    getEntryTicketStatus,
    getUpcomingShowtimeDateKeys,
    formatShowtimeDateTime,
    formatShowtimeDateParts
  };

  if (root) {
    root.Helpers = Object.assign(root.Helpers || {}, helpers);
    root.escapeHtml = helpers.escapeHtml;
  }
  if (typeof module !== "undefined" && module.exports) module.exports = helpers;
})(typeof window !== "undefined" ? window : null);
