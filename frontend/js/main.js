const app = document.getElementById("app");
const modalBackdrop = document.getElementById("modalBackdrop");
const modalContent = document.getElementById("modalContent");
const ShowtimeDateTime = window.Helpers;
const DEFAULT_SITE_SETTINGS = window.CinemaSiteSettings.createDefaultSiteSettings(window.CinemaDemoData.movies);
const DEFAULT_CINEMA_PAYMENT_QR = "assets/images/cinema-payment-qr.png";
const DEMO_IMAGE_DATABASE = "mythic-cinema-images";
const DEMO_IMAGE_STORE = "images";
let modalImageObjectUrl = "";
let demoPaymentQrObjectUrl = "";
let resaleAdminImageUrls = [];
const demoMovieQrObjectUrls = new Map();
let latestCreatedShowtimeId = null;

function revokeResaleAdminImageUrls() {
  resaleAdminImageUrls.forEach(url => URL.revokeObjectURL(url));
  resaleAdminImageUrls = [];
}

function revokeDemoPaymentQrUrl() {
  if (demoPaymentQrObjectUrl) URL.revokeObjectURL(demoPaymentQrObjectUrl);
  demoPaymentQrObjectUrl = "";
}

function openDemoImageDatabase() {
  if (!window.indexedDB) throw new Error("Browser image storage is unavailable.");
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DEMO_IMAGE_DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(DEMO_IMAGE_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open browser image storage."));
  });
}

async function saveDemoImage(key, file) {
  const database = await openDemoImageDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DEMO_IMAGE_STORE, "readwrite");
    transaction.objectStore(DEMO_IMAGE_STORE).put(file, key);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Could not save this image.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Could not save this image.")); };
  });
}

async function readDemoImage(key) {
  const database = await openDemoImageDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DEMO_IMAGE_STORE, "readonly");
    const request = transaction.objectStore(DEMO_IMAGE_STORE).get(key);
    request.onsuccess = () => { database.close(); resolve(request.result || null); };
    request.onerror = () => { database.close(); reject(request.error || new Error("Could not load this image.")); };
  });
}

async function deleteDemoImage(key) {
  const database = await openDemoImageDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DEMO_IMAGE_STORE, "readwrite");
    transaction.objectStore(DEMO_IMAGE_STORE).delete(key);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Could not remove this image.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Could not remove this image.")); };
  });
}

async function demoPaymentQrUrl() {
  if (localStorage.getItem("mc_demo_payment_qr_removed") === "true") {
    revokeDemoPaymentQrUrl();
    return "";
  }
  const image = await readDemoImage("cinema-payment-qr");
  if (!image) {
    revokeDemoPaymentQrUrl();
    return DEFAULT_CINEMA_PAYMENT_QR;
  }
  if (!demoPaymentQrObjectUrl) demoPaymentQrObjectUrl = URL.createObjectURL(image);
  return demoPaymentQrObjectUrl;
}

function revokeDemoMovieQrUrl(movieId) {
  const objectUrl = demoMovieQrObjectUrls.get(movieId);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  demoMovieQrObjectUrls.delete(movieId);
}

async function demoMovieQrUrl(movieId) {
  const image = await readDemoImage(`movie-payment-qr:${movieId}`);
  if (!image) {
    revokeDemoMovieQrUrl(movieId);
    return "";
  }
  if (!demoMovieQrObjectUrls.has(movieId)) {
    demoMovieQrObjectUrls.set(movieId, URL.createObjectURL(image));
  }
  return demoMovieQrObjectUrls.get(movieId);
}

function getStoredSiteSettings() {
  const saved = localStorage.getItem("mc_admin_settings");
  return window.CinemaSiteSettings.mergeSiteSettings(saved ? JSON.parse(saved) : null, window.CinemaDemoData.movies);
}

function refreshDemoBookings() {
  const saved = localStorage.getItem("cw_bookings");
  const bookings = saved === null ? [] : JSON.parse(saved);
  if (!Array.isArray(bookings)) throw new Error("Saved booking data is invalid.");
  let changed = false;
  bookings.forEach(booking => {
    if (booking.status !== "Pending Payment" || !Array.isArray(booking.seats)) return;
    const show = state.adminShowtimes.find(item => Number(item.id) === Number(booking.showtimeId));
    if (!show) return;
    const priceBreakdown = window.CinemaSiteSettings.calculateTicketPrice(booking.seats, show, state.siteSettings);
    if (Number(booking.total) !== priceBreakdown.total) {
      booking.priceBreakdown = priceBreakdown;
      booking.total = priceBreakdown.total;
      changed = true;
    }
  });
  if (changed) localStorage.setItem("cw_bookings", JSON.stringify(bookings));
  state.bookings = bookings;
}

const initialSiteSettings = getStoredSiteSettings();
const initialAdminMovies = JSON.parse(localStorage.getItem("mc_admin_movies") || "null")
  || window.CinemaDemoData.movies.map(movie => ({ ...movie }));

const state = {
  movies: window.CinemaAPI.demoMode ? initialAdminMovies : [],
  watchlist: JSON.parse(localStorage.getItem("cw_watchlist") || "[]"),
  bookings: JSON.parse(localStorage.getItem("cw_bookings") || "[]"),
  reviews: JSON.parse(localStorage.getItem("cw_reviews") || "{}"),
  feedback: JSON.parse(localStorage.getItem("cw_feedback") || "[]"),
  adminMovies: initialAdminMovies,
  adminShowtimes: JSON.parse(localStorage.getItem("mc_admin_showtimes") || "null") || window.CinemaDemoData.showtimes.map(show => ({ ...show })),
  adminUsers: JSON.parse(localStorage.getItem("mc_admin_users") || "null") || [
    { id: "admin", name: "Mythic Cinema Admin", email: "admin@mythiccinema.com", role: "admin", blocked: false, createdAt: "2026-01-01" },
    { id: "demo-user-1", name: "Sok Dara", email: "dara@example.com", role: "user", blocked: false, createdAt: "2026-10-12" },
    { id: "demo-user-2", name: "Maya Chen", email: "maya@example.com", role: "user", blocked: false, createdAt: "2026-11-03" }
  ],
  adminActivity: JSON.parse(localStorage.getItem("mc_admin_activity") || "[]"),
  adminNotifications: JSON.parse(localStorage.getItem("mc_admin_notifications") || "[]"),
  user: JSON.parse(localStorage.getItem("cw_user") || "null"),
  token: localStorage.getItem("cw_token") || "",
  theme: localStorage.getItem("mc_theme") || initialSiteSettings.appearance.defaultTheme,
  language: "en",
  branchId: localStorage.getItem("mc_branch") || "MC1",
  siteSettings: window.CinemaAPI.demoMode ? initialSiteSettings : DEFAULT_SITE_SETTINGS,
  route: "/"
};
if (!window.CinemaAPI.demoMode && state.token?.startsWith("demo-")) {
  state.token = "";
  state.user = null;
  localStorage.removeItem("cw_token");
  localStorage.removeItem("cw_user");
}
state.watchlist = state.user
  ? state.watchlist.filter(item => String(item.userId) === String(state.user.id))
  : [];

let heroSliderTimer = null;
let heroSlideIndex = 0;
let heroPaused = false;
let heroSlides = [];
let siteSettingsLoaded = window.CinemaAPI.demoMode;

