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
  state.bookings = bookings;
}

const initialSiteSettings = getStoredSiteSettings();

const state = {
  movies: window.CinemaAPI.demoMode ? window.CinemaDemoData.movies : [],
  watchlist: JSON.parse(localStorage.getItem("cw_watchlist") || "[]"),
  bookings: JSON.parse(localStorage.getItem("cw_bookings") || "[]"),
  reviews: JSON.parse(localStorage.getItem("cw_reviews") || "{}"),
  feedback: JSON.parse(localStorage.getItem("cw_feedback") || "[]"),
  adminMovies: JSON.parse(localStorage.getItem("mc_admin_movies") || "null") || window.CinemaDemoData.movies.map(movie => ({ ...movie })),
  adminShowtimes: JSON.parse(localStorage.getItem("mc_admin_showtimes") || "null") || window.CinemaDemoData.showtimes.map(show => ({ ...show })),
  adminUsers: JSON.parse(localStorage.getItem("mc_admin_users") || "null") || [
    { id: "admin", name: "Mythic Cinema Admin", email: "admin@mythiccinema.com", role: "admin", blocked: false, createdAt: "2026-01-01" },
    { id: "demo-user-1", name: "Sok Dara", email: "dara@example.com", role: "user", blocked: false, createdAt: "2026-10-12" },
    { id: "demo-user-2", name: "Maya Chen", email: "maya@example.com", role: "user", blocked: false, createdAt: "2026-11-03" }
  ],
  adminActivity: JSON.parse(localStorage.getItem("mc_admin_activity") || "[]"),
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
  zh: {
    navHome: "首页", navMovies: "电影", navShowtimes: "播放时间", navWatchlist: "我的收藏", navResale: "电影票转售", navAbout: "关于我们",
    navTrending: "热门", login: "登录", register: "注册", searchMovies: "搜索电影",
    featured: "本周推荐", featuredMovies: "精选电影", trendingMovies: "热门电影",
    popularMovies: "热门电影", topRated: "高分电影", upcoming: "即将上映", recommended: "推荐电影",
    today: "今日上映", viewDetails: "查看详情", watchlist: "加入收藏", buyTickets: "购买影票",
    cinemas: "影院地点", releaseDate: "上映日期", cinemaLocation: "影院", viewShowtimes: "查看场次",
    noUpcomingShowtimes: "暂无即将开始的场次", noShowtimesForSelectedDate: "所选日期暂无场次。",
    invalidShowtimeData: "场次日期或时间无效。", pastShowtimeError: "该场次已经开始。",
    footerDescription: "用于电影发现和影票演示的学生项目。",
    footerDisclaimer: "Mythic Cinema 是学生演示项目。联系方式、分店信息和服务均为示例，不代表官方服务。",
    footerExplore: "探索", footerSupport: "客户支持", footerContact: "联系方式 — 示例", footerFollow: "关注我们",
    helpCenter: "帮助中心", contactUs: "联系我们", faqs: "常见问题", bookingGuide: "订票指南", ticketPolicies: "票务政策",
    placeholderLinks: "社交链接为占位示例。",
    discussionComments: "讨论 / 评论", movieConversation: "电影讨论", writeAComment: "写评论",
    shareThoughts: "分享你对这部电影的看法...", postComment: "发表评论", reply: "回复",
    viewReplies: "查看回复", hideReplies: "收起回复", like: "赞", liked: "已赞", edit: "编辑",
    delete: "删除", save: "保存", cancel: "取消", newestFirst: "最新优先", mostLiked: "最多点赞",
    oldestFirst: "最早优先", spoiler: "剧透", showSpoiler: "显示剧透", hideSpoiler: "隐藏剧透",
    confirmDelete: "确定要删除此评论吗？其回复也会一并删除。",
    noCommentsYet: "还没有评论", beFirstToDiscuss: "来发表第一条讨论吧！",
    loadingComments: "正在加载评论", failedToLoadComments: "评论加载失败",
    commentPostedSuccessfully: "评论发表成功", commentUpdatedSuccessfully: "评论更新成功",
    commentDeletedSuccessfully: "评论删除成功", replyPostedSuccessfully: "回复发表成功",
    edited: "已编辑", writeReply: "写回复...", markSpoiler: "标记为剧透", sortBy: "排序方式",
    guest: "访客", signInToDiscuss: "登录后即可参与讨论。", discussionSignInRequired: "请登录后参与讨论。",
    justNow: "刚刚",
    viewPaymentScreenshot: "查看付款凭证",
    noScreenshotAvailable: "没有可用的付款凭证",
    paymentQrManagement: "影院收款二维码管理",
    uploadQrCode: "上传收款二维码",
    replaceQrCode: "更换收款二维码",
    removeQrCode: "移除收款二维码",
    previewQrCode: "预览收款二维码",
    saveQrCode: "保存收款二维码",
    scanToPay: "扫描此二维码完成付款。",
    uploadPaymentReceipt: "上传付款凭证",
    invalidImageFormat: "请选择不超过 5 MB 的 JPG、JPEG、PNG 或 WebP 图片。",
    uploadSuccessful: "上传成功",
    uploadFailed: "上传失败",
    loadingScreenshot: "正在加载付款凭证…",
    screenshotUnavailable: "此付款凭证暂时无法查看。",
    noQrConfigured: "尚未配置收款二维码。",
    confirmRemoveQr: "确定要移除当前影院收款二维码吗？",
    qrRemovedSuccessfully: "收款二维码已移除"
  }
};

function t(key) {
  return languageDictionary[state.language]?.[key] || languageDictionary.en[key] || key;
}

