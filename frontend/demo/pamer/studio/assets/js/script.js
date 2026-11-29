document.addEventListener("DOMContentLoaded", () => {
  const navbar = document.getElementById("navbar");
  const navToggle = document.getElementById("navToggle");
  const navMenu = document.getElementById("navMenu");
  const navLinks = document.querySelectorAll(".nav-link");

  const handleScroll = () => {
    if (navbar) navbar.classList.toggle("scrolled", window.scrollY > 40);
  };
  window.addEventListener("scroll", handleScroll, { passive: true });
  handleScroll();

  const closeMenu = () => {
    if (!navToggle || !navMenu) return;
    navToggle.classList.remove("active");
    navMenu.classList.remove("active");
    document.body.style.overflow = "";
  };

  if (navToggle && navMenu) {
    navToggle.addEventListener("click", () => {
      navToggle.classList.toggle("active");
      navMenu.classList.toggle("active");
      document.body.style.overflow = navMenu.classList.contains("active") ? "hidden" : "";
    });
    navLinks.forEach((link) => link.addEventListener("click", closeMenu));
  }

  const setActiveLink = () => {
    const sections = document.querySelectorAll("section[id]");
    let current = "";
    const pos = window.scrollY + (navbar ? navbar.offsetHeight + 20 : 80);
    sections.forEach((section) => {
      if (pos >= section.offsetTop && pos < section.offsetTop + section.offsetHeight) {
        current = section.id;
      }
    });
    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === "#" + current);
    });
  };
  window.addEventListener("scroll", setActiveLink, { passive: true });
  setActiveLink();

  const observer = new IntersectionObserver(
    (entries, self) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          self.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll(".fade-in").forEach((node) => observer.observe(node));
});
