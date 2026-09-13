/* ==========================================================================
   Main Application Logic - FashionTravelAI
   ========================================================================== */

// Capsule Showcase Interactive Data
const DESTINATIONS_DATA = {
  amalfi: {
    name: "Amalfi Coast, Italy",
    duration: "5 Days · Coastal & Fine Dining",
    weather: "24°C · Mediterranean Sun & Breeze",
    weight: "5.8 kg · Carry-On Approved",
    garments: [
      { name: "Tailored Linen Blazer", category: "Outerwear · Oatmeal", img: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=300&auto=format&fit=crop&q=80" },
      { name: "Silk Midi Slip Dress", category: "Dress · Champagne Gold", img: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=300&auto=format&fit=crop&q=80" },
      { name: "Wide-Leg Linen Trousers", category: "Bottom · Crisp Ivory", img: "https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=300&auto=format&fit=crop&q=80" },
      { name: "Ribbed Silk-Knit Tank", category: "Top · Terracotta", img: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=300&auto=format&fit=crop&q=80" },
      { name: "Relaxed Poplin Shirt", category: "Top / Layer · Sky Blue", img: "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300&auto=format&fit=crop&q=80" },
      { name: "Woven Leather Slides", category: "Footwear · Saddle Tan", img: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=300&auto=format&fit=crop&q=80" },
      { name: "Structured Straw Tote", category: "Accessory · Natural Raffia", img: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=300&auto=format&fit=crop&q=80" }
    ],
    outfits: [
      {
        title: "Cliffside Spritz & Lunch",
        tag: "Day Look · Casual Luxury",
        recipe: "Relaxed Poplin Shirt + Wide-Leg Linen Trousers + Woven Slides + Straw Tote",
        img: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&auto=format&fit=crop&q=80"
      },
      {
        title: "Sunset Yacht & Candlelight",
        tag: "Evening Look · Effortless Chic",
        recipe: "Silk Slip Dress + Tailored Linen Blazer (shoulders) + Minimalist Jewelry + Slides",
        img: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&auto=format&fit=crop&q=80"
      }
    ]
  },
  tokyo: {
    name: "Tokyo, Japan",
    duration: "7 Days · Urban Exploration & Dining",
    weather: "17°C · Crisp City Air & Light Mist",
    weight: "6.2 kg · Carry-On Approved",
    garments: [
      { name: "Minimalist Trench Coat", category: "Outerwear · Matte Black", img: "https://images.unsplash.com/photo-1539533018447-63fcce2678e3?w=300&auto=format&fit=crop&q=80" },
      { name: "Cashmere Mock-Neck Knit", category: "Knitwear · Charcoal", img: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=300&auto=format&fit=crop&q=80" },
      { name: "Pleated Wool Trousers", category: "Bottom · Deep Slate", img: "https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=300&auto=format&fit=crop&q=80" },
      { name: "Crisp Architectural Shirt", category: "Top · Pure White", img: "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300&auto=format&fit=crop&q=80" },
      { name: "Modular Tech Layer", category: "Mid-Layer · Midnight Ink", img: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=300&auto=format&fit=crop&q=80" },
      { name: "Polished Leather Loafers", category: "Footwear · Polished Onyx", img: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=300&auto=format&fit=crop&q=80" },
      { name: "Sleek Crossbody Pouch", category: "Accessory · Matte Leather", img: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=300&auto=format&fit=crop&q=80" }
    ],
    outfits: [
      {
        title: "Ginza Galleries & Architecture",
        tag: "Day Look · Tailored Modern",
        recipe: "Cashmere Mock-Neck + Pleated Wool Trousers + Minimalist Trench + Loafers",
        img: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&auto=format&fit=crop&q=80"
      },
      {
        title: "Omotesando Omakase Dinner",
        tag: "Evening Look · Sculptural Sophistication",
        recipe: "Architectural Shirt + Modular Tech Layer + Pleated Wool Trousers + Onyx Loafers",
        img: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=600&auto=format&fit=crop&q=80"
      }
    ]
  },
  stmoritz: {
    name: "St. Moritz, Switzerland",
    duration: "4 Days · Alpine Luxury & Après-Ski",
    weather: "-2°C · Snow & Crisp Mountain Sun",
    weight: "6.9 kg · Carry-On Approved",
    garments: [
      { name: "Tailored Shearling Coat", category: "Outerwear · Rich Camel", img: "https://images.unsplash.com/photo-1544441893-675973e31985?w=300&auto=format&fit=crop&q=80" },
      { name: "Chunky Cable Cashmere", category: "Knitwear · Winter Cream", img: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=300&auto=format&fit=crop&q=80" },
      { name: "Thermal Wool Trousers", category: "Bottom · Espresso Brown", img: "https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=300&auto=format&fit=crop&q=80" },
      { name: "Merino Base Turtleneck", category: "Layer · Charcoal Grey", img: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=300&auto=format&fit=crop&q=80" },
      { name: "Cashmere Blanket Scarf", category: "Accessory · Oat Plaid", img: "https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?w=300&auto=format&fit=crop&q=80" },
      { name: "Waterproof Chelsea Boots", category: "Footwear · Waxed Calfskin", img: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=300&auto=format&fit=crop&q=80" },
      { name: "Ribbed Alpaca Beanie", category: "Accessory · Ecru", img: "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?w=300&auto=format&fit=crop&q=80" }
    ],
    outfits: [
      {
        title: "Engadin Lake Alpine Walk",
        tag: "Day Look · Weather-Shielding Warmth",
        recipe: "Merino Base + Chunky Cable Cashmere + Thermal Trousers + Chelsea Boots + Beanie",
        img: "https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?w=600&auto=format&fit=crop&q=80"
      },
      {
        title: "Fireside Palace Après-Ski",
        tag: "Evening Look · Alpine Velvet & Warmth",
        recipe: "Chunky Cable Knit + Blanket Scarf Drape + Thermal Wool Trousers + Chelsea Boots",
        img: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=600&auto=format&fit=crop&q=80"
      }
    ]
  }
};

document.addEventListener('DOMContentLoaded', () => {
  initCapsuleSwitcher();
  initMobileDrawer();
  initPlanningModal();
  initSmoothAnchorScroll();
});

/**
 * Interactive Capsule Switcher
 */
function initCapsuleSwitcher() {
  const destButtons = document.querySelectorAll('.dest-btn');
  const garmentsContainer = document.getElementById('garmentsList');
  const outfitsContainer = document.getElementById('outfitsMatrix');
  const currentDestTitle = document.getElementById('capsuleDestTitle');
  const currentDestWeather = document.getElementById('capsuleDestWeather');
  const currentDestWeight = document.getElementById('capsuleDestWeight');

  if (!destButtons.length || !garmentsContainer || !outfitsContainer) return;

  function renderDestination(destKey) {
    const data = DESTINATIONS_DATA[destKey];
    if (!data) return;

    // Fade out
    garmentsContainer.style.opacity = '0';
    outfitsContainer.style.opacity = '0';
    garmentsContainer.style.transform = 'translateY(10px)';
    outfitsContainer.style.transform = 'translateY(10px)';

    setTimeout(() => {
      // Update Meta
      if (currentDestTitle) currentDestTitle.textContent = `${data.name} · ${data.duration}`;
      if (currentDestWeather) currentDestWeather.textContent = data.weather;
      if (currentDestWeight) currentDestWeight.textContent = data.weight;

      // Update Garments
      garmentsContainer.innerHTML = data.garments.map(item => `
        <div class="garment-card">
          <img src="${item.img}" alt="${item.name}" class="garment-thumb" loading="lazy">
          <div>
            <div class="garment-name">${item.name}</div>
            <div class="garment-category">${item.category}</div>
          </div>
        </div>
      `).join('');

      // Update Outfits
      outfitsContainer.innerHTML = data.outfits.map(outfit => `
        <div class="outfit-card">
          <div class="outfit-img-wrap">
            <img src="${outfit.img}" alt="${outfit.title}" class="outfit-img" loading="lazy">
            <span class="outfit-pill">${outfit.tag}</span>
          </div>
          <div class="outfit-info">
            <h4 class="outfit-title">${outfit.title}</h4>
            <p class="outfit-recipe">${outfit.recipe}</p>
          </div>
        </div>
      `).join('');

      // Fade In
      garmentsContainer.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      outfitsContainer.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      garmentsContainer.style.opacity = '1';
      outfitsContainer.style.opacity = '1';
      garmentsContainer.style.transform = 'translateY(0)';
      outfitsContainer.style.transform = 'translateY(0)';
    }, 200);
  }

  destButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      destButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const destKey = btn.getAttribute('data-dest');
      renderDestination(destKey);
    });
  });

  // Initial load
  renderDestination('amalfi');
}

/**
 * Mobile Drawer Menu
 */
function initMobileDrawer() {
  const toggleBtn = document.querySelector('.mobile-toggle');
  const drawer = document.querySelector('.mobile-drawer');
  const backdrop = document.querySelector('.drawer-backdrop');
  const closeBtn = document.querySelector('.drawer-close');
  const drawerLinks = document.querySelectorAll('.drawer-link, .drawer-cta');

  if (!toggleBtn || !drawer || !backdrop) return;

  function openDrawer() {
    drawer.classList.add('active');
    backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    drawer.classList.remove('active');
    backdrop.classList.remove('active');
    document.body.style.overflow = '';
  }

  toggleBtn.addEventListener('click', openDrawer);
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  drawerLinks.forEach(link => {
    link.addEventListener('click', closeDrawer);
  });
}

/**
 * "Start Planning" Flow & Planner Trigger
 */
function initPlanningModal() {
  const triggerBtns = document.querySelectorAll('.trigger-start-planning');

  triggerBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof window.openPlanner === 'function') {
        window.openPlanner();
      }
    });
  });
}

/**
 * Smooth Anchor Scrolling for Internal Links
 */
function initSmoothAnchorScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        e.preventDefault();
        targetElement.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });
}