const languageDictionary = {
  en: {
    navHome: "Home", navMovies: "Movies", navShowtimes: "Showtimes", navWatchlist: "Watchlist", navResale: "Ticket Resale", navAbout: "About Us",
    navTrending: "Trending", login: "Log in", register: "Register", searchMovies: "Search movies",
    featured: "Featured this week", featuredMovies: "Featured Movies", trendingMovies: "Trending Movies",
    popularMovies: "Popular Movies", topRated: "Top Rated Movies", upcoming: "Upcoming Movies", recommended: "Recommended Movies",
    today: "Movies Showing Today", viewDetails: "View Details", watchlist: "Add to Watchlist", buyTickets: "Buy Tickets",
    cinemas: "Cinema Locations", releaseDate: "Release date", cinemaLocation: "Cinema", viewShowtimes: "View Showtime",
    noUpcomingShowtimes: "No upcoming showtimes", noShowtimesForSelectedDate: "No showtimes are available for this date.",
    invalidShowtimeData: "The showtime date or time is invalid.", pastShowtimeError: "This showtime has already started.",
    footerDescription: "A student cinema discovery and ticket demonstration platform.",
    footerDisclaimer: "Mythic Cinema is a student demonstration project. Contact details, branch information, and services are sample information and are not official.",
    footerExplore: "Explore", footerSupport: "Customer Support", footerContact: "Contact", footerFollow: "Follow Us",
    helpCenter: "Help Center", contactUs: "Contact Us", faqs: "FAQs", bookingGuide: "Booking Guide", ticketPolicies: "Ticket Policies",
    placeholderLinks: "Social links are placeholders.",
    discussionComments: "Discussion / Comments", movieConversation: "MOVIE CONVERSATION", writeAComment: "Write a comment",
    shareThoughts: "Share your thoughts about this movie...", postComment: "Post Comment", reply: "Reply",
    viewReplies: "View replies", hideReplies: "Hide replies", like: "Like", liked: "Liked", edit: "Edit",
    delete: "Delete", save: "Save", cancel: "Cancel", newestFirst: "Newest First", mostLiked: "Most Liked",
    oldestFirst: "Oldest First", spoiler: "SPOILER", showSpoiler: "Show Spoiler", hideSpoiler: "Hide Spoiler",
    confirmDelete: "Are you sure you want to delete this comment? Its replies will also be deleted.",
    noCommentsYet: "No Comments Yet", beFirstToDiscuss: "Be the first to start a discussion!",
    loadingComments: "Loading Comments", failedToLoadComments: "Failed to Load Comments",
    commentPostedSuccessfully: "Comment Posted Successfully", commentUpdatedSuccessfully: "Comment Updated Successfully",
    commentDeletedSuccessfully: "Comment Deleted Successfully", replyPostedSuccessfully: "Reply Posted Successfully",
    edited: "Edited", writeReply: "Write a reply...", markSpoiler: "Mark as spoiler", sortBy: "Sort by",
    guest: "Guest", signInToDiscuss: "Sign in to join the conversation.", discussionSignInRequired: "Sign in to join the discussion.",
    justNow: "Just now",
    viewPaymentScreenshot: "View Payment Screenshot",
    noScreenshotAvailable: "No Screenshot Available",
    paymentQrManagement: "Cinema Payment QR Management",
    uploadQrCode: "Upload QR Code",
    replaceQrCode: "Replace QR Code",
    removeQrCode: "Remove QR Code",
    previewQrCode: "Preview QR Code",
    saveQrCode: "Save QR Code",
    scanToPay: "Scan this QR to complete your payment.",
    uploadPaymentReceipt: "Upload Payment Receipt",
    invalidImageFormat: "Choose a JPG, JPEG, PNG, or WebP image up to 5 MB.",
    uploadSuccessful: "Upload Successful",
    uploadFailed: "Upload Failed",
    loadingScreenshot: "Loading payment screenshot…",
    screenshotUnavailable: "This payment screenshot is unavailable.",
    noQrConfigured: "No QR code is configured.",
    confirmRemoveQr: "Remove the current cinema payment QR?",
    qrRemovedSuccessfully: "Payment QR removed"
  },
  km: {
    navHome: "ទំព័រដើម", navMovies: "ភាពយន្ត", navShowtimes: "ម៉ោងបញ្ចាំង", navWatchlist: "បញ្ជីចង់មើល", navResale: "លក់បន្តសំបុត្រ", navAbout: "អំពីពួកយើង",
    navTrending: "កំពុងពេញនិយម", login: "ចូលគណនី", register: "បង្កើតគណនី", searchMovies: "ស្វែងរកភាពយន្ត",
    featured: "លក្ខណៈពិសេសសប្តាហ៍នេះ", featuredMovies: "ភាពយន្តពិសេស", trendingMovies: "ភាពយន្តកំពុងពេញនិយម",
    popularMovies: "ភាពយន្តពេញនិយម", topRated: "ភាពយន្តវាយតម្លៃខ្ពស់", upcoming: "ភាពយន្តជិតមក", recommended: "ភាពយន្តណែនាំ",
    today: "ភាពយន្តបញ្ចាំងថ្ងៃនេះ", viewDetails: "មើលព័ត៌មាន", watchlist: "បន្ថែមទៅបញ្ជី", buyTickets: "ទិញសំបុត្រ",
    cinemas: "ទីតាំងរោងភាពយន្ត", releaseDate: "ថ្ងៃចេញផ្សាយ", cinemaLocation: "រោងភាពយន្ត", viewShowtimes: "មើលម៉ោងបញ្ចាំង",
    noUpcomingShowtimes: "មិនមានម៉ោងបញ្ចាំងនាពេលខាងមុខទេ", noShowtimesForSelectedDate: "មិនមានម៉ោងបញ្ចាំងសម្រាប់កាលបរិច្ឆេទនេះទេ។",
    invalidShowtimeData: "កាលបរិច្ឆេទ ឬម៉ោងបញ្ចាំងមិនត្រឹមត្រូវទេ។", pastShowtimeError: "ម៉ោងបញ្ចាំងនេះបានចាប់ផ្តើមរួចហើយ។",
    footerDescription: "គម្រោងសាកល្បងសម្រាប់ស្វែងរកភាពយន្ត និងសំបុត្រ។",
    footerDisclaimer: "Mythic Cinema គឺជាគម្រោងសិស្ស។ ព័ត៌មានទំនាក់ទំនង សាខា និងសេវាកម្មជាទិន្នន័យគំរូ ហើយមិនមែនជាផ្លូវការ។",
    footerExplore: "រកមើល", footerSupport: "ជំនួយអតិថិជន", footerContact: "ទំនាក់ទំនង — គំរូ", footerFollow: "តាមដាន",
    helpCenter: "មជ្ឈមណ្ឌលជំនួយ", contactUs: "ទាក់ទងពួកយើង", faqs: "សំណួរញឹកញាប់", bookingGuide: "មគ្គុទ្ទេសក៍កក់សំបុត្រ", ticketPolicies: "គោលនយោបាយសំបុត្រ",
    placeholderLinks: "តំណសង្គមជាទិន្នន័យគំរូ។",
    discussionComments: "ការពិភាក្សា / មតិយោបល់", movieConversation: "ការសន្ទនាអំពីភាពយន្ត", writeAComment: "សរសេរមតិយោបល់",
    shareThoughts: "ចែករំលែកគំនិតរបស់អ្នកអំពីភាពយន្តនេះ...", postComment: "បង្ហោះមតិយោបល់", reply: "ឆ្លើយតប",
    viewReplies: "មើលការឆ្លើយតប", hideReplies: "លាក់ការឆ្លើយតប", like: "ចូលចិត្ត", liked: "បានចូលចិត្ត", edit: "កែសម្រួល",
    delete: "លុប", save: "រក្សាទុក", cancel: "បោះបង់", newestFirst: "ថ្មីបំផុតមុន", mostLiked: "ចូលចិត្តច្រើនបំផុត",
    oldestFirst: "ចាស់បំផុតមុន", spoiler: "បង្ហាញសាច់រឿង", showSpoiler: "បង្ហាញសាច់រឿង", hideSpoiler: "លាក់សាច់រឿង",
    confirmDelete: "តើអ្នកប្រាកដថាចង់លុបមតិយោបល់នេះទេ? ការឆ្លើយតបរបស់វាក៏នឹងត្រូវលុបដែរ។",
    noCommentsYet: "មិនទាន់មានមតិយោបល់ទេ", beFirstToDiscuss: "ចាប់ផ្តើមការពិភាក្សាមុនគេ!",
    loadingComments: "កំពុងផ្ទុកមតិយោបល់", failedToLoadComments: "មិនអាចផ្ទុកមតិយោបល់បានទេ",
    commentPostedSuccessfully: "បានបង្ហោះមតិយោបល់ដោយជោគជ័យ", commentUpdatedSuccessfully: "បានធ្វើបច្ចុប្បន្នភាពមតិយោបល់ដោយជោគជ័យ",
    commentDeletedSuccessfully: "បានលុបមតិយោបល់ដោយជោគជ័យ", replyPostedSuccessfully: "បានបង្ហោះការឆ្លើយតបដោយជោគជ័យ",
    edited: "បានកែសម្រួល", writeReply: "សរសេរការឆ្លើយតប...", markSpoiler: "សម្គាល់ថាមានការបង្ហើបសាច់រឿង", sortBy: "តម្រៀបតាម",
    guest: "អ្នកទស្សនា", signInToDiscuss: "ចូលគណនីដើម្បីចូលរួមការសន្ទនា។", discussionSignInRequired: "ចូលគណនីដើម្បីចូលរួមការពិភាក្សា។",
    justNow: "ឥឡូវនេះ",
    viewPaymentScreenshot: "មើលរូបថតបង្កាន់ដៃទូទាត់",
    noScreenshotAvailable: "មិនមានរូបថតបង្កាន់ដៃទេ",
    paymentQrManagement: "ការគ្រប់គ្រង QR ទូទាត់របស់រោងភាពយន្ត",
    uploadQrCode: "បញ្ចូល QR ទូទាត់",
    replaceQrCode: "ជំនួស QR ទូទាត់",
    removeQrCode: "លុប QR ទូទាត់",
    previewQrCode: "មើល QR ជាមុន",
    saveQrCode: "រក្សាទុក QR",
    scanToPay: "ស្កេន QR នេះដើម្បីបញ្ចប់ការទូទាត់។",
    uploadPaymentReceipt: "បញ្ចូលរូបថតបង្កាន់ដៃទូទាត់",
    invalidImageFormat: "ជ្រើសរើសរូបភាព JPG, JPEG, PNG ឬ WebP ដែលមានទំហំមិនលើស 5 MB។",
    uploadSuccessful: "បានបញ្ចូលដោយជោគជ័យ",
    uploadFailed: "ការបញ្ចូលបានបរាជ័យ",
    loadingScreenshot: "កំពុងផ្ទុករូបថតបង្កាន់ដៃទូទាត់…",
    screenshotUnavailable: "មិនអាចប្រើរូបថតបង្កាន់ដៃទូទាត់នេះបានទេ។",
    noQrConfigured: "មិនទាន់មាន QR ទូទាត់ទេ។",
    confirmRemoveQr: "តើអ្នកចង់លុប QR ទូទាត់បច្ចុប្បន្នមែនទេ?",
    qrRemovedSuccessfully: "បានលុប QR ទូទាត់"
  },
};

