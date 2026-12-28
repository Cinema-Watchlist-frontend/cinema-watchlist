window.Navbar = {
  setActive: route => document.querySelectorAll(".nav-links a").forEach(link => {
    link.classList.toggle("active", link.dataset.route === route);
  })
};