const resaleDictionary = {
  en: {
    localMode: "Demo Mode (Local)",
    localFallback: "Backend resale is unavailable. This page is using separate local demo data; backend listings have not been copied.",
    marketplace: "Ticket Resale",
    marketplaceSubtitle: "Browse unused tickets listed by other cinema-goers.",
    sellTicket: "Sell a ticket",
    sellerCenter: "Seller center",
    sellUnused: "Sell an unused ticket",
    eligibleSubtitle: "Only eligible, unused tickets in your account can be listed.",
    browseMarketplace: "Browse marketplace",
    createListing: "Create a listing",
    chooseTicket: "Choose an eligible ticket",
    payoutQrLabel: "Seller payout QR (required)",
    payoutQrHelp: "Upload the QR code the admin should use to pay you if your ticket sells. Only admins can view it.",
    resalePrice: "Resale price (USD)",
    pricePreview: "Price and payout preview",
    enterPrice: "Enter a valid resale price to see the 5% / 95% split.",
    publishListing: "Publish ticket listing",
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
    available: "Available",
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
    listingPublished: "Ticket listing published",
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
    marketplaceSubtitle: "រកមើលសំបុត្រដែលមិនទាន់ប្រើ និងដាក់លក់ដោយអ្នកមើលភាពយន្ត។",
    sellTicket: "លក់សំបុត្រ",
    sellerCenter: "មជ្ឈមណ្ឌលអ្នកលក់",
    sellUnused: "លក់សំបុត្រដែលមិនបានប្រើ",
    eligibleSubtitle: "អាចដាក់លក់តែសំបុត្រដែលមានសិទ្ធិ និងមិនទាន់ប្រើក្នុងគណនីរបស់អ្នកប៉ុណ្ណោះ។",
    browseMarketplace: "រកមើលទីផ្សារ",
    createListing: "បង្កើតការដាក់លក់",
    chooseTicket: "ជ្រើសសំបុត្រដែលមានសិទ្ធិ",
    payoutQrLabel: "QR ទទួលប្រាក់របស់អ្នកលក់ (ត្រូវការ)",
    payoutQrHelp: "បញ្ចូល QR ដែលអ្នកគ្រប់គ្រងត្រូវប្រើដើម្បីបង់ប្រាក់ឱ្យអ្នក ប្រសិនបើសំបុត្រលក់បាន។ មានតែអ្នកគ្រប់គ្រងប៉ុណ្ណោះអាចមើលឃើញ។",
    resalePrice: "តម្លៃលក់បន្ត (ដុល្លារ)",
    pricePreview: "ការបែងចែកតម្លៃ និងប្រាក់អ្នកលក់",
    enterPrice: "បញ្ចូលតម្លៃត្រឹមត្រូវ ដើម្បីមើលការបែងចែក ៥% / ៩៥%។",
    publishListing: "ដាក់សំបុត្រលក់",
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
    available: "មានលក់",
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
    listingPublished: "បានដាក់សំបុត្រលក់ដោយជោគជ័យ",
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
  zh: {
    localMode: "本地演示模式",
    localFallback: "转售后端不可用。此页面正在使用独立的本地演示数据；后端列表不会自动复制过来。",
    marketplace: "电影票转售",
    marketplaceSubtitle: "浏览其他观众发布的未使用影票。",
    sellTicket: "转售影票",
    sellerCenter: "卖家中心",
    sellUnused: "转售未使用的影票",
    eligibleSubtitle: "只能发布账户中符合条件且未使用的影票。",
    browseMarketplace: "浏览市场",
    createListing: "创建转售列表",
    chooseTicket: "选择符合条件的影票",
    payoutQrLabel: "卖家收款二维码（必填）",
    payoutQrHelp: "上传管理员在售出后用于向您付款的二维码。只有管理员可以查看。",
    resalePrice: "转售价（美元）",
    pricePreview: "价格与收入分配",
    enterPrice: "请输入有效价格以查看 5% / 95% 分配。",
    publishListing: "发布影票",
    schoolSimulation: "仅用于学校项目演示。管理员手动审核付款凭证并记录卖家付款；网站不会实际转账。",
    noEligibleTickets: "没有符合条件的影票",
    eligibleHelp: "未使用、已付款且场次在未来的影票会显示在这里。",
    viewMyTickets: "查看我的影票",
    yourListings: "我的转售列表",
    manageListings: "管理待售影票",
    noListings: "您尚未发布任何影票。",
    cancelListing: "取消转售",
    sellerHistory: "卖家记录",
    salesPayouts: "销售与卖家收入",
    noSales: "已完成的销售记录会显示在这里。",
    buyerHistory: "买家记录",
    purchaseHistory: "转售购买记录会显示在这里和您的个人资料中。",
    purchasedTickets: "已购影票",
    transparentSplit: "透明分配：",
    commissionPolicy: "影院佣金 5% · 卖家收入 95%。此演示仅记录人工付款，不会实际转账。",
    searchPlaceholder: "搜索电影或影院",
    allBranches: "所有分店",
    allMovies: "所有电影",
    minPrice: "最低价格",
    maxPrice: "最高价格",
    newest: "最新发布",
    lowestPrice: "价格最低",
    available: "可购买",
    sold: "已售出",
    pending: "待处理",
    pending_payment: "等待买家付款",
    pending_verification: "等待管理员审核凭证",
    pending_seller_payout: "等待管理员向卖家付款",
    payment_rejected: "付款被拒绝",
    completed: "已完成",
    cancelled: "已取消",
    noMatches: "没有符合筛选条件的影票",
    tryFilters: "请尝试其他电影、分店或价格范围。",
    loading: "正在加载可购买的影票…",
    originalPrice: "原票价",
    cinemaCommission: "影院佣金",
    sellerPayout: "卖家收入",
    seller: "卖家",
    cinema: "影院",
    showtime: "场次",
    seat: "座位",
    details: "查看详情",
    buyTicket: "申请购买",
    simulatedPayment: "扫描影院二维码并上传付款凭证。管理员审核后手动向卖家付款，再转移影票。",
    confirmPurchase: "开始购买申请",
    resalePriceCharged: "应付转售价",
    cancel: "取消",
    confirm: "确认申请",
    purchased: "付款申请已提交",
    purchasedHelp: "申请正在等待管理员审核。管理员核实付款并手动向卖家付款后，影票才会转移。",
    submitReceipt: "提交付款凭证",
    resumePaymentHelp: "如果提交前离开，请从买家记录中继续付款。",
    requestSubmitted: "凭证已提交",
    requestSubmittedHelp: "申请正在等待管理员审核。管理员核实付款并手动向卖家付款后，影票才会转移。",
    ownPurchase: "您不能购买自己发布的影票。",
    listingPublished: "影票已成功发布",
    listingCancelled: "已取消转售",
    confirmCancel: "确定取消此影票转售吗？影票仍归您所有。",
    errorSignIn: "请登录后使用影票转售。",
    errorPrice: "请输入大于零且最多包含两位小数的有效价格。",
    errorOwner: "您只能发布自己拥有的影票。",
    errorDuplicate: "此影票已有有效的转售列表。",
    errorOwnPurchase: "您不能购买自己发布的影票。",
    errorUnavailable: "此影票或转售列表已不可用。",
    errorTicketInfo: "此影票缺少转售所需的信息。",
    errorNotFound: "找不到请求的影票或转售列表。",
    marketUnavailable: "转售市场不可用",
    backMarketplace: "返回转售市场",
    originalPriceShort: "原价",
    errorPaymentFailed: "付款未获接受，影票未转移。"
  }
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
  const socialNames = { facebook: "Facebook", instagram: "Instagram", telegram: "Telegram", youtube: "YouTube" };
  document.getElementById("footerSocials").innerHTML = Object.entries(socialNames).map(([key, name]) =>
    `<a href="${escapeHtml(footer.social[key] || "#")}" aria-label="${name}" ${footer.social[key] ? 'target="_blank" rel="noopener noreferrer"' : ""}>${name.slice(0, 2).toLowerCase()}</a>`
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
    const settings = await api("/api/site-settings");
    state.siteSettings = window.CinemaSiteSettings.mergeSiteSettings(settings, state.movies);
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

async function api(path, options = {}) {
  if (!window.CinemaAPI.demoMode) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    if (state.token) headers["Authorization"] = `Bearer ${state.token}`;
    let response;
    try {
      response = await fetch(`${window.CinemaAPI.baseUrl}${path}`, { ...options, headers });
    } catch (error) {
      if (window.CinemaAPI.liveServerBackend) {
        throw new Error("Cannot connect to the Express backend. Run `npm.cmd start` in the project folder, then refresh Live Server.");
      }
      throw error;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong");
    return data;
  }

  const method = (options.method || "GET").toUpperCase();
  const body = options.body instanceof FormData ? {} : options.body ? JSON.parse(options.body) : {};

  if (path.startsWith("/api/admin") && state.user?.role !== "admin") {
    throw new Error("Administrator access required");
  }
  if (
    path.startsWith("/api/bookings") ||
    path.startsWith("/api/admin/bookings") ||
    path.startsWith("/api/admin/payments") ||
    path.startsWith("/api/admin/tickets") ||
    path.startsWith("/api/resale") ||
    path.startsWith("/api/admin/resale") ||
    path === "/api/admin/summary"
  ) {
    refreshDemoBookings();
  }

  if (path === "/api/site-settings" && method === "GET") return state.siteSettings;
  if (path === "/api/movies") return state.movies;
  if (/^\/api\/movies\/\d+$/.test(path)) {
    const id = Number(path.split("/").pop());
    const movie = state.movies.find(item => item.id === id);
    if (!movie) throw new Error("Movie not found");
    return {
      ...movie,
      cinemas: state.siteSettings.branches.map(cinema => ({
        ...cinema,
        showtimes: state.adminShowtimes.filter(show => show.movieId === id && show.cinemaId === cinema.id)
      }))
    };
  }
  if (path === "/api/cinemas") return state.siteSettings.branches;
  if (path === "/api/showtimes") {
    return state.adminShowtimes.map(show => ({
      ...show,
      movie: state.movies.find(movie => movie.id === show.movieId),
      cinema: state.siteSettings.branches.find(cinema => cinema.id === show.cinemaId)
    }));
  }

  if (path === "/api/auth/register" && method === "POST") {
    if (!body.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email || "") || (body.password || "").length < 6) {
      throw new Error("Enter your name, a valid email, and a password with at least 6 characters.");
    }
    const email = body.email.trim().toLowerCase();
    if (state.adminUsers.some(item => item.email.toLowerCase() === email)) throw new Error("An account with this email already exists. Please log in.");
    const user = { id: Date.now(), name: body.name.trim(), email, role: "user" };
    localStorage.setItem("cw_user", JSON.stringify(user));
    localStorage.setItem("cw_token", "demo-token");
    if (!state.adminUsers.some(item => item.email === user.email)) {
      state.adminUsers.push({ ...user, blocked: false, createdAt: new Date().toISOString() });
      localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    }
    return { token: "demo-token", user };
  }
  if (path === "/api/auth/login" && method === "POST") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email || "") || !body.password) throw new Error("Enter a valid email and password.");
    const email = body.email.trim().toLowerCase();
    if (email === "admin@mythiccinema.com") {
      if (String(body.password).trim() !== "admin123") {
        throw new Error("For Live Server, use the sample admin password shown above: admin123.");
      }
      const user = { id: "admin", name: "Mythic Cinema Admin", email, role: "admin" };
      state.user = user;
      localStorage.setItem("cw_user", JSON.stringify(user));
      localStorage.setItem("cw_token", "demo-admin-token");
      return { token: "demo-admin-token", user };
    }
    if ((body.password || "").length < 6) throw new Error("Password must be at least 6 characters.");
    const account = state.adminUsers.find(item => item.email.toLowerCase() === email);
    if (account?.blocked) throw new Error("This account is blocked.");
    const user = state.user?.email === email
      ? state.user
      : account
        ? { id: account.id, name: account.name, email, role: account.role || "user" }
        : { id: Date.now(), name: body.email.split("@")[0], email, role: "user" };
    localStorage.setItem("cw_user", JSON.stringify(user));
    localStorage.setItem("cw_token", "demo-token");
    if (!state.adminUsers.some(item => item.email === user.email)) {
      state.adminUsers.push({ ...user, blocked: false, createdAt: new Date().toISOString() });
      localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    }
    return { token: "demo-token", user };
  }

  if (path === "/api/watchlist" && method === "GET") return state.watchlist;
  if (path === "/api/watchlist" && method === "POST") {
    const movieId = Number(body.movieId);
    const existing = state.watchlist.find(item => item.movieId === movieId);
    if (existing) {
      existing.category = body.category || existing.category;
    } else {
      state.watchlist.push({ id: `${state.user?.id || "demo"}-${movieId}`, userId: state.user?.id || "demo", movieId, category: body.category || "want", rating: 0 });
    }
    saveDemoWatchlist();
    return state.watchlist;
  }
  if (/^\/api\/watchlist\/\d+$/.test(path) && method === "DELETE") {
    const movieId = Number(path.split("/").pop());
    state.watchlist = state.watchlist.filter(item => item.movieId !== movieId);
    saveDemoWatchlist();
    return state.watchlist;
  }
  if (/^\/api\/watchlist\/\d+\/rating$/.test(path) && method === "PUT") {
    const movieId = Number(path.split("/")[3]);
    const item = state.watchlist.find(entry => entry.movieId === movieId);
    if (!item) throw new Error("Movie is not in your watchlist");
    item.rating = Math.max(1, Math.min(5, Number(body.rating)));
    item.category = "watched";
    saveDemoWatchlist();
    return item;
  }

  if (path === "/api/bookings" && method === "POST") {
    if (!state.siteSettings.bookingEnabled) throw new Error("Online bookings are temporarily unavailable.");
    if (!body.customerName || String(body.customerName).trim().length < 2 || !body.phone || String(body.phone).trim().length < 6 || !Array.isArray(body.seats) || !body.seats.length) throw new Error("Enter your name, a valid phone number, and select at least one seat.");
    const show = state.adminShowtimes.find(item => item.id === Number(body.showtimeId));
    if (!show) throw new Error("Showtime not found");
    if (!ShowtimeDateTime.isValidShowtime(show.date, show.time)) throw new Error(t("invalidShowtimeData"));
    if (!ShowtimeDateTime.isUpcomingShowtime(show.date, show.time)) throw new Error(t("pastShowtimeError"));
    const seats = [...new Set(body.seats.map(seat => String(seat).trim().toUpperCase()))];
    if (seats.some(seat => !/^[A-J](?:10|[1-9])$/.test(seat))) throw new Error("One or more seats are invalid.");
    const duplicate = state.bookings.some(booking => booking.showtimeId === show.id && !["Payment Rejected", "Booking Expired", "cancelled"].includes(booking.status) && booking.seats.some(seat => seats.includes(seat)));
    if (duplicate) throw new Error("One or more selected seats are already booked.");
    const priceBreakdown = window.CinemaSiteSettings.calculateTicketPrice(seats, show, state.siteSettings);
    const booking = { id: `BK-${Date.now()}`, code: `CW-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, userId: state.user?.id, showtimeId: show.id, movieId: show.movieId, cinemaId: show.cinemaId, date: show.date, time: show.time, seats, priceBreakdown, total: priceBreakdown.total, customerName: String(body.customerName).trim(), phone: String(body.phone).trim(), status: "Pending Payment", createdAt: new Date().toISOString() };
    state.bookings.push(booking);
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return booking;
  }

  if (path === "/api/bookings" && method === "GET") return state.bookings;
  const customerBookingMatch = /^\/api\/bookings\/([^/]+)$/.exec(path);
  if (customerBookingMatch && ["PATCH", "DELETE"].includes(method)) {
    const code = decodeURIComponent(customerBookingMatch[1]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Booking not found");
    if (String(booking.userId) !== String(state.user?.id)) throw new Error("You cannot update another customer's booking.");
    if (booking.status !== "Pending Payment" || booking.screenshot) {
      throw new Error("Only bookings awaiting payment can be changed or cancelled.");
    }
    if (method === "DELETE") {
      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
      return { message: "Booking cancelled. Its seats are now available.", booking };
    }
    const customerName = String(body.customerName || "").trim();
    const phone = String(body.phone || "").trim();
    if (customerName.length < 2 || phone.length < 6) {
      throw new Error("Enter a name with at least 2 characters and a phone number with at least 6 characters.");
    }
    booking.customerName = customerName;
    booking.phone = phone;
    booking.updatedAt = new Date().toISOString();
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return booking;
  }
  if (/^\/api\/bookings\/availability\/\d+$/.test(path) && method === "GET") {
    const showtimeId = Number(path.split("/").pop());
    const booked = new Set(["A3","A4","B7","C2","C3","D9","E5","F8","G1","G2","H6","I4","J10"]);
    state.bookings.forEach(booking => {
      if (booking.showtimeId === showtimeId && !["Payment Rejected", "Booking Expired", "cancelled"].includes(booking.status)) {
        booking.seats.forEach(seat => booked.add(seat));
      }
    });
    return { booked: [...booked], reserved: [] };
  }
  if (path === "/api/payment-config" || /^\/api\/payment-config\/\d+$/.test(path)) {
    const movieId = Number(path.split("/").pop());
    const movie = movieId ? state.adminMovies.find(item => Number(item.id) === movieId) : null;
    const movieQrImage = movie?.hasQr ? await demoMovieQrUrl(movie.id) : "";
    return {
      qrImage: movieQrImage || await demoPaymentQrUrl(),
      instructions: "Scan the cinema QR code, then upload a clear payment receipt."
    };
  }
  if (/^\/api\/bookings\/[^/]+\/payment-screenshot$/.test(path) && method === "POST") {
    const code = decodeURIComponent(path.split("/")[3]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Booking not found");
    if (String(booking.userId) !== String(state.user?.id)) throw new Error("You cannot update another customer's booking.");
    if (booking.status !== "Pending Payment") throw new Error("This booking is not awaiting payment.");
    if (!(options.body instanceof FormData) || !options.body.get("screenshot")) throw new Error("A payment screenshot is required.");
    const screenshot = options.body.get("screenshot");
    await saveDemoImage(`payment-screenshot:${booking.code}`, screenshot);
    booking.screenshot = {
      storageKey: `payment-screenshot:${booking.code}`,
      fileName: screenshot.name,
      mimeType: screenshot.type,
      size: screenshot.size,
      uploadedAt: new Date().toISOString()
    };
    booking.status = "Pending Verification";
    booking.paymentSubmittedAt = new Date().toISOString();
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return { message: "Your payment receipt was submitted and is waiting for administrator verification.", booking };
  }

  if (/^\/api\/movies\/\d+\/discussions(?:\/[^/]+(?:\/(?:replies|like))?)?$/.test(path)) {
    const parts = path.split("/");
    const movieId = Number(parts[3]);
    const movie = state.movies.find(item => Number(item.id) === movieId);
    if (!movie) throw new Error("Movie not found");
    let discussions;
    try {
      const saved = JSON.parse(localStorage.getItem("mythicCinema_discussions") || "{}");
      discussions = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
      discussions = {};
    }
    if (!Object.prototype.hasOwnProperty.call(discussions, String(movieId))) {
      discussions[movieId] = window.CinemaDiscussionSeeds.forMovie(movie);
      localStorage.setItem("mythicCinema_discussions", JSON.stringify(discussions));
    }
    if (!Array.isArray(discussions[movieId])) {
      discussions[movieId] = [];
      localStorage.setItem("mythicCinema_discussions", JSON.stringify(discussions));
    }
    const thread = discussions[movieId];
    const persistDiscussions = () => localStorage.setItem("mythicCinema_discussions", JSON.stringify(discussions));
    const requireDiscussionUser = () => {
      if (!state.user) throw new Error(t("discussionSignInRequired"));
    };
    const validateDiscussionText = () => {
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!text || text.length > 2000) throw new Error("Comments must be between 1 and 2000 characters.");
      return text;
    };
    const createDiscussionItem = () => ({
      id: `discussion-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      movieId,
      userId: state.user.id,
      userName: state.user.name,
      userAvatar: state.user.avatar || null,
      text: validateDiscussionText(),
      isSpoiler: Boolean(body.isSpoiler),
      createdAt: new Date().toISOString(),
      updatedAt: null,
      likes: [],
      replies: []
    });

    if (parts.length === 5 && method === "GET") return thread;
    if (parts.length === 5 && method === "POST") {
      requireDiscussionUser();
      const created = createDiscussionItem();
      thread.unshift(created);
      persistDiscussions();
      return created;
    }
    const targetId = decodeURIComponent(parts[5] || "");
    const parent = thread.find(item => item.id === targetId);
    if (!parent) {
      const owner = thread.find(item => item.replies.some(reply => reply.id === targetId));
      if (!owner) throw new Error("Comment not found");
      const reply = owner.replies.find(item => item.id === targetId);
      if (parts[6] === "like" && method === "POST") {
        requireDiscussionUser();
        const liked = reply.likes.some(id => String(id) === String(state.user.id));
        reply.likes = liked ? reply.likes.filter(id => String(id) !== String(state.user.id)) : [...reply.likes, state.user.id];
        persistDiscussions();
        return reply;
      }
      if (method === "PUT") {
        requireDiscussionUser();
        if (String(reply.userId) !== String(state.user.id)) throw new Error("You can only edit your own comments.");
        reply.text = validateDiscussionText();
        reply.isSpoiler = Boolean(body.isSpoiler);
        reply.updatedAt = new Date().toISOString();
        persistDiscussions();
        return reply;
      }
      if (method === "DELETE") {
        requireDiscussionUser();
        if (String(reply.userId) !== String(state.user.id) && state.user.role !== "admin") throw new Error("You can only delete your own comments.");
        owner.replies = owner.replies.filter(item => item.id !== targetId);
        persistDiscussions();
        return { message: "Comment deleted" };
      }
      throw new Error("Comment not found");
    }
    if (parts[6] === "replies" && method === "POST") {
      requireDiscussionUser();
      const created = createDiscussionItem();
      delete created.movieId;
      delete created.replies;
      parent.replies.push(created);
      persistDiscussions();
      return created;
    }
    if (parts[6] === "like" && method === "POST") {
      requireDiscussionUser();
      const liked = parent.likes.some(id => String(id) === String(state.user.id));
      parent.likes = liked ? parent.likes.filter(id => String(id) !== String(state.user.id)) : [...parent.likes, state.user.id];
      persistDiscussions();
      return parent;
    }
    if (method === "PUT") {
      requireDiscussionUser();
      if (String(parent.userId) !== String(state.user.id)) throw new Error("You can only edit your own comments.");
      parent.text = validateDiscussionText();
      parent.isSpoiler = Boolean(body.isSpoiler);
      parent.updatedAt = new Date().toISOString();
      persistDiscussions();
      return parent;
    }
    if (method === "DELETE") {
      requireDiscussionUser();
      if (String(parent.userId) !== String(state.user.id) && state.user.role !== "admin") throw new Error("You can only delete your own comments.");
      discussions[movieId] = thread.filter(item => item.id !== targetId);
      persistDiscussions();
      return { message: "Comment deleted" };
    }
  }

  if (/^\/api\/reviews\/\d+$/.test(path) && method === "GET") {
    const movieId = Number(path.split("/").pop());
    return state.reviews[movieId] || [];
  }
  if (path === "/api/reviews" && method === "POST") {
    if (!body.comment || !Number(body.rating)) throw new Error("Add a rating and comment.");
    const review = { id: `RV-${Date.now()}`, movieId: Number(body.movieId), userName: state.user?.name || "Guest", rating: Math.min(5, Math.max(1, Number(body.rating))), comment: body.comment.trim(), createdAt: new Date().toISOString() };
    state.reviews[review.movieId] = [...(state.reviews[review.movieId] || []), review];
    localStorage.setItem("cw_reviews", JSON.stringify(state.reviews));
    return review;
  }
  if (path === "/api/feedback" && method === "POST") {
    if (!body.message) throw new Error("Message is required");
    state.feedback.push({ id: `FB-${Date.now()}`, ...body, createdAt: new Date().toISOString() });
    localStorage.setItem("cw_feedback", JSON.stringify(state.feedback));
    return { message: "Thank you for your feedback!" };
  }

  function saveAdminActivity(action, details) {
    state.adminActivity.unshift({ id: `LOG-${Date.now()}`, action, details, createdAt: new Date().toISOString() });
    state.adminActivity = state.adminActivity.slice(0, 100);
    localStorage.setItem("mc_admin_activity", JSON.stringify(state.adminActivity));
  }

  if (path === "/api/admin/summary" && method === "GET") {
    const reviews = Object.entries(state.reviews)
      .flatMap(([movieId, items]) => items.map(review => ({ ...review, movieId: Number(movieId) })));
    const analytics = window.CinemaAnalytics.summarize({
      bookings: state.bookings,
      reviews
    }, state.adminMovies, state.siteSettings.branches);
    return {
      ...analytics,
      totalMovies: state.adminMovies.length,
      totalUsers: state.adminUsers.filter(user => user.role !== "admin").length,
      recentActivities: state.adminActivity.slice(0, 8),
    };
  }
  if (path === "/api/admin/movies" && method === "GET") return state.adminMovies;
  if (path === "/api/admin/movies" && method === "POST") {
    const movie = {
      id: Math.max(0, ...state.adminMovies.map(item => Number(item.id) || 0)) + 1,
      title: String(body.title || "").trim(),
      genre: Array.isArray(body.genre) ? body.genre : String(body.genre || "").split(",").map(item => item.trim()).filter(Boolean),
      duration: Number(body.duration),
      releaseDate: body.releaseDate,
      rating: Number(body.rating) || 0,
      status: ["Now Showing", "Coming Soon", "Ended"].includes(body.status) ? body.status : "Now Showing",
      description: String(body.description || "").trim(),
      director: String(body.director || ""),
      cast: Array.isArray(body.cast) ? body.cast : String(body.cast || "").split(",").map(item => item.trim()).filter(Boolean),
      language: "English",
      ratingSource: "Admin",
      poster: body.poster || "assets/images/movies/movie-placeholder.svg",
      backdrop: body.backdrop || body.poster || "assets/images/movies/movie-placeholder.svg"
    };
    if (!movie.title || !movie.description || !movie.duration || !movie.releaseDate) throw new Error("Title, description, duration, and release date are required");
    state.adminMovies.push(movie);
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    state.movies = state.adminMovies;
    state.movies = state.adminMovies;
    state.movies = state.adminMovies;
    saveAdminActivity("Added movie", movie.title);
    return movie;
  }
  if (/^\/api\/admin\/movies\/\d+\/qr$/.test(path) && method === "POST") {
    const movieId = Number(path.split("/")[4]);
    const movie = state.adminMovies.find(item => Number(item.id) === movieId);
    if (!movie) throw new Error("Movie not found");
    const image = options.body instanceof FormData ? options.body.get("qr") : null;
    if (!image || !["image/png", "image/jpeg", "image/webp"].includes(image.type) || image.size > 5 * 1024 * 1024) {
      throw new Error(t("invalidImageFormat"));
    }
    await saveDemoImage(`movie-payment-qr:${movieId}`, image);
    revokeDemoMovieQrUrl(movieId);
    movie.hasQr = true;
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    saveAdminActivity("Updated movie payment QR", movie.title);
    return { qrImage: await demoMovieQrUrl(movieId) };
  }
  if (/^\/api\/admin\/movies\/\d+$/.test(path) && method === "PUT") {
    const id = Number(path.split("/").pop());
    const index = state.adminMovies.findIndex(movie => movie.id === id);
    if (index === -1) throw new Error("Movie not found");
    state.adminMovies[index] = {
      ...state.adminMovies[index],
      ...body,
      genre: Array.isArray(body.genre) ? body.genre : String(body.genre || state.adminMovies[index].genre.join(",")).split(",").map(item => item.trim()).filter(Boolean),
      cast: Array.isArray(body.cast) ? body.cast : String(body.cast || state.adminMovies[index].cast?.join(",") || "").split(",").map(item => item.trim()).filter(Boolean),
      duration: Number(body.duration || state.adminMovies[index].duration),
      rating: Number(body.rating ?? state.adminMovies[index].rating)
    };
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    saveAdminActivity("Updated movie", state.adminMovies[index].title);
    return state.adminMovies[index];
  }
  if (/^\/api\/admin\/movies\/\d+$/.test(path) && method === "DELETE") {
    const id = Number(path.split("/").pop());
    const index = state.adminMovies.findIndex(movie => movie.id === id);
    if (index === -1) throw new Error("Movie not found");
    const removed = state.adminMovies.splice(index, 1)[0];
    if (removed.hasQr) {
      await deleteDemoImage(`movie-payment-qr:${id}`);
      revokeDemoMovieQrUrl(id);
    }
    localStorage.setItem("mc_admin_movies", JSON.stringify(state.adminMovies));
    saveAdminActivity("Deleted movie", removed.title);
    return { message: "Movie deleted", movie: removed };
  }
  if (path === "/api/admin/showtimes" && method === "GET") return state.adminShowtimes;
  if (path === "/api/admin/showtimes" && method === "POST") {
    if (!body.movieId || !body.cinemaId || !body.date || !body.time || !Number(body.price)) throw new Error("Movie, branch, date, time, and price are required");
    if (!ShowtimeDateTime.isValidShowtime(body.date, body.time)) throw new Error(t("invalidShowtimeData"));
    if (state.adminShowtimes.some(show => show.movieId === Number(body.movieId) && show.cinemaId === body.cinemaId && show.date === body.date && show.time === body.time)) throw new Error("Duplicate showtime");
    const show = { id: Math.max(100, ...state.adminShowtimes.map(item => Number(item.id) || 0)) + 1, movieId: Number(body.movieId), cinemaId: body.cinemaId, date: body.date, time: body.time, format: body.format || "Standard", price: Number(body.price) };
    state.adminShowtimes.push(show);
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Created showtime", `${body.date} ${body.time}`);
    return show;
  }
  if (/^\/api\/admin\/showtimes\/\d+$/.test(path) && method === "PUT") {
    const id = Number(path.split("/").pop());
    const index = state.adminShowtimes.findIndex(show => show.id === id);
    if (index === -1) throw new Error("Showtime not found");
    const updatedDate = body.date ?? state.adminShowtimes[index].date;
    const updatedTime = body.time ?? state.adminShowtimes[index].time;
    if (!ShowtimeDateTime.isValidShowtime(updatedDate, updatedTime)) throw new Error(t("invalidShowtimeData"));
    const duplicate = state.adminShowtimes.some((show, showIndex) => showIndex !== index && show.movieId === Number(body.movieId ?? show.movieId) && show.cinemaId === (body.cinemaId ?? show.cinemaId) && show.date === (body.date ?? show.date) && show.time === (body.time ?? show.time));
    if (duplicate) throw new Error("Duplicate showtime");
    state.adminShowtimes[index] = { ...state.adminShowtimes[index], ...body, movieId: Number(body.movieId ?? state.adminShowtimes[index].movieId), price: Number(body.price ?? state.adminShowtimes[index].price) };
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Updated showtime", String(id));
    return state.adminShowtimes[index];
  }
  if (/^\/api\/admin\/showtimes\/\d+$/.test(path) && method === "DELETE") {
    const id = Number(path.split("/").pop());
    const index = state.adminShowtimes.findIndex(show => show.id === id);
    if (index === -1) throw new Error("Showtime not found");
    state.adminShowtimes.splice(index, 1);
    localStorage.setItem("mc_admin_showtimes", JSON.stringify(state.adminShowtimes));
    saveAdminActivity("Deleted showtime", String(id));
    return { message: "Showtime deleted" };
  }
  if (path === "/api/admin/users" && method === "GET") return state.adminUsers;
  if (/^\/api\/admin\/users\/[^/]+$/.test(path) && method === "PATCH") {
    const id = decodeURIComponent(path.split("/").pop());
    const user = state.adminUsers.find(item => String(item.id) === id);
    if (!user) throw new Error("User not found");
    if (body.role && !["user", "admin"].includes(body.role)) throw new Error("Invalid role");
    if (user.role === "admin" && body.role === "user") {
      const admins = state.adminUsers.filter(item => item.role === "admin" && !item.blocked);
      if (admins.length <= 1) throw new Error("Cannot remove the last active administrator");
    }
    if (body.role) user.role = body.role;
    if (typeof body.blocked === "boolean") user.blocked = body.blocked;
    localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    saveAdminActivity("Updated user", user.email);
    return user;
  }
  if (/^\/api\/admin\/users\/[^/]+$/.test(path) && method === "DELETE") {
    const id = decodeURIComponent(path.split("/").pop());
    const user = state.adminUsers.find(item => String(item.id) === id);
    if (!user) throw new Error("User not found");
    if (user.role === "admin") {
      const admins = state.adminUsers.filter(item => item.role === "admin" && !item.blocked);
      if (admins.length <= 1) throw new Error("Cannot delete the last active administrator");
    }
    state.adminUsers = state.adminUsers.filter(item => String(item.id) !== id);
    localStorage.setItem("mc_admin_users", JSON.stringify(state.adminUsers));
    saveAdminActivity("Deleted user", user.email);
    return { message: "User deleted" };
  }
  if (path === "/api/admin/bookings" && method === "GET") return state.bookings;
  if (/^\/api\/admin\/bookings\/.+$/.test(path) && method === "PATCH") {
    const code = decodeURIComponent(path.split("/").pop());
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Booking not found");
    booking.status = ["confirmed", "cancelled", "completed"].includes(body.status) ? body.status : booking.status;
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    saveAdminActivity("Updated booking", booking.code);
    return booking;
  }
  if (path === "/api/admin/payments" && method === "GET") {
    return state.bookings.map(booking => {
      const movie = state.adminMovies.find(item => Number(item.id) === Number(booking.movieId));
      const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
      const customer = state.adminUsers.find(item => String(item.id) === String(booking.userId));
      return {
        code: booking.code,
        customerName: booking.customerName || "Customer",
        customerEmail: booking.customerEmail || customer?.email || "",
        movieTitle: movie?.title || "Unknown movie",
        cinemaName: cinema?.name || booking.cinemaId || "Unknown branch",
        showDate: booking.date,
        showtime: booking.time,
        seats: Array.isArray(booking.seats) ? booking.seats : [],
        amount: Number(booking.total) || 0,
        status: booking.status,
        screenshotUrl: booking.screenshot ? `/api/admin/payments/${encodeURIComponent(booking.code)}/screenshot` : null
      };
    });
  }
  const paymentActionMatch = /^\/api\/admin\/payments\/([^/]+)\/(confirm|reject)$/.exec(path);
  if (paymentActionMatch && method === "POST") {
    const code = decodeURIComponent(paymentActionMatch[1]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Payment not found");
    if (!booking.screenshot) throw new Error("No payment receipt was uploaded for this booking");
    if (booking.status !== "Pending Verification") throw new Error("This payment is not awaiting verification");
    if (paymentActionMatch[2] === "confirm") {
      booking.status = "Ticket Issued";
      booking.paymentConfirmedAt = new Date().toISOString();
      booking.ticketIssuedAt = booking.paymentConfirmedAt;
      saveAdminActivity("Confirmed payment", booking.code);
    } else {
      const reason = String(body.reason || "").trim();
      if (!reason) throw new Error("Enter a reason for rejecting this payment");
      booking.status = "Payment Rejected";
      booking.rejectionReason = reason;
      booking.paymentRejectedAt = new Date().toISOString();
      saveAdminActivity("Rejected payment", `${booking.code}: ${reason}`);
    }
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    return booking;
  }
  const ticketUseMatch = /^\/api\/admin\/tickets\/([^/]+)\/use$/.exec(path);
  if (ticketUseMatch && method === "POST") {
    const code = decodeURIComponent(ticketUseMatch[1]);
    const booking = state.bookings.find(item => item.code === code);
    if (!booking) throw new Error("Ticket not found");
    if (booking.status !== "Ticket Issued") {
      throw new Error(booking.status === "Ticket Used" ? "This ticket has already been used" : "This ticket is not valid for entry");
    }
    if (!ShowtimeDateTime.isValidShowtime(booking.date, booking.time)) {
      throw new Error("This ticket has invalid showtime information");
    }
    if (!ShowtimeDateTime.isUpcomingShowtime(booking.date, booking.time)) {
      throw new Error("This ticket has expired");
    }
    booking.status = "Ticket Used";
    booking.usedAt = new Date().toISOString();
    localStorage.setItem("cw_bookings", JSON.stringify(state.bookings));
    saveAdminActivity("Used ticket", booking.code);
    return { message: "Ticket validated and marked as used", ticket: booking };
  }
  const ticketLookupMatch = /^\/api\/admin\/tickets\/([^/]+)$/.exec(path);
  if (ticketLookupMatch && method === "GET") {
    const code = decodeURIComponent(ticketLookupMatch[1]);
    const booking = state.bookings.find(item => item.code.toLowerCase() === code.toLowerCase());
    if (!booking) throw new Error("No ticket was found with that code");
    const movie = state.adminMovies.find(item => Number(item.id) === Number(booking.movieId));
    const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
    return {
      code: booking.code,
      movieTitle: movie?.title || "Unknown movie",
      cinemaName: cinema?.name || booking.cinemaId || "Unknown branch",
      showDate: booking.date,
      showtime: booking.time,
      seats: Array.isArray(booking.seats) ? booking.seats : [],
      amount: Number(booking.total) || 0,
      status: booking.status,
      usedAt: booking.usedAt || null
    };
  }
  if ((path === "/api/admin/resale" || path.startsWith("/api/admin/resale?")) && method === "GET") {
    const params = new URLSearchParams(path.split("?")[1] || "");
    const context = getDemoResaleContext();
    return {
      ...window.ResaleDemoService.getAdminOverview(context),
      listings: window.ResaleDemoService.getAdminListings({
        status: params.get("status") || "all",
        search: params.get("search") || ""
      }, context)
    };
  }
  if ((path === "/api/admin/resale/transactions" || path.startsWith("/api/admin/resale/transactions?")) && method === "GET") {
    const params = new URLSearchParams(path.split("?")[1] || "");
    return window.ResaleDemoService.getAdminTransactions({
      search: params.get("search") || "",
      cinemaId: params.get("cinemaId") || ""
    }, getDemoResaleContext());
  }
  const adminResaleActionMatch = /^\/api\/admin\/resale\/transactions\/([^/]+)\/(confirm-payment|reject-payment|confirm-payout)$/.exec(path);
  if (adminResaleActionMatch && method === "POST") {
    const transactionId = decodeURIComponent(adminResaleActionMatch[1]);
    const context = getDemoResaleContext();
    const transaction = window.ResaleDemoService.getAdminTransactions({}, context)
      .find(item => item.id === transactionId);
    if (!transaction) throw new Error("Resale payment request not found.");
    let result;
    if (adminResaleActionMatch[2] === "confirm-payment") {
      if (!transaction.paymentReceiptKey || !await readDemoImage(transaction.paymentReceiptKey)) {
        throw new Error("The buyer's payment receipt is unavailable.");
      }
      result = window.ResaleDemoService.confirmBuyerPayment(transactionId, context);
      saveAdminActivity("Verified resale buyer payment", transactionId);
    } else if (adminResaleActionMatch[2] === "reject-payment") {
      result = window.ResaleDemoService.rejectBuyerPayment(transactionId, body.reason, context);
      saveAdminActivity("Rejected resale buyer payment", transactionId);
    } else {
      if (!transaction.payoutQrKey || !await readDemoImage(transaction.payoutQrKey)) {
        throw new Error("The seller's payout QR is unavailable.");
      }
      result = window.ResaleDemoService.completeSellerPayout(transactionId, context);
      saveAdminActivity("Paid resale seller and transferred ticket", transactionId);
    }
    return result;
  }
  const adminResaleCancelMatch = /^\/api\/admin\/resale\/listings\/([^/]+)\/cancel$/.exec(path);
  if (adminResaleCancelMatch && method === "POST") {
    const listing = window.ResaleDemoService.adminCancelListing(
      decodeURIComponent(adminResaleCancelMatch[1]),
      getDemoResaleContext()
    );
    saveAdminActivity("Cancelled resale listing", listing.id);
    return listing;
  }
  if (path === "/api/admin/reviews" && method === "GET") {
    return Object.entries(state.reviews).flatMap(([movieId, reviews]) => reviews.map(review => ({ ...review, movieId: Number(movieId) })));
  }
  if (/^\/api\/admin\/reviews\/[^/]+$/.test(path) && method === "DELETE") {
    const id = decodeURIComponent(path.split("/").pop());
    let removed = null;
    Object.keys(state.reviews).forEach(movieId => {
      const index = state.reviews[movieId].findIndex(review => String(review.id) === id);
      if (index !== -1) removed = state.reviews[movieId].splice(index, 1)[0];
    });
    if (!removed) throw new Error("Review not found");
    localStorage.setItem("cw_reviews", JSON.stringify(state.reviews));
    saveAdminActivity("Deleted review", removed.id);
    return { message: "Review deleted" };
  }
  if (path === "/api/admin/feedback" && method === "GET") return state.feedback;
  if (path === "/api/admin/logs" && method === "GET") return state.adminActivity;
  if (path === "/api/admin/settings" && method === "GET") {
    return { ...state.siteSettings, paymentQrImage: await demoPaymentQrUrl() };
  }
  if (path === "/api/admin/settings" && method === "PUT") {
    state.siteSettings = window.CinemaSiteSettings.mergeSiteSettings(body, state.movies);
    localStorage.setItem("mc_admin_settings", JSON.stringify(state.siteSettings));
    applySiteSettings();
    saveAdminActivity("Updated website settings", "Website settings");
    return state.siteSettings;
  }
  if (path === "/api/admin/payment-qr" && method === "POST") {
    const image = options.body instanceof FormData ? options.body.get("qr") : null;
    if (!image || !["image/png", "image/jpeg", "image/webp"].includes(image.type) || image.size > 5 * 1024 * 1024) {
      throw new Error(t("invalidImageFormat"));
    }
    await saveDemoImage("cinema-payment-qr", image);
    revokeDemoPaymentQrUrl();
    localStorage.removeItem("mc_demo_payment_qr_removed");
    saveAdminActivity("Updated payment QR", image.name);
    return { qrImage: await demoPaymentQrUrl() };
  }
  if (path === "/api/admin/payment-qr" && method === "DELETE") {
    await deleteDemoImage("cinema-payment-qr");
    revokeDemoPaymentQrUrl();
    localStorage.setItem("mc_demo_payment_qr_removed", "true");
    saveAdminActivity("Removed payment QR", "Cinema payment QR");
    return { qrImage: "" };
  }
  throw new Error("This preview action is not available");
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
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

  container.innerHTML = `<div class="toolbar"><select class="filter-select" aria-label="Showtime date">${dates.map(date => {
    const label = new Date(`${date}T00:00:00`).toLocaleDateString(state.language, { weekday: "short", month: "short", day: "numeric" });
    return `<option value="${escapeHtml(date)}" ${date === selectedDate ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }).join("")}</select></div>`;
  container.querySelector("select").addEventListener("change", event => onChange(event.target.value));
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
  modalContent.innerHTML = html;
  modalBackdrop.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeModal() {
  if (modalImageObjectUrl) URL.revokeObjectURL(modalImageObjectUrl);
  modalImageObjectUrl = "";
  modalBackdrop.classList.add("hidden");
  document.body.classList.remove("modal-open");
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
document.getElementById("menuToggle").addEventListener("click", () => document.getElementById("navLinks").classList.toggle("open"));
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

function openAuth(mode = "login") {
  const register = mode === "register";
  openModal(`
    <h2>${register ? "Create your account" : "Welcome back"}</h2>
    ${register ? `<div class="form-field"><label>Full name</label><input id="authName" autocomplete="name" placeholder="Your name"></div>` : ""}
    <div class="form-field"><label>Email address</label><input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com"></div>
    <div class="form-field"><label>Password</label><input id="authPassword" type="password" autocomplete="${register ? "new-password" : "current-password"}" placeholder="At least 6 characters"></div>
    <button class="button primary full" id="authSubmit">${register ? "Create account" : "Log in"}</button>
    <p style="text-align:center;color:var(--muted);font-size:13px">${register ? "Already have an account?" : "New to Mythic Cinema?"} <button class="link-button" style="color:var(--gold)" id="authSwitch">${register ? t("login") : t("register")}</button></p>
  `);
  document.getElementById("authSwitch").addEventListener("click", () => openAuth(register ? "login" : "register"));
  document.getElementById("authSubmit").addEventListener("click", async () => {
    try {
      const body = { email: document.getElementById("authEmail").value.trim(), password: document.getElementById("authPassword").value };
      if (register) body.name = document.getElementById("authName").value.trim();
      const result = await api(`/api/auth/${register ? "register" : "login"}`, { method: "POST", body: JSON.stringify(body) });
      state.token = result.token; state.user = result.user;
      localStorage.setItem("cw_token", state.token); localStorage.setItem("cw_user", JSON.stringify(state.user));
      setUserUI(); closeModal(); toast(register ? "Account created successfully" : "Welcome back");
      await loadPersonalData();
      if (state.user.role === "admin") {
        if (location.hash.startsWith("#/ticket/")) route();
        else if (location.hash === "#/admin") route();
        else location.hash = "#/admin";
      } else {
        route();
      }
    } catch (error) { toast(error.message, "error"); }
  });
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
  const dateLocale = { en: "en-US", km: "km-KH", zh: "zh-CN" }[state.language] || "en-US";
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
        <div class="movie-grid">${state.movies.slice(0,6).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("trendingMovies")}</h2><a href="#/movies">Explore more →</a></div>
        <div class="movie-grid">${[...state.movies].sort((a,b) => b.rating-a.rating).slice(0,6).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("today")}</h2><a href="#/showtimes">View showtimes →</a></div>
        <div class="movie-grid">${[...new Map(window.CinemaDemoData.showtimes.filter(show => show.date === "2026-12-18").map(show => [show.movieId, state.movies.find(movie => movie.id === show.movieId)])).values()].filter(Boolean).slice(0,6).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("upcoming")}</h2><a href="#/movies">Explore catalog →</a></div>
        <div class="movie-grid">${[...state.movies].reverse().slice(0,6).map(movieCard).join("")}</div>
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
        <div class="movie-grid">${[...state.movies].sort((a,b) => b.rating-a.rating).slice(0,6).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("popularMovies")}</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.filter(movie => movie.category === "Popular").slice(0,6).map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>Recently Added</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.filter(movie => movie.category === "Recently Added").map(movieCard).join("")}</div>
      </section>
      <section class="section">
        <div class="section-heading"><h2>${t("recommended")}</h2><a href="#/movies">View all →</a></div>
        <div class="movie-grid">${state.movies.filter(movie => movie.category === "Recommended").slice(0,6).map(movieCard).join("")}</div>
      </section>
    </div>
  `;
  bindSaveButtons();
  setupHeroSlider(heroSlides);
}