function t(key) {
  return languageDictionary[state.language]?.[key] || languageDictionary.en[key] || key;
}

const resaleDictionary = {
  en: {
    localMode: "Demo Mode (Local)",
    localFallback: "Backend resale is unavailable. This page is using separate local demo data; backend listings have not been copied.",
    marketplace: "Ticket Resale",
    marketplaceSubtitle: "Browse unused tickets listed for resale by other cinema-goers.",
    sellTicket: "Resell Ticket",
    sellerCenter: "Seller center",
    sellUnused: "Resell an unused ticket",
    eligibleSubtitle: "Only eligible, unused tickets in your account can be listed.",
    browseMarketplace: "Browse marketplace",
    createListing: "List a ticket for resale",
    chooseTicket: "Choose an eligible ticket",
    payoutQrLabel: "Seller payout QR (required)",
    payoutQrHelp: "Upload the QR code the admin should use to pay you if your ticket sells. Only admins can view it.",
    resalePrice: "Resale price (USD)",
    pricePreview: "Price and payout preview",
    enterPrice: "Enter a valid resale price to see the 5% / 95% split.",
    publishListing: "List for Resale",
    schoolSimulation: "School-project demo only. Admins review receipts and record payouts manually; this app does not transfer real money.",
    noEligibleTickets: "No eligible tickets",
    eligibleHelp: "Unused, paid tickets with future showtimes appear here.",
    viewMyTickets: "View my tickets",
    yourListings: "Your listings",
    manageListings: "Manage tickets for sale",
    noListings: "You have not published any listings yet.",
    cancelListing: "Cancel listing",
    sellerHistory: "Seller history",
    salesPayouts: "Sales and payouts",
    noSales: "Completed sales will appear here.",
    buyerHistory: "Buyer history",
    purchaseHistory: "Resale purchases will appear here and in your profile.",
    purchasedTickets: "Purchased tickets",
    transparentSplit: "Transparent split:",
    commissionPolicy: "5% cinema commission · 95% seller payout. This demo records manual payments; it does not transfer real money.",
    searchPlaceholder: "Search movies or cinema",
    allBranches: "All branches",
    allMovies: "All movies",
    minPrice: "Min price",
    maxPrice: "Max price",
    newest: "Newest listings",
    lowestPrice: "Lowest price",
    available: "Available for Resale",
    listedForResale: "Listed for Resale",
    resalePending: "Resale Pending",
    sold: "Sold",
    pending: "Pending",
    pending_payment: "Awaiting buyer payment",
    pending_verification: "Receipt awaiting admin review",
    pending_seller_payout: "Admin payout pending",
    payment_rejected: "Payment rejected",
    completed: "Completed",
    cancelled: "Cancelled",
    noMatches: "No tickets match these filters",
    tryFilters: "Try a different movie, branch, or price range.",
    loading: "Loading available tickets…",
    originalPrice: "Original ticket price",
    cinemaCommission: "Cinema commission",
    sellerPayout: "Seller payout",
    seller: "Seller",
    cinema: "Cinema",
    showtime: "Showtime",
    seat: "Seat",
    details: "View details",
    buyTicket: "Request to buy",
    simulatedPayment: "Pay using the cinema QR and upload your receipt. The admin will verify it and pay the seller before transferring the ticket.",
    confirmPurchase: "Start purchase request",
    resalePriceCharged: "Resale price to pay",
    cancel: "Cancel",
    confirm: "Confirm request",
    purchased: "Payment request submitted",
    purchasedHelp: "Your request is waiting for admin verification. The ticket transfers only after the admin verifies your payment and manually pays the seller.",
    submitReceipt: "Submit payment receipt",
    resumePaymentHelp: "If you leave before submitting, continue from your buyer history.",
    requestSubmitted: "Receipt submitted",
    requestSubmittedHelp: "Your request is waiting for admin verification. The ticket transfers only after the admin verifies your payment and manually pays the seller.",
    ownPurchase: "You cannot purchase your own resale ticket.",
    listingPublished: "Your ticket has been listed for resale successfully!",
    confirmListing: "Are you sure you want to resell this ticket?\nYour ticket will be listed for other users to purchase.",
    listingCancelled: "Listing cancelled",
    confirmCancel: "Cancel this resale listing? The ticket will remain yours.",
    errorSignIn: "Please sign in to use ticket resale.",
    errorPrice: "Enter a valid price greater than zero with at most two decimal places.",
    errorOwner: "You can only list a ticket you currently own.",
    errorDuplicate: "This ticket already has an active resale listing.",
    errorOwnPurchase: "You cannot purchase your own resale ticket.",
    errorUnavailable: "This ticket or listing is no longer available.",
    errorTicketInfo: "This ticket is missing required resale information.",
    errorNotFound: "The requested ticket or listing was not found.",
    marketUnavailable: "Marketplace unavailable",
    backMarketplace: "Back to marketplace",
    originalPriceShort: "Original",
    errorPaymentFailed: "Payment was not accepted. The ticket was not transferred."
  },
  km: {
    localMode: "របៀបសាកល្បង (ក្នុងម៉ាស៊ីន)",
    localFallback: "សេវាលក់បន្ត Backend មិនអាចប្រើបានទេ។ ទំព័រនេះកំពុងប្រើទិន្នន័យសាកល្បងក្នុងម៉ាស៊ីនដាច់ដោយឡែក; មិនបានចម្លងបញ្ជីពី Backend ទេ។",
    marketplace: "លក់បន្តសំបុត្រ",
    marketplaceSubtitle: "រកមើលសំបុត្រដែលមិនទាន់ប្រើ និងដាក់លក់បន្តដោយអ្នកមើលភាពយន្ត។",
    sellTicket: "លក់សំបុត្របន្ត",
    sellerCenter: "មជ្ឈមណ្ឌលអ្នកលក់",
    sellUnused: "ដាក់សំបុត្រដែលមិនទាន់ប្រើលក់បន្ត",
    eligibleSubtitle: "អាចដាក់លក់តែសំបុត្រដែលមានសិទ្ធិ និងមិនទាន់ប្រើក្នុងគណនីរបស់អ្នកប៉ុណ្ណោះ។",
    browseMarketplace: "រកមើលទីផ្សារ",
    createListing: "ដាក់សំបុត្រលក់បន្ត",
    chooseTicket: "ជ្រើសសំបុត្រដែលមានសិទ្ធិ",
    payoutQrLabel: "QR ទទួលប្រាក់របស់អ្នកលក់ (ត្រូវការ)",
    payoutQrHelp: "បញ្ចូល QR ដែលអ្នកគ្រប់គ្រងត្រូវប្រើដើម្បីបង់ប្រាក់ឱ្យអ្នក ប្រសិនបើសំបុត្រលក់បាន។ មានតែអ្នកគ្រប់គ្រងប៉ុណ្ណោះអាចមើលឃើញ។",
    resalePrice: "តម្លៃលក់បន្ត (ដុល្លារ)",
    pricePreview: "ការបែងចែកតម្លៃ និងប្រាក់អ្នកលក់",
    enterPrice: "បញ្ចូលតម្លៃត្រឹមត្រូវ ដើម្បីមើលការបែងចែក ៥% / ៩៥%។",
    publishListing: "ដាក់លក់បន្ត",
    schoolSimulation: "សម្រាប់គម្រោងសាលាប៉ុណ្ណោះ។ អ្នកគ្រប់គ្រងពិនិត្យបង្កាន់ដៃ និងកត់ត្រាការបង់ប្រាក់ដោយដៃ; គេហទំព័រនេះមិនផ្ទេរប្រាក់ពិតទេ។",
    noEligibleTickets: "មិនមានសំបុត្រដែលមានសិទ្ធិទេ",
    eligibleHelp: "សំបុត្រដែលបានបង់ មិនទាន់ប្រើ និងមានម៉ោងបញ្ចាំងនាពេលអនាគតនឹងបង្ហាញនៅទីនេះ។",
    viewMyTickets: "មើលសំបុត្ររបស់ខ្ញុំ",
    yourListings: "ការដាក់លក់របស់អ្នក",
    manageListings: "គ្រប់គ្រងសំបុត្រដែលកំពុងលក់",
    noListings: "អ្នកមិនទាន់បានដាក់សំបុត្រលក់ទេ។",
    cancelListing: "បោះបង់ការដាក់លក់",
    sellerHistory: "ប្រវត្តិអ្នកលក់",
    salesPayouts: "ការលក់ និងប្រាក់អ្នកលក់",
    noSales: "ការលក់ដែលបានបញ្ចប់នឹងបង្ហាញនៅទីនេះ។",
    buyerHistory: "ប្រវត្តិអ្នកទិញ",
    purchaseHistory: "ការទិញលក់បន្តនឹងបង្ហាញនៅទីនេះ និងក្នុងប្រវត្តិរូបរបស់អ្នក។",
    purchasedTickets: "សំបុត្រដែលបានទិញ",
    transparentSplit: "ការបែងចែកច្បាស់លាស់៖",
    commissionPolicy: "កម្រៃជើងសាររោងកុន ៥% · អ្នកលក់ទទួលបាន ៩៥%។ គេហទំព័រសាកល្បងនេះកត់ត្រាការទូទាត់ដោយដៃ ប៉ុន្តែមិនផ្ទេរប្រាក់ពិតទេ។",
    searchPlaceholder: "ស្វែងរកភាពយន្ត ឬរោងកុន",
    allBranches: "គ្រប់សាខា",
    allMovies: "គ្រប់ភាពយន្ត",
    minPrice: "តម្លៃអប្បបរមា",
    maxPrice: "តម្លៃអតិបរមា",
    newest: "ការដាក់លក់ថ្មីបំផុត",
    lowestPrice: "តម្លៃទាបបំផុត",
    available: "អាចទិញបាន",
    listedForResale: "បានដាក់លក់បន្ត",
    resalePending: "ការលក់បន្តកំពុងរង់ចាំ",
    sold: "បានលក់",
    pending: "កំពុងរង់ចាំ",
    pending_payment: "រង់ចាំអ្នកទិញបង់ប្រាក់",
    pending_verification: "រង់ចាំអ្នកគ្រប់គ្រងពិនិត្យបង្កាន់ដៃ",
    pending_seller_payout: "រង់ចាំអ្នកគ្រប់គ្រងបង់អ្នកលក់",
    payment_rejected: "បង្កាន់ដៃត្រូវបានបដិសេធ",
    completed: "បានបញ្ចប់",
    cancelled: "បានបោះបង់",
    noMatches: "មិនមានសំបុត្រត្រូវនឹងតម្រងទាំងនេះទេ",
    tryFilters: "សាកល្បងភាពយន្ត សាខា ឬជួរតម្លៃផ្សេង។",
    loading: "កំពុងផ្ទុកសំបុត្រ…",
    originalPrice: "តម្លៃសំបុត្រដើម",
    cinemaCommission: "កម្រៃជើងសាររោងកុន",
    sellerPayout: "ប្រាក់អ្នកលក់ទទួលបាន",
    seller: "អ្នកលក់",
    cinema: "រោងកុន",
    showtime: "ម៉ោងបញ្ចាំង",
    seat: "កៅអី",
    details: "មើលព័ត៌មាន",
    buyTicket: "ស្នើសុំទិញ",
    simulatedPayment: "ស្កេន QR របស់រោងកុន ហើយបញ្ចូលបង្កាន់ដៃ។ អ្នកគ្រប់គ្រងនឹងពិនិត្យ និងបង់ប្រាក់ឱ្យអ្នកលក់ មុនពេលផ្ទេរសំបុត្រ។",
    confirmPurchase: "ចាប់ផ្តើមស្នើសុំទិញ",
    resalePriceCharged: "តម្លៃលក់បន្តដែលត្រូវបង់",
    cancel: "បោះបង់",
    confirm: "បញ្ជាក់សំណើ",
    purchased: "បានដាក់សំណើបង់ប្រាក់",
    purchasedHelp: "សំណើរបស់អ្នកកំពុងរង់ចាំអ្នកគ្រប់គ្រងពិនិត្យ។ សំបុត្រនឹងផ្ទេរបន្ទាប់ពីអ្នកគ្រប់គ្រងផ្ទៀងផ្ទាត់ការបង់ប្រាក់ និងបង់ប្រាក់ឱ្យអ្នកលក់ដោយដៃ។",
    submitReceipt: "បញ្ជូនបង្កាន់ដៃបង់ប្រាក់",
    resumePaymentHelp: "ប្រសិនបើអ្នកចាកចេញមុនពេលបញ្ជូន សូមបន្តពីប្រវត្តិអ្នកទិញ។",
    requestSubmitted: "បានបញ្ជូនបង្កាន់ដៃ",
    requestSubmittedHelp: "សំណើរបស់អ្នកកំពុងរង់ចាំអ្នកគ្រប់គ្រងពិនិត្យ។ សំបុត្រនឹងផ្ទេរបន្ទាប់ពីអ្នកគ្រប់គ្រងផ្ទៀងផ្ទាត់ការបង់ប្រាក់ និងបង់ប្រាក់ឱ្យអ្នកលក់ដោយដៃ។",
    ownPurchase: "អ្នកមិនអាចទិញសំបុត្រដែលខ្លួនឯងដាក់លក់បានទេ។",
    listingPublished: "សំបុត្ររបស់អ្នកត្រូវបានដាក់លក់បន្តដោយជោគជ័យ!",
    confirmListing: "តើអ្នកប្រាកដថាចង់លក់សំបុត្រនេះបន្តមែនទេ?\nសំបុត្ររបស់អ្នកនឹងត្រូវបានដាក់ឱ្យអ្នកផ្សេងទិញ។",
    listingCancelled: "បានបោះបង់ការដាក់លក់",
    confirmCancel: "បោះបង់ការដាក់សំបុត្រលក់នេះឬ? សំបុត្រនៅតែជារបស់អ្នក។",
    errorSignIn: "សូមចូលគណនីដើម្បីប្រើការលក់បន្តសំបុត្រ។",
    errorPrice: "បញ្ចូលតម្លៃត្រឹមត្រូវធំជាងសូន្យ និងមានខ្ទង់ទសភាគមិនលើសពីពីរ។",
    errorOwner: "អ្នកអាចដាក់លក់តែសំបុត្រដែលអ្នកជាម្ចាស់ប៉ុណ្ណោះ។",
    errorDuplicate: "សំបុត្រនេះមានការដាក់លក់សកម្មរួចហើយ។",
    errorOwnPurchase: "អ្នកមិនអាចទិញសំបុត្រដែលខ្លួនឯងដាក់លក់បានទេ។",
    errorUnavailable: "សំបុត្រ ឬការដាក់លក់នេះលែងមានទៀតហើយ។",
    errorTicketInfo: "សំបុត្រនេះខ្វះព័ត៌មានចាំបាច់សម្រាប់លក់បន្ត។",
    errorNotFound: "រកមិនឃើញសំបុត្រ ឬការដាក់លក់ដែលបានស្នើទេ។",
    marketUnavailable: "ទីផ្សារមិនអាចប្រើបានទេ",
    backMarketplace: "ត្រឡប់ទៅទីផ្សារ",
    originalPriceShort: "តម្លៃដើម",
    errorPaymentFailed: "ការទូទាត់មិនត្រូវបានទទួលយកទេ។ សំបុត្រមិនត្រូវបានផ្ទេរទេ។"
  },
};

