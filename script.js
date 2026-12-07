const header = document.querySelector("[data-header]");
const nav = document.querySelector("[data-nav]");
const navToggle = document.querySelector("[data-nav-toggle]");
const form = document.querySelector("[data-booking-form]");
const statusText = document.querySelector("[data-form-status]");
const yearText = document.querySelector("[data-year]");
const ratesDialog = document.querySelector("[data-rates-dialog]");
const ratesOpen = document.querySelector("[data-rates-open]");
const ratesClose = document.querySelector("[data-rates-close]");
const galleryTrack = document.querySelector("[data-gallery-track]");
const galleryPrev = document.querySelector("[data-gallery-prev]");
const galleryNext = document.querySelector("[data-gallery-next]");
const whatsappConfirm = document.querySelector("[data-whatsapp-confirm]");
const submitButton = form.querySelector('button[type="submit"]');
const menuTabs = document.querySelectorAll("[data-menu-tab]");
const menuPanels = document.querySelectorAll("[data-menu-panel]");

const salon = {
  phone: "919158741818",
  timezone: "Asia/Kolkata",
  timezoneOffset: "+05:30",
  defaultHoldMinutes: 60,
  openMinutes: 10 * 60,
  lastStartMinutes: 20 * 60 + 30,
  location: "Kshitij Residency, Shop No. B-13, Mayur Colony Rd, Kothrud, Pune, Maharashtra 411038"
};

const syncHeader = () => {
  header.classList.toggle("is-scrolled", window.scrollY > 20);
};

syncHeader();
yearText.textContent = String(new Date().getFullYear());
window.addEventListener("scroll", syncHeader, { passive: true });

document.querySelectorAll(".section-heading, .offer-card, .service-card, .menu-board, .about-image, .about-copy, .insta-card, .booking-copy, .booking-form, .contact-details, .map-wrap").forEach((element) => {
  element.classList.add("reveal");
});

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.14, rootMargin: "0px 0px -60px 0px" });

document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));

menuTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.menuTab;

    menuTabs.forEach((item) => {
      const isActive = item === tab;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });

    menuPanels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.menuPanel === target);
    });
  });
});

ratesOpen.addEventListener("click", () => {
  ratesDialog.showModal();
});

ratesClose.addEventListener("click", () => {
  ratesDialog.close();
});

ratesDialog.addEventListener("click", (event) => {
  if (event.target === ratesDialog) {
    ratesDialog.close();
  }
});

const scrollGallery = (direction) => {
  const card = galleryTrack.querySelector(".insta-card");
  const distance = card ? card.getBoundingClientRect().width + 18 : 320;
  galleryTrack.scrollBy({ left: direction * distance, behavior: "smooth" });
};

galleryPrev.addEventListener("click", () => scrollGallery(-1));
galleryNext.addEventListener("click", () => scrollGallery(1));

document.querySelectorAll("[data-offer]").forEach((button) => {
  button.addEventListener("click", () => {
    form.elements.offer.value = button.dataset.offer;
    if (button.dataset.offerService) {
      form.elements.service.value = button.dataset.offerService;
    }
  });
});

navToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

nav.addEventListener("click", () => {
  nav.classList.remove("is-open");
  navToggle.setAttribute("aria-expanded", "false");
});

const pad = (value) => String(value).padStart(2, "0");

const formatOffsetDate = (date, time, duration = 0) => {
  if (!date || !time) {
    return "";
  }

  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const value = new Date(year, month - 1, day, hours, minutes);
  value.setMinutes(value.getMinutes() + Number(duration || 0));

  return [
    value.getFullYear(),
    "-",
    pad(value.getMonth() + 1),
    "-",
    pad(value.getDate()),
    "T",
    pad(value.getHours()),
    ":",
    pad(value.getMinutes()),
    ":00",
    salon.timezoneOffset
  ].join("");
};

const getBookingData = () => {
  const data = new FormData(form);

  return {
    name: data.get("name") || "",
    phone: data.get("phone") || "",
    email: data.get("email") || "",
    service: data.get("service") || "",
    date: data.get("date") || "",
    time: data.get("time") || "",
    offer: data.get("offer") || "",
    message: data.get("message") || "",
    website: data.get("website") || ""
  };
};