async function trendingRoute() {
  if (!state.movies.length) state.movies = await api("/api/movies");
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">${t("navTrending")}</div><h2 style="font-size:32px;margin-top:8px">${t("trendingMovies")}</h2></div></div>
    <div class="movie-grid">${state.movies.filter(movie => movie.category === "Trending").map(movieCard).join("")}</div>
  </div>`;
  bindSaveButtons();
}

async function catalogRoute(type) {
  if (!state.movies.length) state.movies = await api("/api/movies");
  let title = "Movies";
  let eyebrow = "Mythic Cinema";
  let movies = state.movies;
  if (type === "new-releases") {
    title = "New Releases";
    eyebrow = "Recently Added";
    movies = [...state.movies]
      .filter(movie => movie.category === "Recently Added" || movie.status === "Now Showing")
      .sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));
  } else if (type === "popular") {
    title = "Popular Movies";
    eyebrow = "Most watched";
    movies = [...state.movies].sort((a, b) => b.rating - a.rating);
  }
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">${eyebrow}</div><h2 style="font-size:32px;margin-top:8px">${title}</h2></div></div>
    <div class="movie-grid">${movies.length ? movies.map(movieCard).join("") : `<div class="empty-state" style="grid-column:1/-1"><h3>No movies found</h3></div>`}</div>
  </div>`;
  bindSaveButtons();
}

async function genresRoute(query) {
  if (!state.movies.length) state.movies = await api("/api/movies");
  const genre = decodeURIComponent(String(query || "").replace(/^\?/, "").trim());
  const normalizedGenre = genre ? genre.charAt(0).toUpperCase() + genre.slice(1).toLowerCase() : "";
  const matches = normalizedGenre
    ? state.movies.filter(movie => movie.genre.some(item => item.toLowerCase() === normalizedGenre.toLowerCase()))
    : state.movies;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Browse by genre</div><h2 style="font-size:32px;margin-top:8px">${normalizedGenre || "All Genres"} Movies</h2></div></div>
    <div class="genre-pills">${["Action","Adventure","Comedy","Horror","Romance","Drama","Science Fiction"].map(item => `<a class="tab ${item.toLowerCase() === normalizedGenre.toLowerCase() ? "active" : ""}" href="#/genres?${encodeURIComponent(item)}">${item}</a>`).join("")}</div>
    <div class="movie-grid">${matches.length ? matches.map(movieCard).join("") : `<div class="empty-state" style="grid-column:1/-1"><h3>No movies found in this genre</h3></div>`}</div>
  </div>`;
  bindSaveButtons();
}

async function moviesRoute() {
  if (!state.movies.length) state.movies = await api("/api/movies");
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Discover</div><h2 style="font-size:32px;margin-top:8px">Movies</h2></div></div>
    <div class="toolbar">
      <div class="search-field"><span>⌕</span><input id="movieSearch" placeholder="${t("searchMovies")}" autocomplete="off"></div>
      <select class="filter-select" id="genreFilter"><option value="">All genres</option>${[...new Set(state.movies.flatMap(movie => movie.genre))].sort().map(genre => `<option>${genre}</option>`).join("")}</select>
      <select class="filter-select" id="ratingFilter"><option value="">Any rating</option><option value="8">8.0+</option><option value="7">7.0+</option></select>
      <select class="filter-select" id="statusFilter"><option value="">Any status</option><option>Popular</option><option>Top Rated</option><option>Now Showing</option><option>Classic</option></select>
      <select class="filter-select" id="yearFilter"><option value="">Any year</option>${[...new Set(state.movies.map(movie => new Date(movie.releaseDate).getFullYear()))].sort((a,b)=>b-a).map(year => `<option value="${year}">${year}</option>`).join("")}</select>
      <select class="filter-select" id="decadeFilter"><option value="">Any decade</option><option value="2020">2020s</option><option value="2010">2010s</option><option value="2000">2000s</option><option value="1990">1990s</option><option value="1970">1970s</option></select>
      <select class="filter-select" id="sortFilter"><option value="rating">Highest rated</option><option value="popularity">Most popular</option><option value="title">Title A-Z</option><option value="newest">Newest year</option><option value="oldest">Oldest year</option></select>
    </div>
    <div class="results-count" id="resultsCount"></div>
    <div class="movie-grid" id="movieGrid"></div>
  </div>`;
  function render() {
    const search = document.getElementById("movieSearch").value.toLowerCase();
    const genre = document.getElementById("genreFilter").value;
    const rating = Number(document.getElementById("ratingFilter").value);
    const status = document.getElementById("statusFilter").value;
    const year = document.getElementById("yearFilter").value;
    const decade = document.getElementById("decadeFilter").value;
    const sort = document.getElementById("sortFilter").value;
    let filtered = state.movies.filter(movie =>
      (!search || `${movie.title} ${movie.genre.join(" ")}`.toLowerCase().includes(search)) &&
      (!genre || movie.genre.includes(genre)) &&
      (!rating || movie.rating >= rating) &&
      (!status || movie.status === status) &&
      (!year || String(new Date(movie.releaseDate).getFullYear()) === year) &&
      (!decade || String(new Date(movie.releaseDate).getFullYear()).startsWith(decade)));
    filtered.sort((a,b) => sort === "title"
      ? a.title.localeCompare(b.title)
      : sort === "newest"
        ? new Date(b.releaseDate)-new Date(a.releaseDate)
        : sort === "oldest"
          ? new Date(a.releaseDate)-new Date(b.releaseDate)
          : sort === "popularity"
            ? (b.category === "Popular" ? 1 : 0) - (a.category === "Popular" ? 1 : 0) || b.rating-a.rating
            : b.rating-a.rating);
    document.getElementById("resultsCount").textContent = `${filtered.length} movie${filtered.length === 1 ? "" : "s"} found`;
    document.getElementById("movieGrid").innerHTML = filtered.length ? filtered.map(movieCard).join("") : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">⌕</div><h3>No movies found</h3><p>Try changing your search or filters.</p></div>`;
    bindSaveButtons();
  }
  ["movieSearch","genreFilter","ratingFilter","statusFilter","yearFilter","decadeFilter","sortFilter"].forEach(id => document.getElementById(id).addEventListener(id === "movieSearch" ? "input" : "change", render));
  render();
}