function resaleText(key) {
  return resaleDictionary[state.language]?.[key] || resaleDictionary.en[key] || key;
}

function resaleError(error) {
  const messages = {
    "Please sign in to use ticket resale.": "errorSignIn",
    "Enter a valid price with at most two decimal places.": "errorPrice",
    "The resale price must be greater than zero.": "errorPrice",
    "You can only list a ticket you currently own.": "errorOwner",
    "This ticket already has an active resale listing.": "errorDuplicate",
    "You cannot purchase your own resale ticket.": "errorOwnPurchase",
    "This ticket is no longer eligible for resale.": "errorUnavailable",
    "This ticket or listing is no longer available.": "errorUnavailable",
    "This resale ticket has already been sold or is unavailable.": "errorUnavailable",
    "Ticket ownership or availability has changed.": "errorUnavailable",
    "You can only cancel your own listing.": "errorOwner",
    "Only an active listing can be cancelled.": "errorUnavailable",
    "Simulated payment failed. The ticket was not transferred.": "errorPaymentFailed",
    "This ticket is missing required resale information.": "errorTicketInfo",
    "Ticket not found.": "errorNotFound",
    "Resale listing not found.": "errorNotFound"
  };
  return resaleText(messages[error.message]) || error.message;
}

function getMovieText(movie, field) {
  const translated = movie?.translations?.[state.language]?.[field];
  return typeof translated === "string" && translated.trim()
    ? translated
    : typeof movie?.[field] === "string" ? movie[field] : "";
}