const getBookingMessage = (booking) => [
  "New DO IT UP website booking.",
  `Name: ${booking.name || "Guest"}`,
  `Phone: ${booking.phone}`,
  booking.email ? `Email: ${booking.email}` : "",
  `Service: ${booking.service}`,
  booking.offer ? `Offer: ${booking.offer}` : "",
  `Date: ${booking.date}`,
  `Time: ${booking.time}`,
  booking.message ? `Message: ${booking.message}` : ""
].filter(Boolean).join("\n");

const getWhatsappUrl = (booking) => {
  return `https://wa.me/${salon.phone}?text=${encodeURIComponent(getBookingMessage(booking))}`;
};

const getTimeMinutes = (time) => {
  const [hours, minutes] = String(time || "").split(":").map(Number);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return NaN;
  }

  return hours * 60 + minutes;
};

const isWithinOpenHours = (time) => {
  const minutes = getTimeMinutes(time);
  return minutes >= salon.openMinutes && minutes <= salon.lastStartMinutes;
};

const isInFuture = (booking) => new Date(formatOffsetDate(booking.date, booking.time)) > new Date();

const getBookingPayload = (booking) => ({
  ...booking,
  // The offer goes in the message too, so it shows in the owner email of any script version.
  message: [booking.offer ? `Offer: ${booking.offer}` : "", booking.message].filter(Boolean).join("\n"),
  start: formatOffsetDate(booking.date, booking.time),
  end: formatOffsetDate(booking.date, booking.time, salon.defaultHoldMinutes),
  timezone: salon.timezone,
  location: salon.location,
  defaultHoldMinutes: salon.defaultHoldMinutes,
  whatsappMessage: getBookingMessage(booking),
  whatsappUrl: getWhatsappUrl(booking),
  source: window.location.href
});

const updateWhatsappConfirm = () => {
  whatsappConfirm.classList.add("is-hidden");
  whatsappConfirm.href = "#";
};

const today = new Date();
const dateInput = form.querySelector('input[name="date"]');
const timeInput = form.querySelector('input[name="time"]');
dateInput.min = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
timeInput.min = "10:00";
timeInput.max = "20:30";
form.addEventListener("input", updateWhatsappConfirm);
form.addEventListener("change", updateWhatsappConfirm);
updateWhatsappConfirm();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const booking = getBookingData();
  const name = booking.name || "guest";
  const endpoint = form.dataset.bookingEndpoint.trim();
  const whatsappUrl = getWhatsappUrl(booking);
  whatsappConfirm.href = whatsappUrl;

  if (booking.website) {
    return;
  }

  if (!isWithinOpenHours(booking.time)) {
    statusText.textContent = "Please choose a time between 10:00 AM and 8:30 PM.";
    return;
  }

  if (!isInFuture(booking)) {
    statusText.textContent = "That time has already passed. Please choose a later time.";
    return;
  }

  if (endpoint) {
    submitButton.disabled = true;
    statusText.textContent = "Booking your appointment...";

    // A text/plain body keeps this a simple request, so Apps Script can answer it with CORS.
    fetch(endpoint, {
      method: "POST",
      body: JSON.stringify(getBookingPayload(booking))
    }).then((response) => response.json()).then((result) => {
      if (!result.ok) {
        statusText.textContent = `Sorry, the request could not be booked (${result.message}). Please send it on WhatsApp instead.`;
        whatsappConfirm.classList.remove("is-hidden");
        return;
      }

      statusText.textContent = `Thank you, ${name}. Your appointment request was sent to the salon. The owner will review it and send confirmation after accepting.`;
      whatsappConfirm.classList.remove("is-hidden");
      form.reset();
    }).catch(() => {
      statusText.textContent = "Sorry, we could not confirm the request was received. Please send it on WhatsApp or call the salon.";
      whatsappConfirm.classList.remove("is-hidden");
    }).finally(() => {
      submitButton.disabled = false;
    });

    return;
  }

  window.open(whatsappUrl, "_blank", "noopener");
  statusText.textContent = `Thank you, ${name}. Please send the prepared WhatsApp message to the salon.`;
});

