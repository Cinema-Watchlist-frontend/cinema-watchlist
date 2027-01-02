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