function getHeroText(slide, field) {
  const movie = state.movies.find(item => Number(item.id) === Number(slide.movieId || slide.id));
  return movie && slide[field] === movie[field] ? getMovieText(movie, field) : slide[field];
}

function applyLanguage() {
  document.documentElement.lang = "en";
  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;
    if (languageDictionary[state.language]?.[key]) element.textContent = t(key);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
}

function setTheme(theme) {
  state.theme = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = state.theme;
  localStorage.setItem("mc_theme", state.theme);
  const button = document.getElementById("themeToggle");
  if (button) {
    button.textContent = state.theme === "light" ? "☀" : "☾";
    button.setAttribute("aria-label", state.theme === "light" ? "Switch to dark mode" : "Switch to light mode");
  }
  const buttonMobile = document.getElementById("themeToggleMobile");
  if (buttonMobile) {
    buttonMobile.textContent = state.theme === "light" ? "☀" : "☾";
    buttonMobile.setAttribute("aria-label", state.theme === "light" ? "Switch to dark mode" : "Switch to light mode");
  }
}

function renderFooter() {
  const footer = state.siteSettings.footer;
  document.getElementById("footerDescription").textContent = footer.description;
  document.getElementById("footerPhone").textContent = footer.phone;
  document.getElementById("footerHours").textContent = footer.hours;
  document.getElementById("footerCopyright").textContent = footer.copyright;
  const email = document.getElementById("footerEmail");
  email.textContent = footer.contactEmail;
  email.href = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(footer.contactEmail) ? `mailto:${footer.contactEmail}` : "#";
  document.getElementById("footerBranches").innerHTML = state.siteSettings.branches.map(branch =>
    `<p><strong>${escapeHtml(branch.name)}</strong><br>${escapeHtml(branch.address)}</p>`
  ).join("");
  const socialLinks = {
    facebook: {
      name: "Facebook",
      icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M14.2 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.4-.1-2.5 0-4.2 1.5-4.2 4.3V10H8v3h2.9v8h3.3Z"/></svg>`
    },
    instagram: {
      name: "Instagram",
      icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/></svg>`
    },
    telegram: {
      name: "Telegram",
      icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m22 2-7 20-4-8-9-4 20-8Z"/><path d="M22 2 11 14"/></svg>`
    },
    youtube: {
      name: "YouTube",
      icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="5.5" width="18" height="13" rx="4"/><path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none"/></svg>`
    }
  };
  const defaultSocialUrls = {
    facebook: "https://www.facebook.com/",
    instagram: "https://www.instagram.com/accounts/login/?hl=en",
    telegram: "https://web.telegram.org/a/",
    youtube: "https://www.youtube.com/"
  };
  document.getElementById("footerSocials").innerHTML = Object.entries(socialLinks).map(([key, social]) =>
    `<a class="social-link" data-social="${key}" href="${escapeHtml(footer.social[key] || defaultSocialUrls[key])}" aria-label="${social.name}" target="_blank" rel="noopener noreferrer">${social.icon}</a>`
  ).join("");
}

function applySiteSettings() {
  const appearance = state.siteSettings.appearance;
  document.documentElement.style.setProperty("--accent", appearance.primaryButtonColor);
  document.documentElement.style.setProperty("--gold", appearance.accentColor);
  document.documentElement.style.setProperty("--accent-hover", appearance.secondaryColor);
  renderFooter();
  setTheme(state.theme);
}

async function loadSiteSettings() {
  if (!siteSettingsLoaded) {
    // Site appearance and branch presentation are frontend configuration. Movie
    // and showtime data still comes from the PostgreSQL API.
    state.siteSettings = window.CinemaSiteSettings.mergeSiteSettings(DEFAULT_SITE_SETTINGS, state.movies);
    siteSettingsLoaded = true;
  }
  applySiteSettings();
}

function saveDemoWatchlist() {
  const storedWatchlist = JSON.parse(localStorage.getItem("cw_watchlist") || "[]");
  const otherUsers = storedWatchlist.filter(item => String(item.userId) !== String(state.user?.id));
  localStorage.setItem("cw_watchlist", JSON.stringify([...otherUsers, ...state.watchlist]));
}

function getDemoResaleContext() {
  return {
    bookings: state.bookings,
    movies: state.movies,
    cinemas: state.siteSettings.branches,
    users: state.adminUsers
  };
}

function getInitialShowtimeDate(dates, storageKey) {
  const savedDate = localStorage.getItem(storageKey);
  return dates.includes(savedDate) ? savedDate : dates[0] || "";
}

function renderShowtimeDateFilters(container, dates, selectedDate, onChange) {
  if (!container) return;
  if (!dates.length) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `<div class="showtime-date-strip" role="group" aria-label="Showtime date">${dates.filter(date => date !== selectedDate).map(date => {
    const dateObject = new Date(`${date}T00:00:00`);
    const weekday = dateObject.toLocaleDateString(state.language, { weekday: "short" });
    const monthDay = dateObject.toLocaleDateString(state.language, { month: "short", day: "numeric" });
    return `<button type="button" class="showtime-date-chip" data-showtime-date="${escapeHtml(date)}" aria-pressed="false"><span>${escapeHtml(weekday)}</span><strong>${escapeHtml(monthDay)}</strong></button>`;
  }).join("")}</div>`;
  container.querySelectorAll("[data-showtime-date]").forEach(button => {
    button.addEventListener("click", () => onChange(button.dataset.showtimeDate));
  });
}