const provideWebMcpContext = () => {
  if (!navigator.modelContext || typeof navigator.modelContext.provideContext !== "function") {
    return;
  }

  navigator.modelContext.provideContext({
    tools: [
      {
        name: "get_salon_contact_details",
        description: "Return public contact details for DO IT UP Unisex Salon.",
        inputSchema: {
          type: "object",
          properties: {}
        },
        execute: async () => ({
          name: "DO IT UP Unisex Salon",
          phone: `+${salon.phone}`,
          whatsapp: `https://wa.me/${salon.phone}`,
          instagram: "https://www.instagram.com/doitup_salon_/",
          address: salon.location
        })
      },
      {
        name: "open_booking_form",
        description: "Scroll to the appointment request form.",
        inputSchema: {
          type: "object",
          properties: {}
        },
        execute: async () => {
          document.querySelector("#booking").scrollIntoView({ behavior: "smooth", block: "start" });
          return {
            ok: true,
            message: "Booking form opened."
          };
        }
      }
    ]
  });
};
// --- INSTAGRAM API FETCH ---
const fetchInstagramPosts = () => {
  // 1. Replace this with your actual Meta Developer Access Token
  const accessToken = 'YOUR_LONG_ACCESS_TOKEN_HERE'; 
  const limit = 6; // Number of posts to fetch to fill your gallery track

  const instagramUrl = `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,permalink,timestamp&limit=${limit}&access_token=${accessToken}`;

  // If we don't have a token, don't try to fetch (keeps the hardcoded HTML as a fallback)
  if (accessToken === 'YOUR_LONG_ACCESS_TOKEN_HERE') {
    console.log("Instagram token not set. Showing default gallery.");
    return;
  }

  fetch(instagramUrl)
    .then(response => response.json())
    .then(data => {
      // Clear the hardcoded static cards currently in your HTML
      galleryTrack.innerHTML = ''; 
      
      data.data.forEach(post => {
        // We only want to display photos or carousels (albums), not reels/videos
        if(post.media_type === 'IMAGE' || post.media_type === 'CAROUSEL_ALBUM') {
          
          // Clean up the caption: limit length and provide a fallback if there is no caption
          const shortCaption = post.caption ? post.caption.substring(0, 85) + '...' : 'Premium salon moments at DO IT UP.';

          // Build the HTML card matching your custom CSS perfectly
          const cardHTML = `
            <article class="insta-card reveal">
              <div class="post-head">
                <span class="brand-logo mini-logo" aria-hidden="true">
                  <svg viewBox="5 5 190 190"><g class="logo-monogram"><g class="logo-lines"><path d="M 72 135 A 45 45 0 1 1 125 137" /><path d="M 93 42 L 93 158 A 62 62 0 0 0 151 82" /></g><g class="logo-dots"><circle cx="151" cy="82" r="4.5" /><circle cx="141" cy="66" r="4.5" /></g></g></svg>
                </span>
                <div>
                  <strong>doitup_salon_</strong>
                  <span>Instagram</span>
                </div>
              </div>
              <a href="${post.permalink}" target="_blank" rel="noreferrer">
                <img class="post-image" src="${post.media_url}" alt="Instagram Post" />
              </a>
              <p>${shortCaption}</p>
            </article>
          `;
          
          // Inject the newly built card into the gallery track
          galleryTrack.innerHTML += cardHTML;
        }
      });

      // Re-trigger your scroll animations for the newly injected cards
      document.querySelectorAll(".insta-card.reveal").forEach((element) => revealObserver.observe(element));
    })
    .catch(error => console.error('Error fetching Instagram posts:', error));
};