async function detailsRoute(id) {
  const movie = await api(`/api/movies/${id}`);
  const reviews = await api(`/api/reviews/${id}`).catch(() => []);
  const movieShowtimes = (movie.cinemas || []).flatMap(cinema => (cinema.showtimes || []).map(show => ({ ...show, cinema })));
  const genres = Array.isArray(movie.genre) ? movie.genre : [];
  const cast = Array.isArray(movie.cast) ? movie.cast : [];
  app.innerHTML = `
    <section class="details-hero" style="background-image:url('${movie.backdrop}')">
      <div class="details-layout">
        <img class="details-poster" src="${movie.poster}" alt="${escapeHtml(movie.title)} official poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'">
        <div class="details-info">
          <div class="eyebrow">${genres.join(" · ")}</div>
          <h1>${escapeHtml(movie.title)}</h1>
          <div class="hero-meta"><span class="rating-pill">★ ${movie.rating}</span><span>${movie.duration} min</span><span>${new Date(movie.releaseDate).getFullYear()}</span><span>${movie.status}</span></div>
          <p>${escapeHtml(movie.description)}</p>
          <div class="hero-meta"><span>Directed by ${escapeHtml(movie.director || "")}</span><span>${escapeHtml(movie.language || "")}</span><span>${escapeHtml(cast.join(", "))}</span></div>
          <p style="margin-top:8px;color:var(--muted);font-size:12px">Rating: ${movie.rating}/10 · ${escapeHtml(movie.ratingSource)}</p>
          <div class="hero-actions"><a class="button primary" href="#/showtimes?movie=${movie.id}">Buy tickets</a><button class="button ghost" id="detailSave">＋ Watchlist</button></div>
        </div>
      </div>
    </section>
    <div class="page">
      <div class="details-body">
        <section class="panel">
          <h3>Showtimes</h3>
          <div id="movieShowtimeFilters"></div>
          <p class="showtime-date-warning hidden" id="movieShowtimeWarning"></p>
          <div class="showtime-list" id="movieShowtimeList"></div>
        </section>
        <aside class="panel">
          <h3>Audience reviews</h3>
          <button class="button primary full" id="writeReview">Write a review</button>
          <div class="review-list">
            ${reviews.length ? reviews.map(review => `<div class="review"><div class="review-head"><strong>${escapeHtml(review.userName)}</strong><span style="color:var(--gold)">★ ${review.rating}</span></div><p>${escapeHtml(review.comment)}</p></div>`).join("") : `<div class="review"><div class="review-head"><strong>Maya Chen</strong><span style="color:var(--gold)">★ 5</span></div><p>A must-see experience. The visuals and sound are unforgettable.</p></div>`}
          </div>
        </aside>
      </div>
      <section class="panel discussion-panel" id="movieDiscussion" aria-label="${t("discussionComments")}"></section>
    </div>`;
  let selectedDate = "";
  const dateStorageKey = `mc_showtime_date_movie_${movie.id}`;
  function renderMovieShowtimes() {
    const now = new Date();
    const validShowtimes = movieShowtimes.filter(show => ShowtimeDateTime.isValidShowtime(show.date, show.time));
    const invalidCount = movieShowtimes.length - validShowtimes.length;
    const upcoming = validShowtimes.filter(show => ShowtimeDateTime.isUpcomingShowtime(show.date, show.time, now));
    const dates = ShowtimeDateTime.getUpcomingShowtimeDateKeys(upcoming, now);
    if (!dates.includes(selectedDate)) selectedDate = getInitialShowtimeDate(dates, dateStorageKey);
    renderShowtimeDateFilters(document.getElementById("movieShowtimeFilters"), dates, selectedDate, date => {
      selectedDate = date;
      localStorage.setItem(dateStorageKey, date);
      renderMovieShowtimes();
    });
    const warning = document.getElementById("movieShowtimeWarning");
    warning.textContent = invalidCount ? t("invalidShowtimesHidden") : "";
    warning.classList.toggle("hidden", !invalidCount);
    const shows = upcoming.filter(show => show.date === selectedDate);
    document.getElementById("movieShowtimeList").innerHTML = shows.length ? shows.map(show => {
      const dateTime = ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language);
      const branchName = show.cinema.name.replace(/^[A-Z]{2}\s*\d+\s*[–—-]\s*/, "");
      return `<div class="showtime-row"><div><strong>${escapeHtml(show.cinema.id || show.cinemaId)} — ${escapeHtml(branchName)}</strong><span>${escapeHtml(show.cinema.location)} · ${escapeHtml(show.format)}</span></div><strong class="time">${escapeHtml(dateTime)}</strong><strong>$${Number(show.price).toFixed(2)}</strong><a class="button primary" href="#/booking/${encodeURIComponent(show.id)}">Book</a></div>`;
    }).join("") : `<div class="empty-state"><h3>${escapeHtml(t("noUpcomingShowtimes"))}</h3><p>${escapeHtml(t("noShowtimesForSelectedDate"))}</p></div>`;
  }
  renderMovieShowtimes();
  window.MovieDiscussion.mount({
    movieId: Number(id), movie, user: state.user, request: api, onAuth: requireAuth,
    notify: toast, t, language: state.language
  });
  document.getElementById("detailSave").addEventListener("click", () => toggleWatchlist(movie.id));
  document.getElementById("writeReview").addEventListener("click", async () => {
    if (!(await requireAuth())) return;
    openModal(`<h2>Write a review</h2><div class="form-field"><label>Rating</label><select id="reviewRating" class="form-control" style="width:100%"><option value="5">5 - Excellent</option><option value="4">4 - Very good</option><option value="3">3 - Good</option><option value="2">2 - Fair</option><option value="1">1 - Poor</option></select></div><div class="form-field"><label>Your review</label><textarea id="reviewComment" class="form-control" style="width:100%" placeholder="Share your thoughts..."></textarea></div><button class="button primary full" id="submitReview">Post review</button>`);
    document.getElementById("submitReview").addEventListener("click", async () => {
      try {
        await api("/api/reviews", { method: "POST", body: JSON.stringify({ movieId: movie.id, rating: document.getElementById("reviewRating").value, comment: document.getElementById("reviewComment").value }) });
        closeModal(); toast("Review posted"); route();
      } catch (error) { toast(error.message, "error"); }
    });
  });
}

async function showtimesRoute() {
  const [movies, cinemas, showtimes] = await Promise.all([api("/api/movies"), api("/api/cinemas"), api("/api/showtimes")]);
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const preselected = params.get("movie");
  const preselectedBranch = params.get("branch") || state.branchId;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Plan your movie night</div><h2 style="font-size:32px;margin-top:8px">Cinema showtimes</h2></div></div>
    <div class="toolbar">
      <select class="filter-select" id="showMovie"><option value="">All movies</option>${movies.map(movie => `<option value="${movie.id}" ${String(movie.id) === preselected ? "selected" : ""}>${escapeHtml(movie.title)}</option>`).join("")}</select>
      <select class="filter-select" id="showCinema"><option value="">All branches</option>${cinemas.map(cinema => `<option value="${cinema.id}" ${cinema.id === preselectedBranch ? "selected" : ""}>${escapeHtml(cinema.name)}</option>`).join("")}</select>
    </div>
    <div id="showDateFilters"></div>
    <p class="showtime-date-warning hidden" id="showtimeWarning"></p>
    <div id="showtimeResults" class="panel"></div>
  </div>`;
  let selectedDate = "";
  const dateStorageKey = "mc_showtime_date_all";
  function render() {
    const movieId = document.getElementById("showMovie").value;
    const cinemaId = document.getElementById("showCinema").value;
    if (cinemaId) {
      state.branchId = cinemaId;
      localStorage.setItem("mc_branch", cinemaId);
    }
    const filtered = showtimes.filter(show => (!movieId || String(show.movieId) === movieId) && (!cinemaId || String(show.cinemaId) === cinemaId));
    const invalidCount = filtered.filter(show => !ShowtimeDateTime.isValidShowtime(show.date, show.time)).length;
    const upcoming = filtered.filter(show => ShowtimeDateTime.isUpcomingShowtime(show.date, show.time));
    const dates = ShowtimeDateTime.getUpcomingShowtimeDateKeys(upcoming);
    if (!dates.includes(selectedDate)) selectedDate = getInitialShowtimeDate(dates, dateStorageKey);
    renderShowtimeDateFilters(document.getElementById("showDateFilters"), dates, selectedDate, date => {
      selectedDate = date;
      localStorage.setItem(dateStorageKey, date);
      render();
    });
    const warning = document.getElementById("showtimeWarning");
    warning.textContent = invalidCount ? t("invalidShowtimesHidden") : "";
    warning.classList.toggle("hidden", !invalidCount);
    const selectedShowtimes = upcoming.filter(show => show.date === selectedDate);
    document.getElementById("showtimeResults").innerHTML = selectedShowtimes.length ? selectedShowtimes.map(show => {
      const startingPrice = window.CinemaSiteSettings.calculateTicketPrice(["C5"], show, state.siteSettings).total;
      const dateTime = ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language);
      const branchName = (show.cinema?.name || "Unknown branch").replace(/^[A-Z]{2}\s*\d+\s*[–—-]\s*/, "");
      return `<div class="showtime-row"><div><strong>${escapeHtml(show.movie?.title || "Unknown movie")}</strong><span>${escapeHtml(show.cinema?.id || show.cinemaId)} — ${escapeHtml(branchName)} · ${escapeHtml(show.cinema?.location || "")} · ${escapeHtml(show.format)}</span></div><strong class="time">${escapeHtml(dateTime)}</strong><strong>From $${startingPrice.toFixed(2)}</strong><a class="button primary" href="#/booking/${encodeURIComponent(show.id)}" ${state.siteSettings.bookingEnabled ? "" : "aria-disabled=\"true\""}>${state.siteSettings.bookingEnabled ? "Select seats" : "Bookings paused"}</a></div>`;
    }).join("") : `<div class="empty-state"><h3>${escapeHtml(t("noUpcomingShowtimes"))}</h3><p>${escapeHtml(t("noShowtimesForSelectedDate"))}</p></div>`;
  }
  ["showMovie","showCinema"].forEach(id => document.getElementById(id).addEventListener("change", render));
  render();
}

async function paymentRoute(bookingCode) {
  if (!(await requireAuth())) return;
  const bookings = await api("/api/bookings");
  const booking = bookings.find(item =>
    item.code === bookingCode && String(item.userId) === String(state.user.id)
  );
  if (!booking) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Booking not found</h3><a class="button primary" href="#/profile">Back to my bookings</a></div></div>`;
    return;
  }
  if (booking.status !== "Pending Payment" || booking.screenshot) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>This booking is no longer awaiting payment</h3><p>Check your booking status in your profile.</p><a class="button primary" href="#/profile">Back to my bookings</a></div></div>`;
    return;
  }

  const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
  const cinema = getCinemaBranches().find(item => String(item.id) === String(booking.cinemaId));
  const movieTitle = movie ? getMovieText(movie, "title") : "Movie";
  let paymentConfig;
  try {
    paymentConfig = await api(`/api/payment-config/${encodeURIComponent(booking.movieId)}`);
    paymentConfig.qrImage = window.PaymentQr.imageForAmount(booking.total) || paymentConfig.qrImage;
  } catch (error) {
    toast(error.message, "error");
    paymentConfig = { qrImage: "", instructions: "" };
  }

  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Payment · ${escapeHtml(booking.code)}</div><h2 style="font-size:32px;margin-top:8px">Continue your payment</h2></div><a class="button ghost" href="#/profile">Back to my bookings</a></div>
    <div class="booking-layout">
      <section class="booking-panel">
        <div class="payment-status pending"><strong>Pending Payment</strong><span>Complete payment and submit your receipt.</span></div>
        <div class="payment-qr">${paymentConfig.qrImage ? `<button id="checkoutPaymentQr" class="payment-qr-zoom" type="button" aria-label="${escapeHtml(t("scanToPay"))}"><img src="${escapeHtml(paymentConfig.qrImage)}" alt="Mythic Cinema payment QR code"></button>` : `<div class="empty-state"><h3>${escapeHtml(t("noQrConfigured"))}</h3></div>`}</div>
        <ol class="payment-instructions"><li>${escapeHtml(t("scanToPay"))}</li><li>Pay exactly <strong>$${Number(booking.total).toFixed(2)}</strong>.</li><li>${escapeHtml(t("uploadPaymentReceipt"))}.</li></ol>
      </section>
      <aside class="booking-panel summary">
        <h3>Booking summary</h3>
        <div class="summary-line"><span>Booking reference</span><strong>${escapeHtml(booking.code)}</strong></div>
        <div class="summary-line"><span>Movie</span><strong>${escapeHtml(movieTitle)}</strong></div>
        <div class="summary-line"><span>Cinema</span><strong>${escapeHtml(cinema?.name || booking.cinemaId || "Mythic Cinema")}</strong></div>
        <div class="summary-line"><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
        <div class="summary-line"><span>Seats (${booking.seats.length})</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
        <div class="total-line"><span>Total</span><strong>$${Number(booking.total).toFixed(2)}</strong></div>
        <div class="form-field"><label>${escapeHtml(t("uploadPaymentReceipt"))}</label><input id="paymentScreenshot" type="file" accept="image/png,image/jpeg,image/webp"></div>
        <div id="paymentPreview" class="payment-preview"></div>
        <button class="button primary full" id="submitPayment" disabled>Submit payment screenshot</button>
      </aside>
    </div>
  </div>`;

  const fileInput = document.getElementById("paymentScreenshot");
  const preview = document.getElementById("paymentPreview");
  const submit = document.getElementById("submitPayment");
  let selectedFile = null;
  let receiptPreviewUrl = "";
  document.getElementById("checkoutPaymentQr")?.addEventListener("click", () => {
    openModal(`<img class="payment-lightbox-image" src="${escapeHtml(paymentConfig.qrImage)}" alt="Mythic Cinema payment QR code">`);
  });
  fileInput.addEventListener("change", () => {
    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    receiptPreviewUrl = "";
    selectedFile = null;
    submit.disabled = true;
    preview.innerHTML = "";
    const file = fileInput.files[0];
    if (!file) return;
    if (!["image/png","image/jpeg","image/webp"].includes(file.type)) {
      toast(t("invalidImageFormat"), "error");
      fileInput.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast(t("invalidImageFormat"), "error");
      fileInput.value = "";
      return;
    }
    selectedFile = file;
    receiptPreviewUrl = URL.createObjectURL(file);
    preview.innerHTML = `<img src="${receiptPreviewUrl}" alt="Payment screenshot preview"><button class="button ghost" id="replacePayment" type="button">Replace image</button>`;
    submit.disabled = false;
    document.getElementById("replacePayment").addEventListener("click", () => fileInput.click());
  });
  submit.addEventListener("click", async () => {
    if (!selectedFile) return;
    submit.disabled = true;
    const form = new FormData();
    form.append("screenshot", selectedFile);
    try {
      const result = await api(`/api/bookings/${encodeURIComponent(booking.code)}/payment-screenshot`, { method: "POST", body: form });
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
      app.innerHTML = `<div class="page"><div class="empty-state payment-success"><div class="empty-icon">✓</div><h2>Payment submitted</h2><p>${escapeHtml(result.message)}</p><p><strong>${escapeHtml(movieTitle)}</strong></p><p>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</p><a class="button primary" href="#/profile">View booking status</a></div></div>`;
    } catch (error) {
      submit.disabled = false;
      toast(error.message, "error");
    }
  });
}

async function bookingRoute(showtimeId) {
  if (!(await requireAuth())) { location.hash = "#/showtimes"; return; }
  if (!state.siteSettings.bookingEnabled) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Online bookings are paused</h3><p>Please check back later.</p><a class="button primary" href="#/showtimes">Browse showtimes</a></div></div>`;
    return;
  }
  const showtimes = await api("/api/showtimes");
  const show = showtimes.find(item => item.id === Number(showtimeId));
  if (!show) { app.innerHTML = `<div class="page"><div class="empty-state"><h3>Showtime unavailable</h3><a class="button primary" href="#/showtimes">View showtimes</a></div></div>`; return; }
  const formattedShowtime = ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language);
  if (!formattedShowtime) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>${escapeHtml(t("invalidShowtimeData"))}</h3><a class="button primary" href="#/showtimes">${escapeHtml(t("navShowtimes"))}</a></div></div>`;
    return;
  }
  if (!ShowtimeDateTime.isUpcomingShowtime(show.date, show.time)) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>${escapeHtml(t("pastShowtimeError"))}</h3><a class="button primary" href="#/showtimes">${escapeHtml(t("navShowtimes"))}</a></div></div>`;
    return;
  }
  const selected = new Set();
  const availability = await api(`/api/bookings/availability/${show.id}`);
  const booked = new Set([...availability.booked, ...availability.reserved]);
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Secure checkout</div><h2 style="font-size:32px;margin-top:8px">Select your seats</h2></div></div>
    <div class="booking-layout">
      <section class="booking-panel">
        <div class="booking-steps"><div class="booking-step active"></div><div class="booking-step active"></div><div class="booking-step active"></div></div>
        <div class="booking-options">
          <button class="choice active"><strong>${escapeHtml(show.movie.title)}</strong><span>${show.format}</span></button>
          <button class="choice active"><strong>${escapeHtml(show.cinema.name)}</strong><span>${escapeHtml(show.cinema.location)}</span></button>
          <button class="choice active"><strong>${escapeHtml(formattedShowtime)}</strong><span>${escapeHtml(show.format)}</span></button>
        </div>
        <div class="seat-screen"></div>
        <div class="seat-layout" id="seatLayout"></div>
        <div class="seat-legend"><span><i class="legend-dot"></i>Available</span><span><i class="legend-dot selected"></i>Selected</span><span><i class="legend-dot booked"></i>Booked</span></div>
      </section>
      <aside class="booking-panel summary">
        <h3>Booking summary</h3>
        <div class="summary-line"><span>Movie</span><strong>${escapeHtml(show.movie.title)}</strong></div>
        <div class="summary-line"><span>Cinema</span><strong>${escapeHtml(show.cinema.name)}</strong></div>
        <div class="summary-line"><span>Showtime</span><strong>${escapeHtml(formattedShowtime)}</strong></div>
        <div class="summary-line"><span>Seats</span><strong id="selectedSeats">None</strong></div>
        <div class="total-line"><span>Total</span><strong id="bookingTotal">$0.00</strong></div>
        <div class="form-grid">
          <div class="form-field"><label>Name</label><input id="customerName" value="${escapeHtml(state.user.name)}"></div>
          <div class="form-field"><label>Phone</label><input id="customerPhone" placeholder="+1 555 000 000"></div>
        </div>
        <button class="button primary full" id="confirmBooking" disabled>Confirm booking</button>
      </aside>
    </div>
  </div>`;
  const layout = document.getElementById("seatLayout");
  "ABCDEFGHIJ".split("").forEach(row => {
    const rowElement = document.createElement("div");
    rowElement.className = "seat-row";
    rowElement.innerHTML = `<span class="seat-row-label">${row}</span>` + Array.from({length:10}, (_, index) => {
      const seatId = `${row}${index + 1}`;
      const status = booked.has(seatId) ? "booked" : "available";
      return `<button class="seat ${status}" data-seat="${seatId}" ${status === "booked" ? "disabled" : ""}>${index + 1}</button>`;
    }).join("");
    layout.appendChild(rowElement);
  });
  function updateSummary() {
    const seatNames = [...selected].sort();
    const price = window.CinemaSiteSettings.calculateTicketPrice(seatNames, show, state.siteSettings);
    document.getElementById("selectedSeats").textContent = seatNames.length ? seatNames.join(", ") : "None";
    document.getElementById("bookingTotal").textContent = `$${price.total.toFixed(2)}`;
    document.getElementById("confirmBooking").disabled = seatNames.length === 0;
  }
  layout.querySelectorAll(".seat.available").forEach(seat => seat.addEventListener("click", () => {
    const id = seat.dataset.seat;
    if (selected.has(id)) { selected.delete(id); seat.classList.remove("selected"); }
    else { selected.add(id); seat.classList.add("selected"); }
    updateSummary();
  }));
  document.getElementById("confirmBooking").addEventListener("click", async () => {
    try {
      const booking = await api("/api/bookings", { method: "POST", body: JSON.stringify({
        showtimeId: show.id,
        seats: [...selected],
        customerName: document.getElementById("customerName").value,
        phone: document.getElementById("customerPhone").value
      }) });
      location.hash = `#/payment/${encodeURIComponent(booking.code)}`;
    } catch (error) { toast(error.message, "error"); }
  });
}