function toast(message, type = "success") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  document.getElementById("toastRegion").appendChild(item);
  setTimeout(() => item.remove(), 3200);
}

function openModal(html) {
  if (modalImageObjectUrl) URL.revokeObjectURL(modalImageObjectUrl);
  modalImageObjectUrl = "";
  const modal = modalBackdrop.querySelector(".modal");
  modal.classList.toggle("modal-wide", html.includes("payment-lightbox-image"));
  modal.classList.toggle("modal-admin", html.includes('id="admin'));
  modal.classList.toggle("modal-auth", html.includes('class="auth-modal"'));
  modal.classList.toggle("modal-resale-detail", html.includes('class="resale-detail-modal"'));
  modalContent.innerHTML = html;
  modalBackdrop.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeModal() {
  if (modalImageObjectUrl) URL.revokeObjectURL(modalImageObjectUrl);
  modalImageObjectUrl = "";
  modalBackdrop.classList.add("hidden");
  document.body.classList.remove("modal-open");
  modalContent.replaceChildren();
}

async function openBookingPaymentScreenshot(code) {
  openModal(`<h2>${escapeHtml(t("viewPaymentScreenshot"))}</h2><p id="paymentScreenshotLoading" role="status">${escapeHtml(t("loadingScreenshot"))}</p><img id="paymentScreenshotFull" class="payment-lightbox-image hidden" alt="${escapeHtml(t("viewPaymentScreenshot"))}">`);
  try {
    let imageBlob;
    if (window.CinemaAPI.demoMode) {
      if (state.user?.role !== "admin") throw new Error("Administrator access required");
      imageBlob = await readDemoImage(`payment-screenshot:${code}`);
    } else {
      const response = await fetch(`${window.CinemaAPI.baseUrl}/api/admin/payments/${encodeURIComponent(code)}/screenshot`, {
        headers: { Authorization: `Bearer ${state.token}` }
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || t("screenshotUnavailable"));
      }
      imageBlob = await response.blob();
    }
    if (!imageBlob) throw new Error(t("screenshotUnavailable"));
    const imageUrl = URL.createObjectURL(imageBlob);
    if (modalBackdrop.classList.contains("hidden")) {
      URL.revokeObjectURL(imageUrl);
      return;
    }
    modalImageObjectUrl = imageUrl;
    const image = document.getElementById("paymentScreenshotFull");
    const loading = document.getElementById("paymentScreenshotLoading");
    image.addEventListener("load", () => {
      loading.remove();
      image.classList.remove("hidden");
    }, { once: true });
    image.addEventListener("error", () => {
      image.remove();
      loading.textContent = t("screenshotUnavailable");
    }, { once: true });
    image.src = imageUrl;
  } catch (error) {
    const loading = document.getElementById("paymentScreenshotLoading");
    if (loading) loading.textContent = t("screenshotUnavailable");
    toast(error.message, "error");
  }
}

document.getElementById("modalClose").addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (event) => { if (event.target === modalBackdrop) closeModal(); });
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");
const setNavigationOpen = (open) => {
  navLinks.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
menuToggle.setAttribute("aria-controls", "navLinks");
menuToggle.setAttribute("aria-expanded", "false");
menuToggle.addEventListener("click", () => setNavigationOpen(!navLinks.classList.contains("open")));
document.addEventListener("click", event => {
  if (!event.target.closest(".navbar")) setNavigationOpen(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") setNavigationOpen(false);
});
const genresNav = document.querySelector(".genres-nav");
const genresTrigger = document.querySelector(".genres-trigger");
if (genresNav && genresTrigger) {
  genresTrigger.addEventListener("click", () => {
    const open = genresNav.classList.toggle("open");
    genresTrigger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".genres-nav")) {
      genresNav.classList.remove("open");
      genresTrigger.setAttribute("aria-expanded", "false");
    }
  });
}
document.getElementById("themeToggle").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
document.getElementById("themeToggleMobile").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));

function setUserUI() {
  const loggedIn = Boolean(state.user);
  document.getElementById("loginButton").classList.toggle("hidden", loggedIn);
  document.getElementById("registerButton").classList.toggle("hidden", loggedIn);
  const profile = document.getElementById("profileButton");
  profile.classList.toggle("hidden", !loggedIn);
  if (loggedIn) profile.textContent = state.user.name.charAt(0).toUpperCase();
}

async function requireAuth() {
  if (state.user) return true;
  openAuth("login");
  return false;
}

document.getElementById("loginButton").addEventListener("click", () => openAuth("login"));
document.getElementById("registerButton").addEventListener("click", () => openAuth("register"));
document.getElementById("profileButton").addEventListener("click", () => {
  location.hash = state.user?.role === "admin" ? "#/admin" : "#/profile";
});
const navMovieSearch = document.getElementById("navMovieSearch");
const navSearchSuggestions = document.getElementById("navSearchSuggestions");

navMovieSearch.addEventListener("input", () => {
  const query = navMovieSearch.value.trim().toLowerCase();
  if (!query) {
    navSearchSuggestions.classList.add("hidden");
    navSearchSuggestions.innerHTML = "";
    return;
  }
  const matches = state.movies.filter(movie =>
    `${getMovieText(movie, "title")} ${movie.genre.join(" ")}`.toLowerCase().includes(query)
  ).slice(0, 6);
  navSearchSuggestions.innerHTML = matches.length
    ? matches.map(movie => `<a class="nav-suggestion" href="#/movie/${movie.id}"><img src="${escapeHtml(movie.poster)}" alt=""><div><strong>${escapeHtml(getMovieText(movie, "title"))}</strong><span>${escapeHtml(movie.genre.slice(0, 2).join(" · "))} · ${movie.releaseDate.slice(0, 4)}</span></div></a>`).join("")
    : `<div class="nav-suggestion-empty">No movies found</div>`;
  navSearchSuggestions.classList.remove("hidden");
});

document.addEventListener("click", event => {
  if (!event.target.closest(".nav-search")) {
    navSearchSuggestions.classList.add("hidden");
  }
});

navMovieSearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    const query = event.target.value.trim();
    location.hash = "#/movies";
    setTimeout(() => {
      const search = document.getElementById("movieSearch");
      if (search) {
        search.value = query;
        search.dispatchEvent(new Event("input", { bubbles: true }));
        search.focus();
      }
    }, 100);
  }
});

async function loadPersonalData() {
  if (window.CinemaAPI.demoMode) {
    state.watchlist = JSON.parse(localStorage.getItem("cw_watchlist") || "[]")
      .filter(item => String(item.userId) === String(state.user?.id));
    state.bookings = JSON.parse(localStorage.getItem("cw_bookings") || "[]");
    return;
  }
  if (!state.user) return;
  try {
    const [watchlist, bookings] = await Promise.all([
      api("/api/watchlist").catch(() => []),
      api("/api/bookings").catch(() => [])
    ]);
    state.watchlist = watchlist;
    state.bookings = bookings;
  } catch (error) {
    console.error(error);
  }
}

async function toggleWatchlist(movieId) {
  if (!(await requireAuth())) return;
  const existing = state.watchlist.find((item) => item.movieId === Number(movieId));
  try {
    if (existing) {
      state.watchlist = await api(`/api/watchlist/${movieId}`, { method: "DELETE" });
      toast("Removed from watchlist");
    } else {
      state.watchlist = await api("/api/watchlist", { method: "POST", body: JSON.stringify({ movieId, category: "want" }) });
      toast("Saved to watchlist");
    }
    route();
  } catch (error) { toast(error.message, "error"); }
}

