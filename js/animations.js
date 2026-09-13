/* ==========================================================================
   Animations & Micro-interactions - FashionTravelAI
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initNavbarScroll();
  initScrollReveal();
  initHeroCardTilt();
  initAmbientFollower();
});

/**
 * Navbar Glass Intensify on Scroll
 */
function initNavbarScroll() {
  const navbar = document.querySelector('.nav-header');
  if (!navbar) return;

  const handleScroll = () => {
    if (window.scrollY > 30) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  };

  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
}

/**
 * Scroll Reveal using Intersection Observer
 */
function initScrollReveal() {
  const revealElements = document.querySelectorAll('.reveal-on-scroll');
  if (!revealElements.length) return;

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    {
      root: null,
      threshold: 0.12,
      rootMargin: '0px 0px -40px 0px'
    }
  );

  revealElements.forEach((el) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(24px)';
    el.style.transition = 'opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1)';
    revealObserver.observe(el);
  });
}

// Global class for revealed state
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  .revealed {
    opacity: 1 !important;
    transform: translateY(0) !important;
  }
`;
document.head.appendChild(styleSheet);

/**
 * 3D Mouse Parallax Tilt for Hero Showcase Card
 */
function initHeroCardTilt() {
  const cardContainer = document.querySelector('.hero-card-container');
  if (!cardContainer || window.innerWidth < 1024) return;

  const wrapper = document.querySelector('.hero-visual-wrapper');
  if (!wrapper) return;

  let bounds;

  function rotateToMouse(e) {
    if (!bounds) bounds = wrapper.getBoundingClientRect();
    const mouseX = e.clientX;
    const mouseY = e.clientY;
    const leftX = mouseX - bounds.x;
    const topY = mouseY - bounds.y;
    const center = {
      x: leftX - bounds.width / 2,
      y: topY - bounds.height / 2
    };

    const distance = Math.sqrt(center.x ** 2 + center.y ** 2);

    cardContainer.style.transform = `
      rotate3d(
        ${-center.y / 100},
        ${center.x / 100},
        0,
        ${Math.log(distance) * 1.5}deg
      )
    `;
  }

  wrapper.addEventListener('mouseenter', () => {
    bounds = wrapper.getBoundingClientRect();
    document.addEventListener('mousemove', rotateToMouse);
  });

  wrapper.addEventListener('mouseleave', () => {
    document.removeEventListener('mousemove', rotateToMouse);
    cardContainer.style.transform = 'rotate3d(0, 0, 0, 0deg)';
    cardContainer.style.transition = 'transform 0.5s ease';
  });

  wrapper.addEventListener('mouseenter', () => {
    cardContainer.style.transition = 'transform 0.1s ease-out';
  });
}

/**
 * Subtle Ambient Glow follows mouse movement
 */
function initAmbientFollower() {
  const orb1 = document.querySelector('.glow-orb-1');
  if (!orb1 || window.innerWidth < 768) return;

  let targetX = 0;
  let currentX = 0;

  window.addEventListener('mousemove', (e) => {
    targetX = (e.clientX - window.innerWidth / 2) * 0.08;
  }, { passive: true });

  function render() {
    currentX += (targetX - currentX) * 0.05;
    if (orb1) {
      orb1.style.transform = `translateX(calc(-50% + ${currentX}px))`;
    }
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}