async function watchlistRoute() {
  if (!(await requireAuth())) return;
  await loadPersonalData();
  let tab = "want";
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">My collection</div><h2 style="font-size:32px;margin-top:8px">Watchlist</h2></div></div>
    <div class="toolbar"><div class="search-field"><span>⌕</span><input id="watchSearch" placeholder="Search your watchlist..."></div></div>
    <div class="watchlist-tabs"><button class="tab active" data-tab="want">Want to Watch</button><button class="tab" data-tab="watched">Watched</button></div>
    <div class="movie-grid" id="watchGrid"></div>
  </div>`;
  function render() {
    const query = document.getElementById("watchSearch").value.toLowerCase();
    const entries = state.watchlist.filter(item => item.category === tab && (!query || state.movies.find(movie => movie.id === item.movieId)?.title.toLowerCase().includes(query)));
    document.getElementById("watchGrid").innerHTML = entries.length ? entries.map(item => {
      const movie = state.movies.find(entry => entry.id === item.movieId);
      if (!movie) return "";
      return `<article class="movie-card"><a class="poster-wrap" href="#/movie/${movie.id}"><img src="${movie.poster}" alt="${escapeHtml(movie.title)} official poster" onerror="this.onerror=null;this.src='assets/images/movies/movie-placeholder.svg'"><span class="card-rating">${item.rating ? `★ ${item.rating}` : "Not rated"}</span></a><button class="card-save saved" data-save="${movie.id}" aria-label="Remove">✓</button><h3><a href="#/movie/${movie.id}">${escapeHtml(movie.title)}</a></h3><p>${tab === "watched" ? `<button class="link-button" style="color:var(--gold)" data-rate="${movie.id}">Rate movie</button>` : `<button class="link-button" style="color:var(--gold)" data-mark-watched="${movie.id}">Mark as watched</button>`}</p></article>`;
    }).join("") : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">☆</div><h3>${tab === "want" ? "Your want-to-watch list is empty" : "No watched movies yet"}</h3><p><a class="button primary" href="#/movies">Discover movies</a></p></div>`;
    bindSaveButtons();
    document.querySelectorAll("[data-rate]").forEach(button => button.addEventListener("click", () => openRate(button.dataset.rate)));
    document.querySelectorAll("[data-mark-watched]").forEach(button => button.addEventListener("click", async () => {
      try {
        await api("/api/watchlist", { method: "POST", body: JSON.stringify({ movieId: Number(button.dataset.markWatched), category: "watched" }) });
        await loadPersonalData();
        tab = "watched";
        document.querySelectorAll("[data-tab]").forEach(item => item.classList.toggle("active", item.dataset.tab === tab));
        render();
      } catch (error) {
        toast(error.message, "error");
      }
    }));
  }
  async function openRate(movieId) {
    openModal(`<h2>Rate this movie</h2><div class="form-grid" style="grid-template-columns:repeat(5,1fr)" id="starPicker">${[1,2,3,4,5].map(star => `<button class="choice" data-star="${star}" style="text-align:center">★<span>${star}</span></button>`).join("")}</div><button class="button primary full" style="margin-top:16px" id="saveRating" disabled>Save rating</button>`);
    let rating = 0;
    document.querySelectorAll("[data-star]").forEach(button => button.addEventListener("click", () => {
      rating = Number(button.dataset.star);
      document.querySelectorAll("[data-star]").forEach((item, index) => item.classList.toggle("active", index < rating));
      document.getElementById("saveRating").disabled = false;
    }));
    document.getElementById("saveRating").addEventListener("click", async () => {
      await api(`/api/watchlist/${movieId}/rating`, { method: "PUT", body: JSON.stringify({ rating }) });
      await loadPersonalData(); closeModal(); toast("Rating saved"); render();
    });
  }
  document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => {
    tab = button.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach(item => item.classList.toggle("active", item === button));
    render();
  }));
  document.getElementById("watchSearch").addEventListener("input", render);
  render();
}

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

  app.innerHTML = `
    <div class="admin-shell">
      <aside class="admin-sidebar">
        <div class="admin-brand"><span class="brand-mark brand-logo"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema"></span><div><strong>Mythic Cinema</strong><span>Admin Console</span></div></div>
        <nav class="admin-nav">
          <a href="#/admin" data-admin-section="dashboard"><span>▦</span> Dashboard</a>
          <a href="#/admin/movies" data-admin-section="movies"><span>▣</span> Movies</a>
          <a href="#/admin/showtimes" data-admin-section="showtimes"><span>◷</span> Showtimes</a>
          <a href="#/admin/users" data-admin-section="users"><span>♙</span> Users</a>
          <a href="#/admin/bookings" data-admin-section="bookings"><span>▤</span> Bookings</a>
          <a href="#/admin/scanner" data-admin-section="scanner"><span>▧</span> Ticket Scanner</a>
          <a href="#/admin/payments" data-admin-section="payments"><span>¤</span> Payment Verification</a>
          <a href="#/admin/resale" data-admin-section="resale"><span>⇄</span> Ticket Resale</a>
          <a href="#/admin/reviews" data-admin-section="reviews"><span>★</span> Reviews & Comments</a>
          <a href="#/admin/reports" data-admin-section="reports"><span>⌁</span> Reports & Analytics</a>
        </nav>
        <button class="button ghost admin-logout" id="adminLogout">Logout</button>
      </aside>
      <main class="admin-main">
        <header class="admin-header"><div><span class="admin-kicker">Admin workspace</span><h1 id="adminPageTitle">Dashboard</h1></div></header>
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

  await renderAdminContent(section);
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
      content.innerHTML = renderAnalyticsReport(summary);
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
        document.getElementById("adminMovieRows").innerHTML = filtered.map(movie => `<tr><td><div class="table-movie"><img src="${escapeHtml(movie.poster)}" onerror="this.src='assets/images/movies/movie-placeholder.svg'" alt=""><strong>${escapeHtml(movie.title)}</strong></div></td><td>${escapeHtml(movie.genre.join(", "))}</td><td>${movie.duration} min</td><td><span class="status-tag">${escapeHtml(movie.status)}</span></td><td>★ ${movie.rating}</td><td><div class="table-actions"><button class="button ghost" data-edit-movie="${movie.id}">Edit</button><button class="button danger" data-delete-movie="${movie.id}">Delete</button></div></td></tr>`).join("") || `<tr><td colspan="6" class="admin-empty">No movies found.</td></tr>`;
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
        return `<tr><td>${escapeHtml(movie?.title || "Unknown")}</td><td>${escapeHtml(cinema?.name || show.cinemaId)}</td><td>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(show.date, show.time, state.language) || t("invalidShowtimeData"))}</td><td>${escapeHtml(show.format)}</td><td>$${Number(show.price).toFixed(2)}</td><td><div class="table-actions"><button class="button ghost" data-edit-show="${show.id}">Edit</button><button class="button danger" data-delete-show="${show.id}">Delete</button></div></td></tr>`;
        }).join("") || `<tr><td colspan="6" class="admin-empty">No showtimes found.</td></tr>`;
        content.querySelectorAll("[data-edit-show]").forEach(button => button.addEventListener("click", () => openAdminShowtimeModal(showtimes.find(show => show.id === Number(button.dataset.editShow)), movies)));
        content.querySelectorAll("[data-delete-show]").forEach(button => button.addEventListener("click", async () => {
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
      content.innerHTML = `<section class="admin-panel"><div class="admin-panel-head"><div><span>Accounts</span><h2>Registered users</h2></div></div><div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminUserSearch" placeholder="Search name or email"></div></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody id="adminUserRows"></tbody></table></div></section>`;
      const renderUsers = () => {
        const query = document.getElementById("adminUserSearch").value.toLowerCase();
        document.getElementById("adminUserRows").innerHTML = users.filter(user => `${user.name} ${user.email}`.toLowerCase().includes(query)).map(user => `<tr><td><strong>${escapeHtml(user.name)}</strong><small class="table-subtext">${escapeHtml(user.email)}</small></td><td>${escapeHtml(user.role)}</td><td><span class="status-tag ${user.blocked ? "danger-tag" : ""}">${user.blocked ? "Blocked" : "Active"}</span></td><td><div class="table-actions"><button class="button ghost" data-block-user="${user.id}">${user.blocked ? "Unblock" : "Block"}</button><button class="button ghost" data-role-user="${user.id}">${user.role === "admin" ? "Make User" : "Make Admin"}</button><button class="button danger" data-delete-user="${user.id}" ${user.role === "admin" ? "disabled" : ""}>Delete</button></div></td></tr>`).join("") || `<tr><td colspan="4" class="admin-empty">No users found.</td></tr>`;
      };
      document.getElementById("adminUserSearch").addEventListener("input", renderUsers);
      renderUsers();
      content.querySelectorAll("[data-block-user]").forEach(button => button.addEventListener("click", async () => {
        const user = users.find(item => String(item.id) === button.dataset.blockUser);
        await api(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "PATCH", body: JSON.stringify({ blocked: !user.blocked }) });
        toast(user.blocked ? "User unblocked" : "User blocked"); adminRoute("users");
      }));
      content.querySelectorAll("[data-role-user]").forEach(button => button.addEventListener("click", async () => {
        const user = users.find(item => String(item.id) === button.dataset.roleUser);
        await api(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "PATCH", body: JSON.stringify({ role: user.role === "admin" ? "user" : "admin" }) }).catch(error => toast(error.message, "error"));
        adminRoute("users");
      }));
      content.querySelectorAll("[data-delete-user]").forEach(button => button.addEventListener("click", async () => {
        if (!confirm("Delete this user account?")) return;
        await api(`/api/admin/users/${encodeURIComponent(button.dataset.deleteUser)}`, { method: "DELETE" }).catch(error => toast(error.message, "error"));
        adminRoute("users");
      }));
    } else if (section === "bookings") {
      const bookings = await api("/api/admin/bookings");
      content.innerHTML = `<section class="admin-panel"><div class="admin-panel-head"><div><span>Transactions</span><h2>Customer bookings</h2></div></div>${window.CinemaAPI.demoMode ? `<p class="table-subtext">Demo bookings are stored per browser and site address. Use the same URL and port for customer and admin.</p>` : ""}<div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminBookingSearch" placeholder="Search booking code"></div><select id="adminBookingStatus" class="filter-select"><option value="">All statuses</option><option>Pending Payment</option><option>Pending Verification</option><option>Payment Confirmed</option><option>Payment Rejected</option><option>Ticket Issued</option><option>Ticket Expired</option><option>Ticket Used</option><option>confirmed</option><option>completed</option><option>cancelled</option></select></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Code</th><th>Customer</th><th>Seats</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody id="adminBookingRows"></tbody></table></div></section>`;
      const renderBookings = () => {
        const query = document.getElementById("adminBookingSearch").value.toLowerCase();
        const status = document.getElementById("adminBookingStatus").value;
        document.getElementById("adminBookingRows").innerHTML = bookings
          .map(booking => ({ booking, displayStatus: bookingDisplayStatus(booking) }))
          .filter(({ booking, displayStatus }) => (!query || booking.code.toLowerCase().includes(query)) && (!status || displayStatus === status))
          .map(({ booking, displayStatus }) => `<tr><td><strong>${escapeHtml(booking.code)}</strong></td><td>${escapeHtml(booking.customerName)}<small class="table-subtext">${escapeHtml(booking.phone)}</small></td><td>${escapeHtml(booking.seats.join(", "))}</td><td>$${Number(booking.total).toFixed(2)}</td><td><span class="status-tag">${escapeHtml(displayStatus)}</span></td><td><div class="table-actions">${booking.screenshot ? `<button class="button ghost" data-view-booking-screenshot="${escapeHtml(booking.code)}">${escapeHtml(t("viewPaymentScreenshot"))}</button>` : `<span class="table-subtext">${escapeHtml(t("noScreenshotAvailable"))}</span>`}${booking.status !== "cancelled" ? `<button class="button danger" data-cancel-booking="${escapeHtml(booking.code)}">Cancel</button>` : ""}</div></td></tr>`).join("") || `<tr><td colspan="6" class="admin-empty">No bookings found.</td></tr>`;
        content.querySelectorAll("[data-view-booking-screenshot]").forEach(button => button.addEventListener("click", () => {
          openBookingPaymentScreenshot(button.dataset.viewBookingScreenshot);
        }));
        content.querySelectorAll("[data-cancel-booking]").forEach(button => button.addEventListener("click", async () => {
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
      content.innerHTML = `<section class="admin-panel">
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
        <div class="resale-admin-requests" id="adminResaleRequests"></div>
        <div class="admin-panel-head"><div><span>Listings</span><h2>Marketplace inventory</h2></div></div>
        <div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminResaleSearch" placeholder="Search movie, seller, buyer"></div><select id="adminResaleStatus" class="filter-select"><option value="all">All listings</option><option value="available">Active</option><option value="pending_payment">Awaiting buyer payment</option><option value="pending_verification">Receipt review</option><option value="pending_seller_payout">Seller payout pending</option><option value="sold">Sold</option><option value="cancelled">Cancelled</option></select></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Ticket</th><th>Seller / buyer</th><th>Original</th><th>Resale price</th><th>Commission / payout</th><th>Status</th><th>Action</th></tr></thead><tbody id="adminResaleRows"></tbody></table></div>
        <div class="admin-panel-head"><div><span>Payment and ownership record</span><h2>Resale transactions</h2></div></div>
        <div class="admin-toolbar"><div class="search-field"><span>⌕</span><input id="adminResaleTransactionSearch" placeholder="Search transaction, movie, seller, buyer"></div><select id="adminResaleTransactionCinema" class="filter-select"><option value="">All branches</option>${getCinemaBranches().map(branch => `<option value="${escapeHtml(branch.id)}">${escapeHtml(branch.name)}</option>`).join("")}</select></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Transaction</th><th>Ticket</th><th>Seller / buyer</th><th>Resale price</th><th>Commission (5%)</th><th>Seller payout (95%)</th><th>Status</th><th>Date</th></tr></thead><tbody id="adminResaleTransactionRows"></tbody></table></div>
        <div class="admin-panel-head"><div><span>Audit trail</span><h2>Ticket ownership history</h2></div></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Ticket</th><th>Event</th><th>Previous owner</th><th>New owner</th><th>Date</th></tr></thead><tbody>${data.ownershipHistory.map(entry => `<tr><td>${escapeHtml(entry.ticketId)}</td><td>${escapeHtml(entry.eventType)}</td><td>${escapeHtml(entry.previousOwnerName || "—")}</td><td>${escapeHtml(entry.newOwnerName || "—")}</td><td>${new Date(entry.createdAt).toLocaleString()}</td></tr>`).join("") || `<tr><td colspan="5" class="admin-empty">No ownership events found.</td></tr>`}</tbody></table></div>
      </section>`;

      const renderPurchaseRequests = () => {
        const requests = transactions.filter(transaction =>
          ["pending_payment", "pending_verification", "pending_seller_payout"].includes(transaction.status)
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
              : `<div class="payment-receipt-pending"><strong>Payout QR unavailable</strong><span>Contact the seller before proceeding.</span></div>`;
          const action = transaction.status === "pending_verification"
            ? `<div class="table-actions"><button class="button danger" data-reject-resale-payment="${escapeHtml(transaction.id)}">Reject receipt</button><button class="button primary" data-confirm-resale-payment="${escapeHtml(transaction.id)}">Verify buyer payment</button></div>`
            : transaction.status === "pending_seller_payout"
              ? `<div class="table-actions"><button class="button primary" data-confirm-resale-payout="${escapeHtml(transaction.id)}">Confirm seller paid & transfer ticket</button></div>`
              : `<p class="table-subtext">Waiting for the buyer to upload a payment receipt. The ticket has not transferred.</p>`;
          return `<article class="resale-admin-request">
            <header><div><span class="status-tag">${escapeHtml(transaction.status.replace(/_/g, " "))}</span><h3>${escapeHtml(transaction.movieTitle)}</h3></div><strong>$${Number(transaction.amount).toFixed(2)}</strong></header>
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
        }).join("") : `<div class="empty-state"><h3>No resale requests need attention</h3><p>Buyer receipts and seller payout steps will appear here.</p></div>`;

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
            return `<tr><td><strong>${escapeHtml(listing.movieTitle)}</strong><small class="table-subtext">${escapeHtml(listing.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(listing.seatLabel)}</small></td><td>${escapeHtml(listing.sellerName || "Unknown")}<small class="table-subtext">${escapeHtml(listing.sellerEmail || "")}</small>${listing.buyerName ? `<small class="table-subtext">Buyer: ${escapeHtml(listing.buyerName)} · ${escapeHtml(listing.buyerEmail || "")}</small>` : ""}</td><td>$${Number(listing.originalPrice).toFixed(2)}</td><td>$${Number(listing.resalePrice).toFixed(2)}</td><td>$${(commission / 100).toFixed(2)} / $${((amount - commission) / 100).toFixed(2)}</td><td><span class="status-tag ${listing.status === "sold" ? "success-tag" : listing.status === "available" ? "pending-tag" : ""}">${escapeHtml(listing.status)}</span></td><td>${listing.status === "available" ? `<button class="button danger" data-admin-cancel-resale="${escapeHtml(listing.id)}">Cancel</button>` : "—"}</td></tr>`;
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
          document.getElementById("adminResaleTransactionRows").innerHTML = rows.map(transaction => `<tr><td>${escapeHtml(transaction.id)}</td><td><strong>${escapeHtml(transaction.movieTitle)}</strong><small class="table-subtext">${escapeHtml(transaction.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)}</small></td><td>${escapeHtml(transaction.sellerName || "Unknown")}<small class="table-subtext">${escapeHtml(transaction.sellerEmail || "")}</small><small class="table-subtext">Buyer: ${escapeHtml(transaction.buyerName || "Unknown")} · ${escapeHtml(transaction.buyerEmail || "")}</small></td><td>$${Number(transaction.amount).toFixed(2)}</td><td>$${Number(transaction.commission).toFixed(2)}</td><td>$${Number(transaction.sellerPayout).toFixed(2)}</td><td><span class="status-tag">${escapeHtml(transaction.status.replace(/_/g, " "))}</span>${transaction.rejectionReason ? `<small class="table-subtext">${escapeHtml(transaction.rejectionReason)}</small>` : ""}</td><td>${new Date(transaction.createdAt).toLocaleString()}</td></tr>`).join("") || `<tr><td colspan="8" class="admin-empty">No transactions match.</td></tr>`;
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
    : `<p class="admin-empty">No confirmed payments yet.</p>`;
  const movieRows = movieActivity.length ? movieActivity.map((movie, index) =>
    `<div class="analytics-rank"><span class="rank-number">${index + 1}</span><div class="analytics-rank-main"><strong>${escapeHtml(movie.title)}</strong><span>${movie.bookings} bookings · ${movie.ticketsSold} paid tickets · ★ ${movie.averageRating} (${movie.reviewCount} reviews)</span><div class="analytics-track"><i style="width:${movie.ticketsSold ? Math.max(2, movie.ticketsSold / movieMax * 100) : 0}%"></i></div></div><b>${currency(movie.revenue)}</b></div>`
  ).join("") : `<p class="admin-empty">No movie activity yet.</p>`;
  const branchRows = branchActivity.length ? branchActivity.map(branch =>
    `<div class="analytics-branch"><div><strong>${escapeHtml(branch.name)}</strong><span>${branch.bookings} bookings · ${branch.ticketsSold} paid tickets · ${currency(branch.revenue)}</span></div><div class="analytics-track"><i style="width:${branch.revenue ? Math.max(2, branch.revenue / branchRevenueMax * 100) : 0}%"></i></div></div>`
  ).join("") : `<p class="admin-empty">No branch activity yet.</p>`;
  const branchRevenueRows = branchActivity.map(branch =>
    `<div><span>${escapeHtml(branch.id)}</span><i style="width:${branch.revenue ? Math.max(2, branch.revenue / branchRevenueMax * 100) : 0}%"></i><b>${currency(branch.revenue)}</b></div>`
  ).join("") || `<p class="admin-empty">No branch revenue yet.</p>`;

  return `<div class="analytics-dashboard">
    <p class="table-subtext analytics-source-note">${window.CinemaAPI.demoMode ? "Showing bookings and reviews saved in this browser." : "Showing recorded customer bookings and payments."}</p>
    <div class="stat-grid analytics-kpis">
      <article class="stat-card"><div class="stat-icon">▤</div><div><span>Total bookings</span><strong>${summary.totalBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">✓</div><div><span>Confirmed / paid</span><strong>${summary.confirmedBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">◷</div><div><span>Pending</span><strong>${summary.pendingBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">×</div><div><span>Cancelled / rejected</span><strong>${summary.cancelledBookings.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">♙</div><div><span>Paid tickets</span><strong>${summary.totalTicketsSold.toLocaleString()}</strong></div></article>
      <article class="stat-card"><div class="stat-icon">$</div><div><span>Revenue</span><strong>${currency(summary.totalRevenue)}</strong></div></article>
    </div>
    <div class="revenue-period-grid">
      <article><span>Today · paid only</span><strong>${currency(summary.dailyRevenue)}</strong></article>
      <article><span>Last 7 days · paid only</span><strong>${currency(summary.weeklyRevenue)}</strong></article>
      <article><span>This month · paid only</span><strong>${currency(summary.monthlyRevenue)}</strong></article>
      <article><span>Movie reviews</span><strong>${summary.totalReviews.toLocaleString()}</strong></article>
    </div>
    <div class="admin-grid-2 analytics-charts">
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Customer bookings</span><h2>Monthly booking trend</h2></div></div><div class="bar-chart">${monthlyBookings}</div></section>
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Confirmed payments only</span><h2>Monthly revenue trend</h2></div></div><div class="bar-chart">${monthlyRevenue}</div></section>
    </div>
    <div class="admin-grid-2 analytics-comparisons">
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Ticket sales & reviews</span><h2>Movie performance</h2></div></div><div class="analytics-rank-list">${movieRows}</div></section>
      <section class="admin-panel"><div class="admin-panel-head"><div><span>Bookings and payments</span><h2>Branch performance</h2></div></div><div class="analytics-rank-list">${branchRows}</div></section>
    </div>
    <section class="admin-panel"><div class="admin-panel-head"><div><span>Recorded payments</span><h2>Branch revenue comparison</h2></div></div><div class="analytics-branch-bars">${branchRevenueRows}</div></section>
  </div>`;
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
  document.querySelectorAll("[data-edit-movie]").forEach(button => button.addEventListener("click", () => openAdminMovieModal(movies.find(movie => movie.id === Number(button.dataset.editMovie)))));
  document.querySelectorAll("[data-delete-movie]").forEach(button => button.addEventListener("click", async () => {
    if (!confirm("Delete this movie?")) return;
    await api(`/api/admin/movies/${button.dataset.deleteMovie}`, { method: "DELETE" });
    toast("Movie deleted");
    adminRoute("movies");
  }));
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
      <div class="form-field" style="grid-column:1/-1"><label for="adminMovieQr">Movie payment QR image</label><input id="adminMovieQr" type="file" accept="image/png,image/jpeg,image/webp"><small class="table-subtext">Optional. Customers will see this QR during checkout for this movie.</small>${currentQrUrl ? `<img id="adminMovieQrCurrent" src="${escapeHtml(currentQrUrl)}" alt="${escapeHtml(movie?.title || "Movie")} payment QR code" style="display:block;max-width:220px;max-height:220px;object-fit:contain;margin-top:12px">` : ""}<div id="adminMovieQrPreview"></div></div>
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
      description: document.getElementById("adminMovieDescription").value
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
      closeModal(); toast(movie ? "Movie updated" : "Movie added"); adminRoute("movies");
    } catch (error) { toast(error.message, "error"); }
  });
}

function openAdminShowtimeModal(show, movies) {
  openModal(`
    <h2>${show ? "Edit Showtime" : "Add Showtime"}</h2>
    <div class="form-grid">
      <div class="form-field"><label>Movie</label><select id="adminShowMovie" class="form-control">${movies.map(movie => `<option value="${movie.id}" ${show?.movieId === movie.id ? "selected" : ""}>${escapeHtml(movie.title)}</option>`).join("")}</select></div>
      <div class="form-field"><label>Branch</label><select id="adminShowBranch" class="form-control">${getCinemaBranches().map(branch => `<option value="${branch.id}" ${show?.cinemaId === branch.id ? "selected" : ""}>${escapeHtml(branch.name)}</option>`).join("")}</select></div>
      <div class="form-field"><label>Date</label><input id="adminShowDate" type="date" value="${show?.date || ""}" required></div>
      <div class="form-field"><label>Time</label><input id="adminShowTime" type="time" value="${show?.time || ""}" required></div>
      <div class="form-field"><label>Format</label><select id="adminShowFormat" class="form-control"><option ${show?.format === "IMAX" ? "selected" : ""}>IMAX</option><option ${show?.format === "Dolby Atmos" ? "selected" : ""}>Dolby Atmos</option><option ${show?.format === "VIP" ? "selected" : ""}>VIP</option><option ${show?.format === "4DX" ? "selected" : ""}>4DX</option><option ${show?.format === "Standard" ? "selected" : ""}>Standard</option></select></div>
      <div class="form-field"><label>Ticket price</label><input id="adminShowPrice" type="number" min="1" step="0.01" value="${show?.price || ""}"></div>
    </div>
    <button class="button primary full" id="saveAdminShowtime">${show ? "Save Showtime" : "Add Showtime"}</button>`);
  document.getElementById("saveAdminShowtime").addEventListener("click", async () => {
    const body = {
      movieId: document.getElementById("adminShowMovie").value,
      cinemaId: document.getElementById("adminShowBranch").value,
      date: document.getElementById("adminShowDate").value,
      time: document.getElementById("adminShowTime").value,
      format: document.getElementById("adminShowFormat").value,
      price: document.getElementById("adminShowPrice").value
    };
    try {
      const savedShowtime = await api(show ? `/api/admin/showtimes/${show.id}` : "/api/admin/showtimes", { method: show ? "PUT" : "POST", body: JSON.stringify(body) });
      if (!show && savedShowtime?.id != null) latestCreatedShowtimeId = savedShowtime.id;
      closeModal(); toast(show ? "Showtime updated" : "Showtime added"); adminRoute("showtimes");
    } catch (error) { toast(error.message, "error"); }
  });
}

async function resaleRoute(mode = "marketplace") {
  let useLocalResale = window.CinemaAPI.demoMode;
  let backendFallback = false;
  const demoContext = () => ({
    bookings: state.bookings,
    movies: state.movies,
    cinemas: state.siteSettings.branches
  });
  const localRequest = async (path, options = {}) => {
    refreshDemoBookings();
    const method = (options.method || "GET").toUpperCase();
    const formData = options.body instanceof FormData ? options.body : null;
    const body = formData ? {} : options.body ? JSON.parse(options.body) : {};
    const user = state.user;
    const service = window.ResaleDemoService;
    const context = demoContext();
    if (path.startsWith("/api/resale/listings?") && method === "GET") {
      const filters = Object.fromEntries(new URLSearchParams(path.split("?")[1]));
      return service.getListings(filters, context);
    }
    if (path === "/api/resale/listings" && method === "GET") return service.getListings({}, context);
    if (path === "/api/resale/tickets" && method === "GET") return service.getEligibleTickets(user, context);
    if (path === "/api/resale/my-listings" && method === "GET") return service.getMyListings(user, context);
    if (path === "/api/resale/transactions/seller" && method === "GET") return service.getTransactions(user, "seller", context);
    if (path === "/api/resale/transactions/buyer" && method === "GET") return service.getTransactions(user, "buyer", context);
    const listingMatch = /^\/api\/resale\/listings\/([^/]+)(?:\/(purchase|cancel))?$/.exec(path);
    if (listingMatch) {
      const listingId = decodeURIComponent(listingMatch[1]);
      if (!listingMatch[2] && method === "GET") {
        const listing = service.getListing(listingId, context);
        if (!listing) throw new Error("Resale listing not found.");
        return listing;
      }
      if (listingMatch[2] === "cancel" && method === "POST") {
        return service.cancelListing(user, listingId, context);
      }
      if (listingMatch[2] === "purchase" && method === "POST") {
        return service.requestPurchase(user, listingId, context);
      }
    }
    const buyerReceiptMatch = /^\/api\/resale\/transactions\/([^/]+)\/payment-screenshot$/.exec(path);
    if (buyerReceiptMatch && method === "POST") {
      const transactionId = decodeURIComponent(buyerReceiptMatch[1]);
      const receipt = formData?.get("screenshot");
      if (!receipt || !["image/png", "image/jpeg", "image/webp"].includes(receipt.type) || receipt.size > 5 * 1024 * 1024) {
        throw new Error(t("invalidImageFormat"));
      }
      const receiptImageKey = `resale-payment-receipt:${transactionId}`;
      await saveDemoImage(receiptImageKey, receipt);
      try {
        return service.submitBuyerPayment(user, transactionId, receiptImageKey, context);
      } catch (error) {
        await deleteDemoImage(receiptImageKey);
        throw error;
      }
    }
    if (path === "/api/resale/listings" && method === "POST") {
      const ticketId = formData?.get("ticketId");
      const price = formData?.get("price");
      const payoutQr = formData?.get("payoutQr");
      if (!ticketId || !price || !payoutQr ||
        !["image/png", "image/jpeg", "image/webp"].includes(payoutQr.type) ||
        payoutQr.size > 5 * 1024 * 1024) {
        throw new Error("Upload a valid seller payout QR image up to 5 MB.");
      }
      const payoutQrKey = `resale-seller-payout:${user?.id}:${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await saveDemoImage(payoutQrKey, payoutQr);
      try {
        return service.createListing(user, ticketId, price, payoutQrKey, context);
      } catch (error) {
        await deleteDemoImage(payoutQrKey);
        throw error;
      }
    }
    throw new Error("Unsupported local resale operation.");
  };
  const request = async (path, options) => {
    if (useLocalResale) return localRequest(path, options);
    try {
      return await api(path, options);
    } catch (error) {
      if (!window.CinemaAPI.liveServerBackend ||
        !/Cannot connect to the Express backend|Ticket resale requires PostgreSQL|database (?:is )?(?:unavailable|not configured)|resale backend (?:is )?unavailable|connection (?:refused|failed)|An unexpected server error occurred/i.test(error.message)) {
        throw error;
      }
      useLocalResale = true;
      backendFallback = true;
      toast(resaleText("localFallback"), "error");
      showFallbackNotice();
      return localRequest(path, options);
    }
  };
  const openResalePayment = async transaction => {
    let paymentConfig;
    try {
      paymentConfig = await api("/api/payment-config");
    } catch (error) {
      toast(error.message, "error");
      return;
    }
    const transactionId = transaction.transactionId || transaction.id;
    openModal(`<div class="resale-payment-modal">
      <div class="eyebrow">Resale purchase request</div>
      <h2>${escapeHtml(transaction.movieTitle || "Ticket")}</h2>
      <p>${escapeHtml(transaction.cinemaName || "")} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(resaleText("seat"))} ${escapeHtml(transaction.seatLabel || "")}</p>
      <div class="resale-calculation"><span>${escapeHtml(resaleText("resalePrice"))}</span><strong>$${Number(transaction.amount || transaction.resalePrice).toFixed(2)}</strong><span>${escapeHtml(resaleText("sellerPayout"))}</span><strong>$${Number(transaction.sellerPayout).toFixed(2)}</strong></div>
      <p class="table-subtext">${escapeHtml(resaleText("simulatedPayment"))}</p>
      <div class="payment-qr">${paymentConfig.qrImage ? `<button id="resalePaymentQr" class="payment-qr-zoom" type="button" aria-label="${escapeHtml(t("scanToPay"))}"><img src="${escapeHtml(paymentConfig.qrImage)}" alt="Cinema payment QR code"></button>` : `<div class="empty-state"><h3>${escapeHtml(t("noQrConfigured"))}</h3></div>`}</div>
      <ol class="payment-instructions"><li>${escapeHtml(t("scanToPay"))}</li><li>Pay exactly <strong>$${Number(transaction.amount || transaction.resalePrice).toFixed(2)}</strong> using the cinema/admin QR.</li><li>${escapeHtml(t("uploadPaymentReceipt"))}.</li></ol>
      <div class="form-field"><label for="resalePaymentReceipt">${escapeHtml(t("uploadPaymentReceipt"))}</label><input id="resalePaymentReceipt" type="file" accept="image/png,image/jpeg,image/webp"></div>
      <div id="resalePaymentPreview" class="payment-preview"></div>
      <button class="button primary full" id="submitResalePayment" disabled>${escapeHtml(resaleText("submitReceipt"))}</button>
      <p class="table-subtext">${escapeHtml(resaleText("resumePaymentHelp"))}</p>
    </div>`);
    const fileInput = document.getElementById("resalePaymentReceipt");
    const preview = document.getElementById("resalePaymentPreview");
    const submit = document.getElementById("submitResalePayment");
    let selectedFile = null;
    let previewUrl = "";
    document.getElementById("resalePaymentQr")?.addEventListener("click", () => {
      openModal(`<img class="payment-lightbox-image" src="${escapeHtml(paymentConfig.qrImage)}" alt="Cinema payment QR code">`);
    });
    fileInput.addEventListener("change", () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
      selectedFile = null;
      preview.innerHTML = "";
      submit.disabled = true;
      const file = fileInput.files[0];
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        toast(t("invalidImageFormat"), "error");
        fileInput.value = "";
        return;
      }
      selectedFile = file;
      previewUrl = URL.createObjectURL(file);
      preview.innerHTML = `<img src="${previewUrl}" alt="Payment receipt preview">`;
      submit.disabled = false;
    });
    submit.addEventListener("click", async () => {
      if (!selectedFile) return;
      submit.disabled = true;
      const formData = new FormData();
      formData.append("screenshot", selectedFile);
      try {
        await request(`/api/resale/transactions/${encodeURIComponent(transactionId)}/payment-screenshot`, {
          method: "POST",
          body: formData
        });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        openModal(`<div class="empty-state payment-success"><div class="empty-icon">✓</div><h2>${escapeHtml(resaleText("requestSubmitted"))}</h2><p>${escapeHtml(resaleText("requestSubmittedHelp"))}</p><button class="button primary" id="viewResaleRequest">View request status</button></div>`);
        document.getElementById("viewResaleRequest").addEventListener("click", () => {
          closeModal();
          location.hash = "#/resale/sell";
        });
      } catch (error) {
        toast(resaleError(error), "error");
        submit.disabled = false;
      }
    });
  };
  const modeBadge = () => useLocalResale
    ? `<span class="resale-mode-badge">${escapeHtml(resaleText("localMode"))}</span>`
    : "";
  const fallbackMessage = () => backendFallback
    ? `<p class="resale-backend-fallback" role="status">${escapeHtml(resaleText("localFallback"))}</p>`
    : "";
  const showFallbackNotice = () => {
    const heading = document.querySelector(".resale-page .section-heading > div");
    if (!heading) return;
    if (!heading.querySelector(".resale-mode-badge")) {
      heading.insertAdjacentHTML("afterbegin", modeBadge());
    }
    if (!heading.querySelector(".resale-backend-fallback")) {
      heading.insertAdjacentHTML("beforeend", fallbackMessage());
    }
  };

  if (mode === "sell") {
    if (!(await requireAuth())) return;
    let tickets;
    let listings;
    let sellerTransactions;
    let buyerTransactions;
    try {
      [tickets, listings, sellerTransactions, buyerTransactions] = await Promise.all([
        request("/api/resale/tickets"),
        request("/api/resale/my-listings"),
        request("/api/resale/transactions/seller"),
        request("/api/resale/transactions/buyer")
      ]);
    } catch (error) {
      if (useLocalResale) {
        try {
          [tickets, listings, sellerTransactions, buyerTransactions] = await Promise.all([
            request("/api/resale/tickets"),
            request("/api/resale/my-listings"),
            request("/api/resale/transactions/seller"),
            request("/api/resale/transactions/buyer")
          ]);
        } catch (localError) {
          app.innerHTML = `<div class="page"><section class="panel resale-unavailable"><h1>${escapeHtml(resaleText("sellerCenter"))} unavailable</h1><p>${escapeHtml(resaleError(localError))}</p><a class="button ghost" href="#/resale">${escapeHtml(resaleText("backMarketplace"))}</a></section></div>`;
          return;
        }
      } else {
        app.innerHTML = `<div class="page"><section class="panel resale-unavailable"><h1>${escapeHtml(resaleText("sellerCenter"))} unavailable</h1><p>${escapeHtml(resaleError(error))}</p><a class="button ghost" href="#/resale">${escapeHtml(resaleText("backMarketplace"))}</a></section></div>`;
        return;
      }
    }
    app.innerHTML = `<div class="page resale-page">
      <div class="section-heading"><div>${modeBadge()}<div class="eyebrow">${escapeHtml(resaleText("sellerCenter"))}</div><h1>${escapeHtml(resaleText("sellUnused"))}</h1><p class="resale-subtitle">${escapeHtml(resaleText("eligibleSubtitle"))}</p>${fallbackMessage()}</div><a class="button ghost" href="#/resale">${escapeHtml(resaleText("browseMarketplace"))}</a></div>
      <div class="resale-seller-grid">
        <section class="panel resale-sell-panel">
          <h2>${escapeHtml(resaleText("createListing"))}</h2>
          ${tickets.length ? `<div class="form-field"><label for="resaleTicket">${escapeHtml(resaleText("chooseTicket"))}</label><select class="form-control" id="resaleTicket">${tickets.map(ticket => `<option value="${escapeHtml(ticket.id)}">${escapeHtml(ticket.movieTitle)} · ${escapeHtml(ticket.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(resaleText("seat"))} ${escapeHtml(ticket.seatLabel)}</option>`).join("")}</select></div>
            <div id="resaleTicketPreview"></div>
            <div class="form-field"><label for="resalePrice">${escapeHtml(resaleText("resalePrice"))}</label><input id="resalePrice" type="number" min="0.01" step="0.01" placeholder="12.00" inputmode="decimal"></div>
            <div class="resale-calculation" id="resaleCalculation"><strong>${escapeHtml(resaleText("pricePreview"))}</strong><span>${escapeHtml(resaleText("enterPrice"))}</span></div>
            <div class="form-field"><label for="resalePayoutQr">${escapeHtml(resaleText("payoutQrLabel"))}</label><input id="resalePayoutQr" type="file" accept="image/png,image/jpeg,image/webp" required><small class="table-subtext">${escapeHtml(resaleText("payoutQrHelp"))}</small></div>
            <button class="button primary full" id="publishResale" disabled>${escapeHtml(resaleText("publishListing"))}</button>
            <p class="table-subtext">${escapeHtml(resaleText("schoolSimulation"))}</p>`
          : `<div class="empty-state"><h3>${escapeHtml(resaleText("noEligibleTickets"))}</h3><p>${escapeHtml(resaleText("eligibleHelp"))}</p><a class="button ghost" href="#/profile">${escapeHtml(resaleText("viewMyTickets"))}</a></div>`}
        </section>
        <section class="panel"><div class="resale-section-heading"><div><div class="eyebrow">${escapeHtml(resaleText("yourListings"))}</div><h2>${escapeHtml(resaleText("manageListings"))}</h2></div></div>
          ${listings.length ? `<div class="resale-listings">${listings.map(listing => `<article class="resale-owned-listing"><img src="${escapeHtml(listing.poster || "assets/images/movies/movie-placeholder.svg")}" alt="" onerror="this.src='assets/images/movies/movie-placeholder.svg'"><div><strong>${escapeHtml(listing.movieTitle)}</strong><span>${escapeHtml(listing.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(listing.seatLabel)}</span><span class="status-tag ${listing.status === "sold" ? "success-tag" : listing.status === "cancelled" ? "danger-tag" : "pending-tag"}">${escapeHtml(resaleText(listing.status))}</span></div><div class="resale-owned-price"><strong>$${Number(listing.resalePrice).toFixed(2)}</strong>${listing.status === "available" ? `<button class="button danger" data-cancel-resale="${escapeHtml(listing.id)}">${escapeHtml(resaleText("cancelListing"))}</button>` : ""}</div></article>`).join("")}</div>` : `<p class="muted">${escapeHtml(resaleText("noListings"))}</p>`}
        </section>
      </div>
      <div class="resale-seller-grid resale-transactions">
        <section class="panel"><div class="eyebrow">${escapeHtml(resaleText("sellerHistory"))}</div><h2>${escapeHtml(resaleText("salesPayouts"))}</h2>${sellerTransactions.length ? `<div class="resale-history-list">${sellerTransactions.map(transaction => `<article><div><strong>${escapeHtml(transaction.movieTitle)}</strong><span>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)} · ${new Date(transaction.createdAt).toLocaleString()}</span><span class="status-tag ${transaction.status === "completed" ? "success-tag" : "pending-tag"}">${escapeHtml(resaleText(transaction.status))}</span></div><div><span>${escapeHtml(resaleText("resalePrice"))} $${Number(transaction.amount).toFixed(2)} · ${escapeHtml(resaleText("cinemaCommission"))} $${Number(transaction.commission).toFixed(2)}</span><strong>${escapeHtml(resaleText("sellerPayout"))} $${Number(transaction.sellerPayout).toFixed(2)}</strong></div></article>`).join("")}</div>` : `<p class="muted">${escapeHtml(resaleText("noSales"))}</p>`}</section>
        <section class="panel"><div class="eyebrow">${escapeHtml(resaleText("buyerHistory"))}</div><h2>${escapeHtml(resaleText("purchasedTickets"))}</h2>${buyerTransactions.length ? `<div class="resale-history-list">${buyerTransactions.map(transaction => `<article><div><strong>${escapeHtml(transaction.movieTitle)}</strong><span>${escapeHtml(transaction.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(transaction.showDate, transaction.showTime, state.language) || t("invalidShowtimeData"))} · ${escapeHtml(transaction.seatLabel)}</span><span class="status-tag ${transaction.status === "completed" ? "success-tag" : transaction.status === "payment_rejected" ? "danger-tag" : "pending-tag"}">${escapeHtml(resaleText(transaction.status))}</span></div><div><strong>$${Number(transaction.amount).toFixed(2)}</strong>${transaction.status === "pending_payment" ? `<button class="button primary" type="button" data-continue-resale-payment="${escapeHtml(transaction.id)}">${escapeHtml(resaleText("continuePayment"))}</button>` : ""}</div></article>`).join("")}</div>` : `<p class="muted">${escapeHtml(resaleText("purchaseHistory"))}</p>`}</section>
      </div>
    </div>`;

    if (tickets.length) {
      const ticketSelect = document.getElementById("resaleTicket");
      const priceInput = document.getElementById("resalePrice");
      const preview = document.getElementById("resaleTicketPreview");
      const calculation = document.getElementById("resaleCalculation");
      const publishButton = document.getElementById("publishResale");
      const payoutQrInput = document.getElementById("resalePayoutQr");
      const renderPreview = () => {
        const ticket = tickets.find(item => item.id === ticketSelect.value);
        preview.innerHTML = ticket ? `<article class="resale-ticket-preview"><img src="${escapeHtml(ticket.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(ticket.movieTitle)} poster" onerror="this.src='assets/images/movies/movie-placeholder.svg'"><div><strong>${escapeHtml(ticket.movieTitle)}</strong><span>${escapeHtml(ticket.cinemaName)} · ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showTime, state.language) || t("invalidShowtimeData"))}</span><span>${escapeHtml(resaleText("seat"))} ${escapeHtml(ticket.seatLabel)} · ${escapeHtml(resaleText("originalPrice"))} $${Number(ticket.originalPrice).toFixed(2)}</span></div></article>` : "";
        const amount = Number(priceInput.value);
        if (!Number.isFinite(amount) || amount <= 0 || !/^\d+(?:\.\d{1,2})?$/.test(priceInput.value.trim())) {
          calculation.innerHTML = `<strong>${escapeHtml(resaleText("pricePreview"))}</strong><span>${escapeHtml(resaleText("enterPrice"))}</span>`;
          publishButton.disabled = true;
          return;
        }
        const cents = Math.round(amount * 100);
        const commission = Math.round(cents * 5 / 100);
        calculation.innerHTML = `<strong>${escapeHtml(resaleText("pricePreview"))}</strong><span>${escapeHtml(resaleText("resalePrice"))}: $${(cents / 100).toFixed(2)}</span><span>${escapeHtml(resaleText("cinemaCommission"))} (5%): $${(commission / 100).toFixed(2)}</span><span>${escapeHtml(resaleText("sellerPayout"))} (95%): $${((cents - commission) / 100).toFixed(2)}</span>`;
        publishButton.disabled = !payoutQrInput.files[0];
      };
      ticketSelect.addEventListener("change", renderPreview);
      priceInput.addEventListener("input", renderPreview);
      payoutQrInput.addEventListener("change", () => {
        const file = payoutQrInput.files[0];
        if (file && (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
          toast(t("invalidImageFormat"), "error");
          payoutQrInput.value = "";
        }
        renderPreview();
      });
      renderPreview();
      publishButton.addEventListener("click", async () => {
        publishButton.disabled = true;
        try {
          const formData = new FormData();
          formData.append("ticketId", ticketSelect.value);
          formData.append("price", priceInput.value.trim());
          formData.append("payoutQr", payoutQrInput.files[0]);
          await request("/api/resale/listings", { method: "POST", body: formData });
          toast(resaleText("listingPublished"));
          resaleRoute("sell");
        } catch (error) {
          toast(resaleError(error), "error");
          publishButton.disabled = false;
        }
      });
    }

    document.querySelectorAll("[data-continue-resale-payment]").forEach(button => button.addEventListener("click", () => {
      const transaction = buyerTransactions.find(item => item.id === button.dataset.continueResalePayment);
      if (transaction) openResalePayment(transaction);
    }));
    document.querySelectorAll("[data-cancel-resale]").forEach(button => button.addEventListener("click", async () => {
      if (!confirm(resaleText("confirmCancel"))) return;
      try {
        await request(`/api/resale/listings/${encodeURIComponent(button.dataset.cancelResale)}/cancel`, { method: "POST", body: "{}" });
        toast(resaleText("listingCancelled"));
        resaleRoute("sell");
      } catch (error) { toast(resaleError(error), "error"); }
    }));
    return;
  }

  let movies = state.movies;
  let cinemas = state.siteSettings.branches;
  if (!useLocalResale) {
    try {
      [movies, cinemas] = await Promise.all([api("/api/movies"), api("/api/cinemas")]);
    } catch (error) {
      if (window.CinemaAPI.liveServerBackend &&
        /Cannot connect to the Express backend|database (?:is )?(?:unavailable|not configured)|resale backend (?:is )?unavailable|connection (?:refused|failed)/i.test(error.message)) {
        useLocalResale = true;
        backendFallback = true;
        toast(resaleText("localFallback"), "error");
        showFallbackNotice();
      } else {
        app.innerHTML = `<div class="page"><section class="panel resale-unavailable"><h1>${escapeHtml(resaleText("marketUnavailable"))}</h1><p>${escapeHtml(resaleError(error))}</p></section></div>`;
        return;
      }
    }
  }
  app.innerHTML = `<div class="page resale-page">
    <div class="section-heading"><div>${modeBadge()}<div class="eyebrow">Mythic Cinema marketplace</div><h1>${escapeHtml(resaleText("marketplace"))}</h1><p class="resale-subtitle">${escapeHtml(resaleText("marketplaceSubtitle"))}</p>${fallbackMessage()}</div><a class="button primary" href="#/resale/sell">${escapeHtml(resaleText("sellTicket"))}</a></div>
    <div class="resale-filter-bar">
      <label class="resale-search"><span>⌕</span><input id="resaleSearch" type="search" placeholder="${escapeHtml(resaleText("searchPlaceholder"))}"></label>
      <select id="resaleCinema" class="filter-select"><option value="">${escapeHtml(resaleText("allBranches"))}</option>${cinemas.map(cinema => `<option value="${escapeHtml(cinema.id)}">${escapeHtml(cinema.name)}</option>`).join("")}</select>
      <select id="resaleMovie" class="filter-select"><option value="">${escapeHtml(resaleText("allMovies"))}</option>${movies.map(movie => `<option value="${escapeHtml(movie.id)}">${escapeHtml(getMovieText(movie, "title"))}</option>`).join("")}</select>
      <input id="resaleMinPrice" class="filter-select" type="number" min="0.01" step="0.01" placeholder="${escapeHtml(resaleText("minPrice"))}">
      <input id="resaleMaxPrice" class="filter-select" type="number" min="0.01" step="0.01" placeholder="${escapeHtml(resaleText("maxPrice"))}">
      <select id="resaleSort" class="filter-select"><option value="newest">${escapeHtml(resaleText("newest"))}</option><option value="price">${escapeHtml(resaleText("lowestPrice"))}</option></select>
    </div>
    <div class="resale-policy panel"><strong>${escapeHtml(resaleText("transparentSplit"))}</strong> ${escapeHtml(resaleText("commissionPolicy"))}<br><span class="table-subtext">${escapeHtml(resaleText("schoolSimulation"))}</span></div>
    <div id="resaleResults" class="resale-market-grid"></div>
  </div>`;

  const renderListings = async () => {
    const results = document.getElementById("resaleResults");
    const params = new URLSearchParams();
    const values = {
      search: document.getElementById("resaleSearch").value.trim(),
      cinemaId: document.getElementById("resaleCinema").value,
      movieId: document.getElementById("resaleMovie").value,
      minPrice: document.getElementById("resaleMinPrice").value,
      maxPrice: document.getElementById("resaleMaxPrice").value,
      sort: document.getElementById("resaleSort").value
    };
    Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
    results.innerHTML = `<div class="empty-state"><p>${escapeHtml(resaleText("loading"))}</p></div>`;
    try {
      const listings = await request(`/api/resale/listings?${params.toString()}`);
      results.innerHTML = listings.length ? listings.map(listing => `<article class="resale-market-card">
        <a class="resale-poster" href="#/movie/${encodeURIComponent(listing.movieId || "")}"><img src="${escapeHtml(listing.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(listing.movieTitle)} poster" onerror="this.src='assets/images/movies/movie-placeholder.svg'"></a>
        <div class="resale-market-card-body"><div class="resale-available-tag">${escapeHtml(resaleText(listing.status))}</div><h2>${escapeHtml(listing.movieTitle)}</h2>
          <p>${escapeHtml(listing.cinemaName)} (${escapeHtml(listing.cinemaId)})</p><p>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))}</p><p>${escapeHtml(resaleText("seat"))} ${escapeHtml(listing.seatLabel)}</p>
          <div class="resale-price-row"><span>${escapeHtml(resaleText("originalPriceShort"))} $${Number(listing.originalPrice).toFixed(2)}</span><strong>$${Number(listing.resalePrice).toFixed(2)}</strong></div>
          <div class="resale-seller">${escapeHtml(resaleText("seller"))}: ${escapeHtml(listing.sellerName || "Cinema-goer")}</div>
          <button class="button primary full" data-resale-details="${escapeHtml(listing.id)}">${escapeHtml(resaleText("details"))}</button>
        </div></article>`).join("") : `<div class="empty-state resale-empty"><div class="empty-icon">⌕</div><h3>${escapeHtml(resaleText("noMatches"))}</h3><p>${escapeHtml(resaleText("tryFilters"))}</p></div>`;
      results.querySelectorAll("[data-resale-details]").forEach(button => button.addEventListener("click", () => openResaleDetails(button.dataset.resaleDetails)));
    } catch (error) {
      results.innerHTML = `<div class="empty-state resale-empty"><div class="empty-icon">!</div><h3>${escapeHtml(resaleText("marketUnavailable"))}</h3><p>${escapeHtml(resaleError(error))}</p></div>`;
    }
  };

  async function openResaleDetails(listingId) {
    try {
      const listing = await request(`/api/resale/listings/${encodeURIComponent(listingId)}`);
      const cents = Math.round(Number(listing.resalePrice) * 100);
      const commission = Math.round(cents * 5 / 100);
      openModal(`<div class="resale-detail-modal"><img src="${escapeHtml(listing.poster || "assets/images/movies/movie-placeholder.svg")}" alt="${escapeHtml(listing.movieTitle)} poster" onerror="this.src='assets/images/movies/movie-placeholder.svg'"><div><div class="eyebrow">${escapeHtml(resaleText("details"))} · ${escapeHtml(resaleText(listing.status))}</div><h2>${escapeHtml(listing.movieTitle)}</h2><p><strong>${escapeHtml(resaleText("cinema"))}:</strong> ${escapeHtml(listing.cinemaName)} (${escapeHtml(listing.cinemaId)})</p><p><strong>${escapeHtml(resaleText("showtime"))}:</strong> ${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(listing.showDate, listing.showTime, state.language) || t("invalidShowtimeData"))}</p><p><strong>${escapeHtml(resaleText("seat"))}:</strong> ${escapeHtml(listing.seatLabel)}</p><p><strong>${escapeHtml(resaleText("originalPrice"))}:</strong> $${Number(listing.originalPrice).toFixed(2)}</p><p><strong>${escapeHtml(resaleText("resalePrice"))}:</strong> $${Number(listing.resalePrice).toFixed(2)}</p><p><strong>${escapeHtml(resaleText("seller"))}:</strong> ${escapeHtml(listing.sellerName || "Cinema-goer")}</p><div class="resale-calculation"><span>${escapeHtml(resaleText("cinemaCommission"))} (5%): $${(commission / 100).toFixed(2)}</span><span>${escapeHtml(resaleText("sellerPayout"))} (95%): $${((cents - commission) / 100).toFixed(2)}</span></div><p class="table-subtext">${escapeHtml(resaleText("simulatedPayment"))}</p>${listing.status === "available" && String(listing.sellerId) !== String(state.user?.id) ? `<button class="button primary full" id="startResalePurchase">${escapeHtml(resaleText("buyTicket"))}</button>` : listing.status === "available" ? `<span class="status-tag">${escapeHtml(resaleText("yourListings"))}</span>` : `<span class="status-tag">${escapeHtml(resaleText(listing.status))}</span>`}</div></div>`);
      document.getElementById("startResalePurchase")?.addEventListener("click", async () => {
        if (!(await requireAuth())) return;
        const button = document.getElementById("startResalePurchase");
        button.disabled = true;
        try {
          const transaction = await request(`/api/resale/listings/${encodeURIComponent(listing.id)}/purchase`, {
            method: "POST",
            body: "{}"
          });
          await renderListings();
          closeModal();
          await openResalePayment(transaction);
        } catch (error) {
          toast(resaleError(error), "error");
          button.disabled = false;
        }
      });
    } catch (error) { toast(resaleError(error), "error"); }
  }

  ["resaleSearch","resaleCinema","resaleMovie","resaleMinPrice","resaleMaxPrice","resaleSort"].forEach(id => {
    document.getElementById(id).addEventListener(id === "resaleSearch" ? "input" : "change", renderListings);
  });
  renderListings();
}

function ticketPageUrl(code) {
  const url = new URL(window.location.href);
  const currentParams = new URLSearchParams(url.search);
  url.search = "";
  ["backend", "demo"].forEach(key => {
    if (currentParams.get(key) === "1") url.searchParams.set(key, "1");
  });
  url.hash = `/ticket/${encodeURIComponent(code)}`;
  return url.href;
}

function bookingDisplayStatus(booking) {
  const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(booking.status, booking.date, booking.time);
  return booking.status === "Ticket Issued" && ticketStatus.className === "expired"
    ? "Ticket Expired"
    : booking.status;
}

function renderDemoTicketCard(booking) {
  const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
  const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
  const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(booking.status, booking.date, booking.time);
  return `<article class="digital-ticket demo-entry-ticket">
    <header class="entry-ticket-header"><div class="entry-ticket-brand"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema logo"><span>Mythic Cinema<small>Entry ticket</small></span></div><span class="demo-ticket-status ${ticketStatus.className}">${ticketStatus.label}</span></header>
    <h3 class="entry-ticket-title">${escapeHtml(movie?.title || "Movie")}</h3>
    <div class="entry-ticket-details">
      <div><span>Cinema</span><strong>${escapeHtml(cinema?.name || booking.cinemaId || "Mythic Cinema")}</strong></div>
      <div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
      <div><span>Seat${booking.seats.length === 1 ? "" : "s"}</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
    </div>
    <div class="entry-ticket-code"><div><span>Ticket code</span><strong>${escapeHtml(booking.code)}</strong><small>Scan to open this ticket on Mythic Cinema.</small></div><img src="${escapeHtml(window.QRCode.toDataUrl(ticketPageUrl(booking.code)))}" alt="QR code to open ticket ${escapeHtml(booking.code)}"></div>
    <div class="entry-ticket-pdf-details"><div><span>Customer</span><strong>${escapeHtml(booking.customerName || "Not provided")}</strong></div></div>
    <footer class="entry-ticket-footer"><span>Choose Save as PDF in the print dialog.</span><button class="button ghost" type="button" data-print-ticket>Download PDF</button></footer>
  </article>`;
}

function renderTicketLookup(ticket, message) {
  const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(ticket.status, ticket.showDate, ticket.showtime);
  const isUsed = ticketStatus.className === "used";
  const isExpired = ticketStatus.className === "expired";
  const isValid = ticketStatus.isValid;
  const heading = isUsed ? "Ticket already used" : isExpired ? "Ticket expired" : isValid ? "Your ticket" : "Ticket not valid for entry";
  const statusMessage = isExpired ? "The showtime has passed. This ticket is expired." : message;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Ticket verification</div><h2 style="font-size:32px;margin-top:8px">${escapeHtml(heading)}</h2></div></div>
    <article class="digital-ticket entry-ticket">
      <header class="entry-ticket-header"><div class="entry-ticket-brand"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema logo"><span>Mythic Cinema<small>Entry ticket</small></span></div><span class="demo-ticket-status ${ticketStatus.className}">${ticketStatus.label}</span></header>
      <h3 class="entry-ticket-title">${escapeHtml(ticket.movieTitle || "Movie")}</h3>
      <div class="entry-ticket-details">
        <div><span>Cinema</span><strong>${escapeHtml(ticket.cinemaName || "Mythic Cinema")}</strong></div>
        <div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(ticket.showDate, ticket.showtime, state.language) || t("invalidShowtimeData"))}</strong></div>
        <div><span>Seat${ticket.seats.length === 1 ? "" : "s"}</span><strong>${escapeHtml(ticket.seats.join(", "))}</strong></div>
      </div>
      <div class="entry-ticket-code"><div><span>Ticket code</span><strong>${escapeHtml(ticket.code)}</strong><small>${escapeHtml(statusMessage)}</small></div><img src="${escapeHtml(window.QRCode.toDataUrl(ticketPageUrl(ticket.code)))}" alt="QR code to open ticket ${escapeHtml(ticket.code)}"></div>
    </article>
    <p class="table-subtext">${window.CinemaAPI.demoMode ? "Demo tickets are stored in this browser. For another device to verify a ticket, use the connected backend." : "This ticket is shown to its owner or an administrator."}</p>
    <a class="button ghost" href="${state.user?.role === "admin" ? "#/admin/scanner" : "#/profile"}">${state.user?.role === "admin" ? "Open ticket scanner" : "My profile"}</a>
  </div>`;
}

async function ticketRoute(code) {
  if (window.CinemaAPI.demoMode) {
    refreshDemoBookings();
    const booking = state.bookings.find(item => item.code === code &&
      ["Ticket Issued", "Ticket Used"].includes(item.status));
    if (!booking) {
      app.innerHTML = `<div class="page"><div class="empty-state"><h3>Ticket not found</h3><p>This demo ticket is not saved in this browser.</p><a class="button primary" href="#/profile">Go to profile</a></div></div>`;
      return;
    }
    const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
    const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
    renderTicketLookup({
      code: booking.code,
      status: booking.status,
      movieTitle: movie?.title,
      cinemaName: cinema?.name || booking.cinemaId,
      showDate: booking.date,
      showtime: booking.time,
      seats: booking.seats
    }, "Show this ticket at the cinema entrance.");
    return;
  }

  if (!state.user) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Sign in to view this ticket</h3><p>Use the ticket owner's account, or sign in as an administrator to verify entry.</p><button class="button primary" id="ticketLogin" type="button">Log in</button></div></div>`;
    document.getElementById("ticketLogin").addEventListener("click", () => openAuth("login"));
    return;
  }

  if (state.user.role === "admin") {
    const ticket = await api(`/api/admin/tickets/${encodeURIComponent(code)}`);
    renderTicketLookup({
      code: ticket.code,
      status: ticket.status,
      movieTitle: ticket.movieTitle,
      cinemaName: ticket.cinemaName,
      showDate: ticket.showDate,
      showtime: ticket.showtime,
      seats: ticket.seats
    }, "Ticket checked by an administrator.");
    return;
  }

  const tickets = await api("/api/tickets");
  const ticket = tickets.find(item => item.booking?.code === code);
  if (!ticket) {
    app.innerHTML = `<div class="page"><div class="empty-state"><h3>Ticket not found</h3><p>This ticket is not available in the signed-in account.</p><a class="button primary" href="#/profile">Go to profile</a></div></div>`;
    return;
  }
  renderTicketLookup({
    code: ticket.booking.code,
    status: ticket.status || "Ticket Issued",
    movieTitle: ticket.movie?.title,
    cinemaName: ticket.cinema?.name,
    showDate: ticket.booking.date,
    showtime: ticket.booking.time,
    seats: ticket.booking.seats
  }, "Show this ticket at the cinema entrance.");
}

function renderProfileBookingDetails(booking) {
  const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
  const cinema = getCinemaBranches().find(item => item.id === booking.cinemaId);
  return `<div class="profile-booking-modal">
    <div class="eyebrow">Booking details</div>
    <h2>${escapeHtml(movie?.title || "Movie")}</h2>
    <div class="profile-booking-detail-list">
      <div><span>Booking code</span><strong>${escapeHtml(booking.code)}</strong></div>
      <div><span>Cinema</span><strong>${escapeHtml(cinema?.name || booking.cinemaId || "Mythic Cinema")}</strong></div>
      <div><span>Date and time</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
      <div><span>Seats</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
      <div><span>Total</span><strong>$${Number(booking.total).toFixed(2)}</strong></div>
      <div><span>Customer</span><strong>${escapeHtml(booking.customerName || "")}</strong></div>
      <div><span>Phone</span><strong>${escapeHtml(booking.phone || "")}</strong></div>
      <div><span>Status</span><strong>${escapeHtml(bookingDisplayStatus(booking))}</strong></div>
    </div>
    ${booking.status === "Pending Payment" ? `<p class="table-subtext">No payment receipt has been submitted. You can update your contact details or cancel this booking.</p>` : ""}
  </div>`;
}

async function profileRoute() {
  if (!(await requireAuth())) return;
  await loadPersonalData();
  let tickets = [];
  if (!window.CinemaAPI.demoMode) tickets = await api("/api/tickets").catch(() => []);
  const myBookings = state.bookings.filter(booking => String(booking.userId) === String(state.user.id) && booking.status !== "cancelled");
  const demoTickets = myBookings.filter(booking => ["Ticket Issued", "Ticket Used"].includes(booking.status));
  const ticketCount = window.CinemaAPI.demoMode ? demoTickets.length : tickets.length;
  app.innerHTML = `<div class="page">
    <div class="section-heading"><div><div class="eyebrow">Account</div><h2 style="font-size:32px;margin-top:8px">My profile</h2></div></div>
    <div class="profile-grid">
      <aside class="panel profile-card"><div class="avatar">${escapeHtml(state.user.name.charAt(0).toUpperCase())}</div><h3>${escapeHtml(state.user.name)}</h3><p style="color:var(--muted);font-size:13px">${escapeHtml(state.user.email)}</p><span style="display:inline-block;padding:5px 9px;border-radius:20px;background:${state.user.role === "admin" ? "var(--gold)" : "var(--card)"};color:${state.user.role === "admin" ? "#111" : "var(--muted)"};font-size:11px;font-weight:800">${state.user.role === "admin" ? "ADMIN" : "USER"}</span><div class="profile-stats"><div><strong>${state.watchlist.length}</strong><span>Saved</span></div><div><strong>${myBookings.length}</strong><span>Bookings</span></div><div><strong>${ticketCount}</strong><span>Tickets</span></div></div>${state.user.role === "admin" ? '<a class="button primary full" style="margin-top:16px" href="#/admin">Open Admin Dashboard</a>' : ""}<button class="button ghost full" style="margin-top:16px" id="logoutButton">Log out</button></aside>
      <section class="panel">
        <h3>My bookings</h3>
        ${myBookings.length ? myBookings.map(booking => {
          const movie = state.movies.find(item => Number(item.id) === Number(booking.movieId));
          const displayStatus = bookingDisplayStatus(booking);
          const statusClass = ["Payment Rejected", "Booking Expired", "Ticket Expired"].includes(displayStatus) ? "danger-tag" : ["Ticket Issued","Payment Confirmed","Ticket Used"].includes(displayStatus) ? "success-tag" : "pending-tag";
          const canManage = booking.status === "Pending Payment" && !booking.screenshot;
          const escapedCode = escapeHtml(booking.code);
          return `<div class="showtime-row profile-booking-row" style="margin-bottom:8px"><div><strong>${escapeHtml(movie?.title || "Movie")}</strong><span>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</span></div><strong>${escapeHtml(booking.seats.join(", "))}</strong><strong>$${Number(booking.total).toFixed(2)}</strong><div class="profile-booking-status"><span>${escapedCode}</span><span class="status-tag ${statusClass}" style="display:inline-block;margin-top:6px">${escapeHtml(displayStatus)}</span>${booking.rejectionReason ? `<small class="table-subtext">Reason: ${escapeHtml(booking.rejectionReason)}</small>` : ""}</div><div class="profile-booking-actions"><button class="button ghost" type="button" data-view-profile-booking="${escapedCode}">View</button>${canManage ? `<a class="button primary" href="#/payment/${escapeHtml(encodeURIComponent(booking.code))}">Pay now</a><button class="button ghost" type="button" data-edit-profile-booking="${escapedCode}">Edit</button><button class="button ghost" type="button" data-cancel-profile-booking="${escapedCode}">Cancel</button>` : ""}</div></div>`;
        }).join("") : `<div class="empty-state"><h3>No bookings yet</h3><p><a class="button primary" href="#/showtimes">Find a showtime</a></p></div>`}
        <div class="resale-section-heading" style="margin-top:24px"><h3>My tickets</h3><a class="button ghost" href="#/resale/sell">Sell an eligible ticket</a></div>
        ${window.CinemaAPI.demoMode ? demoTickets.length ? `<div class="ticket-grid">${demoTickets.map(renderDemoTicketCard).join("")}</div>` : `<div class="empty-state"><h3>No tickets yet</h3><p>Your ticket will appear here after an administrator verifies your payment.</p></div>` : tickets.length ? `<div class="ticket-grid">${tickets.map(ticket => {
          const booking = ticket.booking;
          const ticketStatus = ShowtimeDateTime.getEntryTicketStatus(ticket.status || "Ticket Issued", booking.date, booking.time);
          const ticketStatusMessage = ticketStatus.className === "expired"
            ? "This ticket expired after its showtime."
            : ticketStatus.isValid ? "Your ticket is verified by Mythic Cinema." : ticketStatus.label;
          return `<article class="digital-ticket entry-ticket">
            <header class="entry-ticket-header"><div class="entry-ticket-brand"><img src="assets/images/mythic-cinema-logo.svg" alt="Mythic Cinema logo"><span>Mythic Cinema<small>Entry ticket</small></span></div><span class="demo-ticket-status ${ticketStatus.className}">${ticketStatus.label}</span></header>
            <h3 class="entry-ticket-title">${escapeHtml(ticket.movie?.title || "Movie")}</h3>
            <div class="entry-ticket-details">
              <div><span>Cinema</span><strong>${escapeHtml(ticket.cinema?.name || "")}</strong></div>
              <div><span>Showtime</span><strong>${escapeHtml(ShowtimeDateTime.formatShowtimeDateTime(booking.date, booking.time, state.language) || t("invalidShowtimeData"))}</strong></div>
              <div><span>Seat${booking.seats.length === 1 ? "" : "s"}</span><strong>${escapeHtml(booking.seats.join(", "))}</strong></div>
            </div>
            <div class="entry-ticket-code"><div><span>Ticket code</span><strong>${escapeHtml(booking.code)}</strong><small>Scan to open this ticket on Mythic Cinema.</small></div><img src="${escapeHtml(window.QRCode.toDataUrl(ticketPageUrl(booking.code)))}" alt="QR code to open ticket ${escapeHtml(booking.code)}"></div>
            <footer class="entry-ticket-footer"><span>${escapeHtml(ticketStatusMessage)}</span><button class="button ghost" type="button" data-ticket-pdf="${escapeHtml(ticket.id)}">Download PDF</button><button class="button ghost" type="button" data-print-ticket>Print</button></footer>
          </article>`;
        }).join("")}</div>` : `<div class="empty-state"><h3>No verified tickets yet</h3><p>Tickets appear here after an administrator confirms your payment.</p></div>`}
      </section>
    </div>
  </div>`;
  document.querySelectorAll("[data-view-profile-booking]").forEach(button => button.addEventListener("click", () => {
    const booking = myBookings.find(item => item.code === button.dataset.viewProfileBooking);
    if (booking) openModal(renderProfileBookingDetails(booking));
  }));
  document.querySelectorAll("[data-edit-profile-booking]").forEach(button => button.addEventListener("click", () => {
    const booking = myBookings.find(item => item.code === button.dataset.editProfileBooking);
    if (!booking) return;
    openModal(`<div class="eyebrow">Unpaid booking</div><h2>Update contact details</h2><p class="table-subtext">You can edit your name and phone before submitting a payment receipt.</p><form id="editProfileBookingForm"><div class="form-field"><label for="editProfileBookingName">Name</label><input id="editProfileBookingName" name="customerName" value="${escapeHtml(booking.customerName || "")}" minlength="2" required></div><div class="form-field"><label for="editProfileBookingPhone">Phone</label><input id="editProfileBookingPhone" name="phone" type="tel" value="${escapeHtml(booking.phone || "")}" minlength="6" required></div><button class="button primary full" type="submit">Save changes</button></form>`);
    document.getElementById("editProfileBookingForm").addEventListener("submit", async event => {
      event.preventDefault();
      const submitButton = event.currentTarget.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      try {
        await api(`/api/bookings/${encodeURIComponent(booking.code)}`, {
          method: "PATCH",
          body: JSON.stringify({
            customerName: document.getElementById("editProfileBookingName").value,
            phone: document.getElementById("editProfileBookingPhone").value
          })
        });
        closeModal();
        toast("Booking contact details updated.");
        await profileRoute();
      } catch (error) {
        toast(error.message, "error");
        submitButton.disabled = false;
      }
    });
  }));
  document.querySelectorAll("[data-cancel-profile-booking]").forEach(button => button.addEventListener("click", async () => {
    const booking = myBookings.find(item => item.code === button.dataset.cancelProfileBooking);
    if (!booking || !window.confirm("Cancel this unpaid booking? Its seats will be released.")) return;
    button.disabled = true;
    try {
      await api(`/api/bookings/${encodeURIComponent(booking.code)}`, { method: "DELETE" });
      toast("Booking cancelled. Its seats are now available.");
      await profileRoute();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  }));
  document.querySelectorAll("[data-print-ticket]").forEach(button => button.addEventListener("click", () => {
    const ticket = button.closest(".digital-ticket");
    if (!ticket) return;
    const printTicket = ticket.cloneNode(true);
    printTicket.classList.add("ticket-print-target");
    document.body.classList.add("ticket-printing");
    document.body.append(printTicket);
    window.addEventListener("afterprint", () => {
      printTicket.remove();
      document.body.classList.remove("ticket-printing");
    }, { once: true });
    window.print();
  }));
  if (!window.CinemaAPI.demoMode) {
    document.querySelectorAll("[data-ticket-pdf]").forEach(button => button.addEventListener("click", async () => {
      try {
        const response = await fetch(`/api/tickets/${encodeURIComponent(button.dataset.ticketPdf)}/pdf`, {
          headers: { Authorization: `Bearer ${state.token}` }
        });
        if (!response.ok) throw new Error("Could not download the ticket.");
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${button.dataset.ticketPdf}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      } catch (error) { toast(error.message, "error"); }
    }));
  }
  document.getElementById("logoutButton").addEventListener("click", () => {
    state.user = null; state.token = ""; state.watchlist = []; state.bookings = [];
    localStorage.removeItem("cw_user"); localStorage.removeItem("cw_token"); setUserUI(); location.hash = "#/";
  });
}

async function feedbackRoute() {
  openModal(`<h2>Website feedback</h2><div class="form-field"><label>Name</label><input id="feedbackName" placeholder="Optional"></div><div class="form-field"><label>Email</label><input id="feedbackEmail" type="email" placeholder="Optional"></div><div class="form-field"><label>Message</label><textarea id="feedbackMessage" class="form-control" style="width:100%" placeholder="Tell us what you think..."></textarea></div><button class="button primary full" id="submitFeedback">Send feedback</button>`);
  document.getElementById("submitFeedback").addEventListener("click", async () => {
    try {
      await api("/api/feedback", { method: "POST", body: JSON.stringify({ name: document.getElementById("feedbackName").value, email: document.getElementById("feedbackEmail").value, message: document.getElementById("feedbackMessage").value }) });
      closeModal(); toast("Thank you for your feedback!");
    } catch (error) { toast(error.message, "error"); }
  });
}

function aboutRoute() {
  const about = state.siteSettings.about;
  app.innerHTML = `<div class="page about-page">
    <header class="about-hero panel"><div class="eyebrow">Our story</div><h1>${escapeHtml(state.siteSettings.siteName)}</h1><p>${escapeHtml(about.introduction)}</p><span class="school-project-badge">Fictional school-project brand</span></header>
    <div class="about-content-grid">
      <section class="panel"><div class="eyebrow">How it began</div><h2>Our Story</h2><p>${escapeHtml(about.story)}</p></section>
      <section class="panel"><div class="eyebrow">What guides us</div><h2>Our Mission</h2><p>${escapeHtml(about.mission)}</p></section>
      <section class="panel"><div class="eyebrow">What we imagine</div><h2>Our Vision</h2><p>${escapeHtml(about.vision)}</p></section>
    </div>
    <section class="panel about-experiences"><div class="eyebrow">Designed for every movie fan</div><h2>Our Cinema Experiences</h2><p class="about-disclaimer">These are proposed or simulated school-project concepts. The formats below are not claims of certified facilities.</p><div class="experience-grid">
      ${about.experiences.split(/\r?\n/).filter(Boolean).map(line => {
        const [title, ...description] = line.split("—");
        return `<article><span class="experience-mark">✦</span><h3>${escapeHtml(title.trim())}</h3><p>${escapeHtml(description.join("—").trim())}</p></article>`;
      }).join("")}
    </div></section>
    <section class="about-locations"><div class="section-heading"><div><div class="eyebrow">Imagined locations</div><h2>Our Locations</h2></div></div><div class="cinema-grid">
      ${state.siteSettings.branches.map((branch, index) => `<article class="cinema-card"><div class="cinema-visual" ${branch.image ? `style="background-image:linear-gradient(0deg,rgba(16,13,14,.7),rgba(16,13,14,.2)),url('${escapeHtml(branch.image)}');background-size:cover"` : ""}>MC ${index + 1}</div><div class="cinema-card-body"><h3>${escapeHtml(branch.name)}</h3><div class="cinema-location">${escapeHtml(branch.location)}</div><p>${escapeHtml(branch.description)}</p><p><strong>Address:</strong> ${escapeHtml(branch.address)}</p><p><strong>Contact:</strong> ${escapeHtml(branch.contact)}</p><p><strong>Hours:</strong> ${escapeHtml(branch.hours)}</p><p><strong>Screens:</strong> ${branch.screens} · ${escapeHtml(branch.rooms.join(", "))}</p></div></article>`).join("")}
    </div></section>
    <p class="about-disclaimer">Mythic Cinema is a student-developed school project. Company information, locations, analytics, cinema facilities, and contact details are fictional and provided for demonstration purposes only.</p>
  </div>`;
}

function informationRoute(section) {
  const pages = {
    offers: {
      eyebrow: "Offers",
      title: "Current Offers",
      paragraphs: ["There are no active promotions in this school-project demo.", "Any future offers shown here would be sample content and would not represent a real cinema promotion."]
    },
    privacy: {
      eyebrow: "Privacy information",
      title: "Privacy Policy",
      paragraphs: ["Mythic Cinema is a student-developed demonstration, not an operating cinema service. Please do not submit real payment details or sensitive personal information.", "The Live Server demo stores preferences and sample account data in your browser. The optional Express demo stores account and booking records in a local JSON file and payment screenshots in a local uploads folder. These stores are intended for local project testing."]
    },
    terms: {
      eyebrow: "Project information",
      title: "Terms and Conditions",
      paragraphs: ["This website is provided for school-project demonstration only. Branches, contact information, facilities, offers, and analytics may be fictional or simulated.", "Bookings, payment verification, and e-tickets shown in this project are not valid for entry to a real cinema and do not process real payments."]
    }
  };
  const page = pages[section];
  if (!page) return;
  app.innerHTML = `<div class="page about-page"><section class="about-hero panel"><div class="eyebrow">${escapeHtml(page.eyebrow)}</div><h1>${escapeHtml(page.title)}</h1>${page.paragraphs.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join("")}</section></div>`;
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
  document.getElementById("navLinks").classList.remove("open");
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
    if (window.CinemaAPI.liveServerBackend && error.message.startsWith("Cannot connect to the Express backend.")) {
      window.CinemaAPI.demoMode = true;
      window.CinemaAPI.liveServerBackend = false;
      window.CinemaAPI.baseUrl = "";
      state.movies = window.CinemaDemoData.movies;
      state.siteSettings = initialSiteSettings;
      siteSettingsLoaded = true;
      const demoUrl = new URL(window.location.href);
      demoUrl.searchParams.delete("backend");
      window.history.replaceState(null, "", demoUrl.href);
      await route();
      toast("Express is offline. Showing local browser demo; backend resale data is not copied.", "error");
      return;
    }
    app.innerHTML = `<div class="page"><div class="empty-state"><div class="empty-icon">!</div><h3>Could not load this page</h3><p>${escapeHtml(error.message)}</p><button class="button primary" onclick="location.reload()">Try again</button></div></div>`;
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

window.addEventListener("hashchange", route);
setUserUI();
setTheme(state.theme);
applyLanguage();
route();