function movieCard(movie) {
  const saved = state.watchlist.some((item) => item.movieId === movie.id);
  const title = getMovieText(movie, "title");
  const dateLocale = { en: "en-US", km: "km-KH" }[state.language] || "en-US";
  const releaseDate = new Date(`${movie.releaseDate}T00:00:00`).toLocaleDateString(dateLocale, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
  const cinemaLocations = [...new Set(state.adminShowtimes
    .filter(show => String(show.movieId) === String(movie.id) && ShowtimeDateTime.isUpcomingShowtime(show.date, show.time))
    .map(show => state.siteSettings.branches.find(branch => String(branch.id) === String(show.cinemaId))?.location)
    .filter(Boolean))];
  const cinemaInfo = cinemaLocations.length ? cinemaLocations.join(" · ") : t("noUpcomingShowtimes");
  return `<article class="movie-card">
    ${movie.status === "Coming Soon" ? '<span class="status-badge">Coming soon</span>' : ""}
    <a class="poster-wrap" href="#/movie/${movie.id}">
      <img src="${movie.poster}" alt="${escapeHtml(title)} official poster" loading="lazy" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'">
      <span class="card-rating">★ ${movie.rating}</span>
    </a>
    <h3><a href="#/movie/${movie.id}">${escapeHtml(title)}</a></h3>
    <div class="movie-card-info">
      <p><strong>${t("releaseDate")}:</strong> ${releaseDate}</p>
      <p class="movie-cinema-info" title="${escapeHtml(cinemaInfo)}"><strong>${t("cinemaLocation")}:</strong> ${escapeHtml(cinemaInfo)}</p>
    </div>
    <div class="card-actions">
      <a class="button card-details" href="#/movie/${movie.id}">${t("viewDetails")}</a>
      <button class="button card-watchlist ${saved ? "saved" : ""}" data-save="${movie.id}" aria-label="${saved ? "Remove from" : "Add to"} watchlist">${saved ? "✓ Saved" : `+ ${t("watchlist")}`}</button>
    </div>
  </article>`;
}

function bindSaveButtons() {
  document.querySelectorAll("[data-save]").forEach((button) => button.addEventListener("click", () => toggleWatchlist(button.dataset.save)));
}

function getHeroPosterUrl(posterUrl) {
  return posterUrl.replace("image.tmdb.org/t/p/w500/", "image.tmdb.org/t/p/w1280/");
}

function setupHeroSlider(slides) {
  if (!slides.length) return;
  clearInterval(heroSliderTimer);
  heroSlides = slides;
  heroSlideIndex = 0;
  const banner = document.getElementById("heroBanner");
  const image = document.getElementById("heroImage");
  const poster = document.getElementById("heroPoster");
  if (!banner || !image) return;
  let slideRenderSequence = 0;
  let posterTimer = null;

  slides.forEach(slide => {
    const preload = new Image();
    preload.src = slide.backdrop;
  });

  const showSlide = (index, resetTimer = false) => {
    heroSlideIndex = (index + slides.length) % slides.length;
    const renderSequence = ++slideRenderSequence;
    const slide = slides[heroSlideIndex];
    image.classList.remove("visible");
    const nextImage = new Image();
    nextImage.onload = () => {
      if (renderSequence !== slideRenderSequence) return;
      image.src = slide.backdrop;
      requestAnimationFrame(() => image.classList.add("visible"));
    };
    nextImage.onerror = () => {
      if (renderSequence !== slideRenderSequence) return;
      image.src = getHeroPosterUrl(slide.poster);
      image.classList.add("visible");
    };
    nextImage.src = slide.backdrop;
    if (poster) {
      poster.style.opacity = "0";
      poster.style.transform = "scale(.985)";
      clearTimeout(posterTimer);
      posterTimer = setTimeout(() => {
        if (renderSequence !== slideRenderSequence) return;
        poster.src = getHeroPosterUrl(slide.poster);
        poster.onerror = () => { poster.src = "assets/images/movies/movie-placeholder.svg"; };
        poster.style.opacity = "1";
        poster.style.transform = "scale(1)";
      }, 180);
    }

    banner.querySelector(".eyebrow").textContent = t("featured");
    banner.querySelector("h1").textContent = slide.title;
    banner.querySelector(".hero-meta").innerHTML = `<span class="rating-pill">★ ${slide.rating}</span><span>${escapeHtml(slide.genre.slice(0, 2).join(" / "))}</span><span>${slide.duration} min</span><span>${new Date(slide.releaseDate).getFullYear()}</span>`;
    banner.querySelector("p").textContent = slide.description;
    const movieId = slide.movieId || slide.id;
    banner.querySelector(".hero-actions").innerHTML = `<a class="button primary" href="#/showtimes?movie=${movieId}">Watch Now</a><button class="button ghost" data-hero-watchlist="${movieId}" type="button">＋ Watchlist</button><a class="button ghost" href="#/movie/${movieId}">Details</a>`;
    const heroWatchlist = banner.querySelector("[data-hero-watchlist]");
    if (heroWatchlist) heroWatchlist.addEventListener("click", () => toggleWatchlist(slide.id));
    banner.querySelectorAll(".hero-dot").forEach((dot, dotIndex) => dot.classList.toggle("active", dotIndex === heroSlideIndex));
    if (resetTimer) startSlider();
  };

  const startSlider = () => {
    if (heroPaused || !state.siteSettings.hero.autoplay || slides.length < 2) return;
    clearInterval(heroSliderTimer);
    heroSliderTimer = setInterval(() => {
      showSlide(heroSlideIndex + 1, false);
    }, state.siteSettings.hero.interval);
  };

  banner.querySelector("#heroPrev").addEventListener("click", () => {
    const activeIndex = [...banner.querySelectorAll(".hero-dot")].findIndex(dot => dot.classList.contains("active"));
    showSlide(activeIndex < 0 ? heroSlideIndex - 1 : activeIndex - 1, true);
  });
  banner.querySelector("#heroNext").addEventListener("click", () => {
    const activeIndex = [...banner.querySelectorAll(".hero-dot")].findIndex(dot => dot.classList.contains("active"));
    showSlide(activeIndex < 0 ? heroSlideIndex + 1 : activeIndex + 1, true);
  });
  banner.querySelectorAll(".hero-dot").forEach(dot => {
    dot.addEventListener("click", () => showSlide(Number(dot.dataset.slide), true));
  });
  banner.addEventListener("mouseenter", () => { heroPaused = true; clearInterval(heroSliderTimer); });
  banner.addEventListener("mouseleave", () => { heroPaused = false; startSlider(); });
  banner.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      const activeIndex = [...banner.querySelectorAll(".hero-dot")].findIndex(dot => dot.classList.contains("active"));
      showSlide(activeIndex - 1, true);
    }
    if (event.key === "ArrowRight") {
      const activeIndex = [...banner.querySelectorAll(".hero-dot")].findIndex(dot => dot.classList.contains("active"));
      showSlide(activeIndex + 1, true);
    }
  });

  showSlide(heroSlideIndex);
  startSlider();
}

