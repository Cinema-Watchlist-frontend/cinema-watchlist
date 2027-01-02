(function (root, factory) {
  const settings = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = settings;
  if (root) root.CinemaSiteSettings = settings;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DEFAULT_BRANCHES = [
    { id: "MC1", name: "MC 1 – Mythic Cinema Phnom Penh", location: "BKK1, Phnom Penh", address: "Sample address, Street 51, BKK1, Phnom Penh", description: "A central city cinema concept close to Phnom Penh's business district.", contact: "+855 12 345 678", screens: 6, rooms: ["Standard", "VIP", "Large Screen", "Surround Sound"], hours: "Daily, 9:00 AM–10:00 PM", image: "" },
    { id: "MC2", name: "MC 2 – Mythic Cinema Sen Sok", location: "Sen Sok, Phnom Penh", address: "Sample address, Street 1003, Sen Sok, Phnom Penh", description: "A neighborhood cinema concept for families and evening moviegoers.", contact: "+855 12 345 679", screens: 5, rooms: ["Standard", "VIP", "Surround Sound"], hours: "Daily, 9:00 AM–10:00 PM", image: "" },
    { id: "MC3", name: "MC 3 – Mythic Cinema Toul Kork", location: "Toul Kork, Phnom Penh", address: "Sample address, Street 315, Toul Kork, Phnom Penh", description: "A welcoming local cinema concept with flexible movie formats.", contact: "+855 12 345 680", screens: 4, rooms: ["Standard", "Large Screen"], hours: "Daily, 9:00 AM–10:00 PM", image: "" }
  ];

  const DEFAULT_SETTINGS = {
    siteName: "Mythic Cinema",
    bookingEnabled: true,
    hero: { autoplay: true, interval: 2500, slides: [] },
    appearance: { accentColor: "#C9182B", primaryButtonColor: "#C9182B", secondaryColor: "#400E16", defaultTheme: "dark" },
    branches: DEFAULT_BRANCHES,
    pricing: { standard: 14, vip: 14, weekendMultiplier: 1, specialSurcharge: 0, specialAfter: "18:00", taxRate: 0, serviceFee: 0 },
    about: {
      introduction: "Mythic Cinema is a student-developed cinema discovery and booking concept, designed around welcoming spaces and easy movie planning.",
      story: "Created as a school project, Mythic Cinema explores how a modern cinema brand could bring great stories, thoughtful service, and comfortable movie-going together.",
      mission: "To make comfortable, enjoyable, and accessible movie experiences easy to discover and plan.",
      vision: "To imagine a recognized cinema destination offering modern movie experiences for every kind of film fan.",
      experiences: "Standard Cinema — an everyday shared-screen experience.\nPremium VIP Cinema — a proposed extra-comfort seating concept.\nLarge-screen experience — an IMAX-style format concept, not an official IMAX venue.\nImmersive sound — a Dolby Atmos-style concept, not a certified Dolby installation."
    },
    footer: {
      description: "Discover films, plan a movie night, and explore our fictional cinema concepts in this student project.",
      contactEmail: "hello@mythiccinema.example",
      phone: "+855 12 345 678",
      hours: "Daily, 9:00 AM–10:00 PM",
      copyright: "© 2026 Mythic Cinema · School project",
      social: {
        facebook: "https://www.facebook.com/",
        instagram: "https://www.instagram.com/accounts/login/?hl=en",
        telegram: "https://web.telegram.org/a/",
        youtube: "https://www.youtube.com/"
      }
    }
  };

  function boundedText(value, fallback, maxLength) {
    const text = typeof value === "string" ? value.trim() : "";
    return (text || fallback).slice(0, maxLength);
  }

  function safeColor(value, fallback) {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  }

  function safeImage(value, fallback) {
    const text = typeof value === "string" ? value.trim() : "";
    return /^(https:\/\/|\/?assets\/)[^\s]*$/i.test(text) ? text : fallback;
  }

  function createDefaultSiteSettings(movies) {
    const slides = (movies || []).slice(0, 5).map((movie, index) => ({
      id: `movie-${movie.id}`,
      movieId: movie.id,
      title: movie.title,
      description: movie.description,
      backdrop: movie.backdrop || movie.poster,
      poster: movie.poster,
      order: index + 1,
      enabled: true
    }));
    return {
      ...DEFAULT_SETTINGS,
      hero: { ...DEFAULT_SETTINGS.hero, slides },
      appearance: { ...DEFAULT_SETTINGS.appearance },
      branches: DEFAULT_BRANCHES.map(branch => ({ ...branch, rooms: [...branch.rooms] })),
      pricing: { ...DEFAULT_SETTINGS.pricing },
      about: { ...DEFAULT_SETTINGS.about },
      footer: { ...DEFAULT_SETTINGS.footer, social: { ...DEFAULT_SETTINGS.footer.social } }
    };
  }

  function mergeSiteSettings(value, movies) {
    const defaults = createDefaultSiteSettings(movies);
    const source = value && typeof value === "object" ? value : {};
    const hero = source.hero && typeof source.hero === "object" ? source.hero : {};
    const appearance = source.appearance && typeof source.appearance === "object" ? source.appearance : {};
    const about = source.about && typeof source.about === "object" ? source.about : {};
    const footer = source.footer && typeof source.footer === "object" ? source.footer : {};
    const suppliedBranches = Array.isArray(source.branches) ? source.branches : [];
    const suppliedSlides = Array.isArray(hero.slides) ? hero.slides : defaults.hero.slides;
    const movieById = new Map((movies || []).map(movie => [String(movie.id), movie]));
    const slides = suppliedSlides.slice(0, 12).map((slide, index) => {
      const movie = movieById.get(String(slide.movieId)) || {};
      return {
        id: boundedText(slide.id, `slide-${index + 1}`, 80),
        movieId: movie.id || null,
        title: boundedText(slide.title, movie.title || "Featured movie", 120),
        description: boundedText(slide.description, movie.description || "", 600),
        backdrop: safeImage(slide.backdrop, movie.backdrop || movie.poster || ""),
        poster: safeImage(slide.poster, movie.poster || ""),
        order: Math.max(1, Math.min(12, Math.floor(Number(slide.order) || index + 1))),
        enabled: slide.enabled !== false
      };
    }).sort((a, b) => a.order - b.order);

    const branches = defaults.branches.map(defaultBranch => {
      const branch = suppliedBranches.find(item => item && item.id === defaultBranch.id) || {};
      const rooms = Array.isArray(branch.rooms) ? branch.rooms : typeof branch.rooms === "string" ? branch.rooms.split(",") : defaultBranch.rooms;
      return {
        ...defaultBranch,
        ...branch,
        id: defaultBranch.id,
        name: boundedText(branch.name, defaultBranch.name, 120),
        location: boundedText(branch.location, defaultBranch.location, 160),
        address: boundedText(branch.address, defaultBranch.address, 200),
        description: boundedText(branch.description, defaultBranch.description, 400),
        contact: boundedText(branch.contact, defaultBranch.contact, 60),
        screens: Math.max(1, Math.min(50, Math.floor(Number(branch.screens) || defaultBranch.screens))),
        rooms: rooms.map(room => boundedText(room, "", 60)).filter(Boolean).slice(0, 12),
        hours: boundedText(branch.hours, defaultBranch.hours, 100),
        image: safeImage(branch.image, "")
      };
    });

    const numberOrDefault = (candidate, fallback, minimum, maximum) => {
      const number = Number(candidate);
      return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
    };

    return {
      siteName: boundedText(source.siteName, defaults.siteName, 100),
      bookingEnabled: source.bookingEnabled !== false,
      hero: {
        autoplay: hero.autoplay !== false,
        interval: numberOrDefault(hero.interval, defaults.hero.interval, 1000, 30000),
        slides
      },
      appearance: {
        accentColor: safeColor(appearance.accentColor, defaults.appearance.accentColor),
        primaryButtonColor: safeColor(appearance.primaryButtonColor, defaults.appearance.primaryButtonColor),
        secondaryColor: safeColor(appearance.secondaryColor, defaults.appearance.secondaryColor),
        defaultTheme: appearance.defaultTheme === "light" ? "light" : "dark"
      },
      branches,
      pricing: { ...defaults.pricing },
      about: {
        introduction: boundedText(about.introduction, defaults.about.introduction, 1000),
        story: boundedText(about.story, defaults.about.story, 2000),
        mission: boundedText(about.mission, defaults.about.mission, 1000),
        vision: boundedText(about.vision, defaults.about.vision, 1000),
        experiences: boundedText(about.experiences, defaults.about.experiences, 2000)
      },
      footer: {
        description: boundedText(footer.description, defaults.footer.description, 800),
        contactEmail: boundedText(footer.contactEmail, defaults.footer.contactEmail, 160),
        phone: boundedText(footer.phone, defaults.footer.phone, 60),
        hours: boundedText(footer.hours, defaults.footer.hours, 100),
        copyright: boundedText(footer.copyright, defaults.footer.copyright, 160),
        social: Object.fromEntries(Object.keys(defaults.footer.social).map(key => {
          const value = footer.social && footer.social[key];
          return [key, typeof value === "string" && /^https:\/\/[^\s]+$/i.test(value.trim()) ? value.trim().slice(0, 300) : ""];
        }))
      }
    };
  }

  function calculateTicketPrice(seats, show, settings) {
    const normalized = mergeSiteSettings(settings);
    const seatPrices = seats.map(seat => {
      const category = /^[AB]/i.test(String(seat)) ? "VIP" : "Standard";
      const configuredBase = category === "VIP" ? normalized.pricing.vip : normalized.pricing.standard;
      const showtimePrice = Number(show?.price);
      const base = Number.isFinite(showtimePrice) && showtimePrice > 0 ? showtimePrice : configuredBase;
      const day = new Date(`${show.date}T00:00:00`).getDay();
      const weekendPremium = day === 0 || day === 6 ? base * (normalized.pricing.weekendMultiplier - 1) : 0;
      const specialPremium = show.time >= normalized.pricing.specialAfter ? normalized.pricing.specialSurcharge : 0;
      return { seat: String(seat), category, base, weekendPremium, specialPremium, total: base + weekendPremium + specialPremium };
    });
    const subtotal = Number(seatPrices.reduce((sum, item) => sum + item.total, 0).toFixed(2));
    const serviceFee = Number((seatPrices.length * normalized.pricing.serviceFee).toFixed(2));
    const tax = Number((subtotal * normalized.pricing.taxRate / 100).toFixed(2));
    return {
      seatPrices,
      subtotal,
      serviceFee,
      tax,
      weekendPremium: Number(seatPrices.reduce((sum, item) => sum + item.weekendPremium, 0).toFixed(2)),
      specialPremium: Number(seatPrices.reduce((sum, item) => sum + item.specialPremium, 0).toFixed(2)),
      total: Number((subtotal + serviceFee + tax).toFixed(2))
    };
  }

  return { DEFAULT_BRANCHES, createDefaultSiteSettings, mergeSiteSettings, calculateTicketPrice };
});
