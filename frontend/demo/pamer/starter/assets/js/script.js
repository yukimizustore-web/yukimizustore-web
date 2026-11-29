/* ========================================
   BREW HAVEN CAFE — STARTER PACKAGE
   Vanilla JavaScript
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
  
  // Elements
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  const navLinks = document.querySelectorAll('.nav-link');
  const fadeElements = document.querySelectorAll('.fade-in');
  const faqItems = document.querySelectorAll('.faq-item');
  const contactForm = document.getElementById('contactForm');
  
  // 1. Navbar scroll effect
  function handleScroll() {
    if (window.scrollY > 50) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  }
  
  window.addEventListener('scroll', handleScroll);
  handleScroll(); // Check on load
  
  // 2. Mobile menu toggle
  navToggle.addEventListener('click', () => {
    navToggle.classList.toggle('active');
    navMenu.classList.toggle('active');
    document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
  });
  
  // Close mobile menu when clicking a link
  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      navToggle.classList.remove('active');
      navMenu.classList.remove('active');
      document.body.style.overflow = '';
    });
  });
  
  // 3. Active nav link on scroll
  const sections = document.querySelectorAll('section[id]');
  
  function setActiveLink() {
    let current = '';
    const scrollPos = window.scrollY + 100;
    
    sections.forEach(section => {
      const sectionTop = section.offsetTop;
      const sectionHeight = section.offsetHeight;
      if (scrollPos >= sectionTop && scrollPos < sectionTop + sectionHeight) {
        current = section.getAttribute('id');
      }
    });
    
    navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === `#${current}`) {
        link.classList.add('active');
      }
    });
  }
  
  window.addEventListener('scroll', setActiveLink);
  
  // 4. Fade in on scroll (IntersectionObserver)
  const observerOptions = {
    root: null,
    rootMargin: '0px',
    threshold: 0.1
  };
  
  const fadeObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target); // Only animate once
      }
    });
  }, observerOptions);
  
  fadeElements.forEach(el => fadeObserver.observe(el));
  
  // 5. FAQ Accordion
  faqItems.forEach(item => {
    const question = item.querySelector('.faq-question');
    
    question.addEventListener('click', () => {
      const isActive = item.classList.contains('active');
      
      // Close all other items
      faqItems.forEach(otherItem => {
        if (otherItem !== item) {
          otherItem.classList.remove('active');
          otherItem.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
        }
      });
      
      // Toggle current item
      item.classList.toggle('active');
      question.setAttribute('aria-expanded', !isActive);
    });
  });
  
  // 6. Contact form handling
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const nama = contactForm.querySelector('#nama').value.trim();
      const email = contactForm.querySelector('#email').value.trim();
      const pesan = contactForm.querySelector('#pesan').value.trim();
      
      if (!nama || !email || !pesan) {
        showFormMessage('Mohon lengkapi semua field ya.', 'error');
        return;
      }
      
      // Simulate sending
      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const originalText = submitBtn.textContent;
      submitBtn.textContent = 'Mengirim...';
      submitBtn.disabled = true;
      
      setTimeout(() => {
        showFormMessage(`Terima kasih, ${nama}! Pesan kamu sudah kami terima. Kami akan balas secepatnya.`, 'success');
        contactForm.reset();
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      }, 1200);
    });
  }
  
  function showFormMessage(text, type) {
    // Remove existing message
    const existing = contactForm.querySelector('.form-message');
    if (existing) existing.remove();
    
    const msg = document.createElement('div');
    msg.className = `form-message form-message--${type}`;
    msg.textContent = text;
    msg.style.cssText = `
      padding: 12px 16px;
      border-radius: 8px;
      margin-top: 16px;
      font-size: 0.9rem;
      font-weight: 500;
      animation: fadeIn 0.3s ease;
      ${type === 'success' 
        ? 'background-color: #e8f5e9; color: #2e7d32; border: 1px solid #a5d6a7;' 
        : 'background-color: #ffebee; color: #c62828; border: 1px solid #ef9a9a;'}
    `;
    
    contactForm.appendChild(msg);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      if (msg.parentNode) msg.remove();
    }, 5000);
  }
  
  // 7. Smooth scroll polyfill for older browsers (already handled by CSS, but just in case)
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const href = this.getAttribute('href');
      if (href === '#') return;
      
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        const offset = navbar.offsetHeight;
        const targetPos = target.getBoundingClientRect().top + window.pageYOffset - offset;
        
        window.scrollTo({
          top: targetPos,
          behavior: 'smooth'
        });
      }
    });
  });
  
  // 8. Add simple keyframe animation for form message via JS (to avoid extra CSS)
  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;
  document.head.appendChild(style);
  
});

function updateOpenStatus() {
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay(); // 0 = Minggu
  let isOpen = false;
  
  if (day >= 1 && day <= 5) { // Senin-Jumat
    isOpen = hour >= 7 && hour < 22;
  } else { // Sabtu-Minggu
    isOpen = hour >= 8 && hour < 23;
  }
  
  const badge = document.getElementById('openStatus');
  if (badge) {
    badge.textContent = isOpen ? '🔴 Buka Sekarang' : '⚫ Tutup';
    badge.style.backgroundColor = isOpen ? '#e8f5e9' : '#ffebee';
    badge.style.color = isOpen ? '#2e7d32' : '#c62828';
  }
}
updateOpenStatus();