async function homeRoute() {
  app.innerHTML = `<div class="loading"></div>`;
  if (!state.movies.length) state.movies = await api("/api/movies");
  await api("/api/showtimes");
  const movieById = new Map(state.movies.map(movie => [String(movie.id), movie]));
  const configuredSlides = state.siteSettings.hero.slides.filter(slide => slide.enabled);
  const heroSlides = (configuredSlides.length ? configuredSlides : state.movies.slice(0, 5)).map(configured => {
    const movie = movieById.get(String(configured.movieId || configured.id)) || state.movies[0];
    return { ...movie, ...configured, id: movie.id, movieId: movie.id };
  });
  const feature = heroSlides[0] || state.movies[0];
  app.innerHTML = `
    <section class="hero" id="heroBanner" tabindex="0" aria-label="Featured movie slider">
      <img class="hero-image visible" id="heroImage" src="${feature.backdrop}" alt="${escapeHtml(feature.title)} cinematic backdrop">
      <div class="hero-content">
        <div class="eyebrow">${t("featured")}</div>
        <h1>${escapeHtml(feature.title)}</h1>
        <div class="hero-meta"><span class="rating-pill">★ ${feature.rating}</span><span>${feature.genre.slice(0, 2).join(" / ")}</span><span>${feature.duration} min</span><span>${new Date(feature.releaseDate).getFullYear()}</span></div>
        <p>${escapeHtml(feature.description)}</p>
        <div class="hero-actions"><a class="button primary" href="#/showtimes?movie=${feature.id}">Watch Now</a><button class="button ghost" data-hero-watchlist="${feature.id}" type="button">＋ Watchlist</button><a class="button ghost" href="#/movie/${feature.id}">Details</a></div>
      </div>
      <div class="hero-art"><img id="heroPoster" src="${getHeroPosterUrl(feature.poster)}" alt="${escapeHtml(feature.title)} poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'"></div>
      <div class="hero-controls" aria-label="Hero slider controls">
        <button class="hero-arrow" id="heroPrev" type="button" aria-label="Previous movie">‹</button>
        <div class="hero-dots">${heroSlides.map((slide, index) => `<button class="hero-dot ${index === 0 ? "active" : ""}" type="button" data-slide="${index}" aria-label="Show ${escapeHtml(slide.title)}" aria-current="${index === 0 ? "true" : "false"}"></button>`).join("")}</div>
        <button class="hero-arrow" id="heroNext" type="button" aria-label="Next movie">›</button>
      </div>
    </section>
    <div class="page" style="padding-top:20px">
      <section class="section">
        <div class="section-heading"><h2>${t("featuredMovies")}</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.slice(0, 5).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("trendingMovies")}</h2><a href="#/movies">Explore more →</a></div>
        <div class="movie-grid">${[...state.movies].sort((a, b) => b.rating - a.rating).slice(0, 5).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("today")}</h2><a href="#/showtimes">View showtimes →</a></div>
        <div class="movie-grid">${[...new Map(state.adminShowtimes.filter(show => show.date === new Date().toISOString().slice(0, 10)).map(show => [show.movieId, state.movies.find(movie => movie.id === show.movieId)])).values()].filter(Boolean).slice(0, 5).map(movieCard).join("") || `<div class="empty-state" style="grid-column:1/-1"><h3>No movies are showing today</h3><a class="button primary" href="#/showtimes">Browse upcoming showtimes</a></div>`}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("upcoming")}</h2><a href="#/movies">Explore catalog →</a></div>
        <div class="movie-grid">${[...state.movies].reverse().slice(0, 5).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("cinemas")}</h2><a href="#/showtimes">View showtimes →</a></div>
        <div class="cinema-grid">${state.siteSettings.branches.map((cinema, index) => `
          <article class="cinema-card">
            <div class="cinema-visual" aria-hidden="true">MC ${index + 1}</div>
            <div class="cinema-card-body">
              <h3>${escapeHtml(cinema.name)}</h3>
              <div class="cinema-location">${escapeHtml(cinema.location)}</div>
              <div class="facility-list">${cinema.rooms.map(room => `<span>${escapeHtml(room)}</span>`).join("")}</div>
              <a class="button primary" href="#/showtimes?branch=${encodeURIComponent(cinema.id)}">${t("viewShowtimes")}</a>
            </div>
          </article>`).join("")}</div>
      </section>
      <section class="section">
        <div class="quick-grid">
          <a class="quick-card" href="#/showtimes"><div><div class="eyebrow">Booking</div><h3>Find a showtime</h3><p>Choose a cinema and reserve seats</p></div><div class="quick-icon">◷</div></a>
          <a class="quick-card" href="#/watchlist"><div><div class="eyebrow">Collection</div><h3>My watchlist</h3><p>Movies saved for later</p></div><div class="quick-icon">＋</div></a>
          <a class="quick-card" href="#/about"><div><div class="eyebrow">Our cinemas</div><h3>Explore our locations</h3><p>Discover three fictional cinema concepts</p></div><div class="quick-icon">⌖</div></a>
        </div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("topRated")}</h2><a href="#/movies">See top rated →</a></div>
        <div class="movie-grid">${[...state.movies].sort((a, b) => b.rating - a.rating).slice(0, 5).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("popularMovies")}</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.filter(movie => movie.category === "Popular").slice(0, 5).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>Recently Added</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.filter(movie => movie.category === "Recently Added").slice(0, 5).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("recommended")}</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.filter(movie => movie.category === "Recommended").slice(0, 5).map(movieCard).join("")}</div>
      </section>
    </div>
  `;
  bindSaveButtons();
  setupHeroSlider(heroSlides);
}

async function route() {
  const hash = location.hash.slice(1) || "/";
  const path = hash.split("?")[0];
  state.route = path;
  const adminView = state.user?.role === "admin" &&
    (path === "/admin" || path.startsWith("/admin/") || path === "/profile");
  document.body.classList.toggle("admin-mode", Boolean(adminView));
  clearInterval(heroSliderTimer);
  heroSliderTimer = null;
  heroPaused = false;
  document.querySelectorAll(".nav-links a").forEach(link => link.classList.toggle("active", link.dataset.route === (path.startsWith("/movie") ? "/movies" : path.startsWith("/resale") ? "/resale" : path)));
  setNavigationOpen(false);
  window.scrollTo({ top: 0, behavior: "instant" });
  try {
    if (!state.movies.length) state.movies = await api("/api/movies");
    await loadSiteSettings();
    if (path === "/") await homeRoute();
    else if (path === "/admin" || path.startsWith("/admin/")) await adminRoute(path.split("/")[2] || "dashboard");
    else if (path === "/movies") await moviesRoute();
    else if (path === "/trending") await trendingRoute();
    else if (path === "/new-releases") await catalogRoute("new-releases");
    else if (path === "/popular") await catalogRoute("popular");
    else if (path === "/genres") await genresRoute(location.hash.split("?")[1] || "");
    else if (path === "/login") openAuth("login");
    else if (path === "/register") openAuth("register");
    else if (path.startsWith("/movie/")) await detailsRoute(path.split("/")[2]);
    else if (path === "/showtimes") await showtimesRoute();
    else if (path.startsWith("/payment/")) await paymentRoute(decodeURIComponent(path.slice("/payment/".length)));
    else if (path.startsWith("/booking/")) await bookingRoute(path.split("/")[2]);
    else if (path.startsWith("/ticket/")) await ticketRoute(decodeURIComponent(path.slice("/ticket/".length)));
    else if (path === "/watchlist") await watchlistRoute();
    else if (path === "/resale") await resaleRoute();
    else if (path === "/resale/sell") await resaleRoute("sell");
    else if (path === "/profile" && state.user?.role === "admin") await adminRoute();
    else if (path === "/profile") await profileRoute();
    else if (path === "/about") aboutRoute();
    else if (["/offers", "/privacy", "/terms"].includes(path)) informationRoute(path.slice(1));
    else app.innerHTML = `<div class="page"><div class="empty-state"><h3>Page not found</h3><a class="button primary" href="#/">Back home</a></div></div>`;
  } catch (error) {
    app.innerHTML = `<div class="page"><div class="empty-state"><div class="empty-icon">!</div><h3>Could not load this page</h3><p>${escapeHtml(error.message)}</p><button class="button primary" id="retryCurrentRoute" type="button">Try again</button></div></div>`;
    document.getElementById("retryCurrentRoute")?.addEventListener("click", route);
  }
}

document.addEventListener("click", event => {
  if (event.target.matches("[data-feedback]")) feedbackRoute();
});

window.addEventListener("storage", event => {
  if (!window.CinemaAPI.demoMode || event.key !== "cw_bookings") return;
  try {
    refreshDemoBookings();
  } catch (error) {
    toast(error.message, "error");
    return;
  }
  if (state.user?.role === "admin") {
    const section = state.route === "/admin" ? "dashboard" : state.route.split("/")[2];
    if (["dashboard", "bookings", "payments"].includes(section)) renderAdminContent(section);
  } else if (state.route === "/profile") {
    profileRoute();
  }
});

if (!location.hash && document.body.dataset.initialRoute) {
  const entryRoute = document.body.dataset.initialRoute;
  const entryQuery = new URLSearchParams(location.search);
  const entryId = entryQuery.get("id") || entryQuery.get("showtimeId") || entryQuery.get("showtime");
  if (entryRoute === "/movie") location.hash = entryId ? `#/movie/${encodeURIComponent(entryId)}` : "#/movies";
  else if (entryRoute === "/booking") location.hash = entryId ? `#/booking/${encodeURIComponent(entryId)}` : "#/showtimes";
  else location.hash = `#${entryRoute}`;
}
window.addEventListener("hashchange", route);
setUserUI();
setTheme(state.theme);
applyLanguage();
route();