// Run the fetch when the script loads
fetchInstagramPosts();
// ---------------------------
// Lightbox functionality for gallery
const initLightbox = () => {
  const lightbox = document.querySelector('.lightbox');
  const lightboxImage = document.querySelector('.lightbox-image');
  const lightboxClose = document.querySelector('.lightbox-close');
  const lightboxPrev = document.querySelector('.lightbox-prev');
  const lightboxNext = document.querySelector('.lightbox-next');
  const galleryLinks = document.querySelectorAll('.gallery-link');

  let currentImageIndex = 0;
  let images = [];

  // Initialize images array from gallery links
  const initImages = () => {
    images = Array.from(document.querySelectorAll('.gallery-link img')).map(img => ({
      src: img.src,
      alt: img.alt
    }));
  };

  // Open lightbox
  const openLightbox = (index) => {
    if (images.length === 0) return;

    currentImageIndex = index;
    lightboxImage.src = images[currentImageIndex].src;
    lightboxImage.alt = images[currentImageIndex].alt;
    lightbox.setAttribute('aria-hidden', 'false');

    // Trap focus
    const cleanupFocusTrap = trapFocus();
    // Store cleanup function for later use
    openLightbox.cleanupFocusTrap = cleanupFocusTrap;
  };

  // Close lightbox
  const closeLightbox = () => {
    lightbox.setAttribute('aria-hidden', 'true');
    // Remove focus trap
    if (openLightbox.cleanupFocusTrap) {
      openLightbox.cleanupFocusTrap();
    }
    // Return focus to the last opened gallery link (optional enhancement)
  };

  // Show next image
  const showNextImage = () => {
    currentImageIndex = (currentImageIndex + 1) % images.length;
    lightboxImage.src = images[currentImageIndex].src;
    lightboxImage.alt = images[currentImageIndex].alt;
  };

  // Show previous image
  const showPrevImage = () => {
    currentImageIndex = (currentImageIndex - 1 + images.length) % images.length;
    lightboxImage.src = images[currentImageIndex].src;
    lightboxImage.alt = images[currentImageIndex].alt;
  };

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (lightbox.getAttribute('aria-hidden') === 'false') {
      switch(e.key) {
        case 'Escape':
          closeLightbox();
          break;
        case 'ArrowRight':
          showNextImage();
          break;
        case 'ArrowLeft':
          showPrevImage();
          break;
      }
    }
  };

  // Click outside image to close
  const handleOverlayClick = (e) => {
    if (e.target === lightbox) {
      closeLightbox();
    }
  };

  // Focus trapping for accessibility
  const trapFocus = () => {
    const lightboxContent = document.querySelector('.lightbox-content');
    const focusableElements = lightboxContent.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const firstFocusable = focusableElements[0];
    const lastFocusable = focusableElements[focusableElements.length - 1];

    const trapTabKey = (e) => {
      if (e.key === 'Tab') {
        if (e.shiftKey) { // shift + tab
          if (document.activeElement === firstFocusable) {
            e.preventDefault();
            lastFocusable.focus();
          }
        } else { // tab
          if (document.activeElement === lastFocusable) {
            e.preventDefault();
            firstFocusable.focus();
          }
        }
      }
    };

    lightbox.addEventListener('keydown', trapTabKey);
    // Return cleanup function
    return () => {
      lightbox.removeEventListener('keydown', trapTabKey);
    };
  };

  // Initialize
  initImages();

  // Event listeners
  galleryLinks.forEach((link, index) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openLightbox(index);
    });
  });

  lightboxClose.addEventListener('click', closeLightbox);
  lightboxNext.addEventListener('click', showNextImage);
  lightboxPrev.addEventListener('click', showPrevImage);
  lightbox.addEventListener('click', handleOverlayClick);
  document.addEventListener('keydown', handleKeyDown);

  // Re-initialize images if DOM changes (for dynamically loaded content)
  // Could use MutationObserver if needed for future enhancements
};

// Initialize lightbox when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLightbox);
} else {
  initLightbox();
}

// Add touch event support for hover effects on mobile
const setupTouchHoverEffects = () => {
  // Select all interactive elements that should show hover effects on touch
  const hoverElements = document.querySelectorAll(
    '.button, .icon-button, .site-nav a, .site-nav .nav-pill, .site-nav .nav-cta, ' +
    '.service-card, .insta-card, .quick-actions a, .menu-tab, ' +
    '.lightbox-nav, .lightbox-close, .gallery-link, .services-footer .button.rate-button'
  );

  hoverElements.forEach(element => {
    // Add touchstart listener to add hover class
    element.addEventListener('touchstart', () => {
      element.classList.add('hover');
    }, { passive: true });

    // Add touchend listener to remove hover class
    element.addEventListener('touchend', () => {
      element.classList.remove('hover');
    }, { passive: true });

    // Also handle touchcancel to ensure class is removed
    element.addEventListener('touchcancel', () => {
      element.classList.remove('hover');
    }, { passive: true });
  });
};

// Initialize touch hover effects when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTouchHoverEffects);
} else {
  setupTouchHoverEffects();
}

provideWebMcpContext();
