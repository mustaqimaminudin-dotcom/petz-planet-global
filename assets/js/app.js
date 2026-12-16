/* ==========================================================================
   Petz Planet Global — Interactive Application Logic
   WhatsApp Booking Builders, Stay Estimator, Bilingual Switcher, Modal & FAQ
   ========================================================================== */

(function () {
  "use strict";

  const WA_BASE = "https://www.wasap.my/60169521349?text=";

  let currentLang = localStorage.getItem("ppg_lang") || "en";

  const state = {
    hotel: {
      tier: "Deluxe", // Superior (RM35, max 2) | Deluxe (RM40, max 3)
      cats: 1,
      checkIn: "",
      checkOut: "",
      notes: ""
    },
    grooming: {
      packageKey: "short", // short | long | lion
      addons: [],
      daySlot: "Weekend Morning (10AM – 1PM)",
      petInfo: ""
    }
  };

  const HOTEL_RATES = {
    Superior: { base: 35, extra: 15, maxCats: 2, label: "Superior Suite (RM35/night)" },
    Deluxe: { base: 40, extra: 15, maxCats: 3, label: "Deluxe Condo (RM40/night)" }
  };

  const GROOMING_RATES = {
    short: { labelEn: "Basic Grooming — Short & Medium Hair", labelBm: "Basic Grooming — Bulu Pendek & Sederhana", price: "RM45" },
    long: { labelEn: "Basic Grooming — Long Hair", labelBm: "Basic Grooming — Bulu Panjang", price: "RM55 – RM70" },
    lion: { labelEn: "Basic Grooming + Lion Cut", labelBm: "Basic Grooming + Lion Cut", price: "RM80 – RM110" }
  };

  function waUrl(message) {
    return WA_BASE + encodeURIComponent(message);
  }

  function formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatNiceDate(isoStr) {
    if (!isoStr) return "-";
    const parts = isoStr.split("-");
    if (parts.length !== 3) return isoStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
    return `${parseInt(parts[2], 10)} ${months[mIdx]} ${parts[0]}`;
  }

  /* ------------------------------------------------------------------------
     1. Bilingual Translation Engine (EN / BM)
     ------------------------------------------------------------------------ */
  function applyLanguage(lang) {
    currentLang = lang === "bm" ? "bm" : "en";
    localStorage.setItem("ppg_lang", currentLang);
    document.documentElement.lang = currentLang === "bm" ? "ms" : "en";

    const dict = (window.PPG_I18N && window.PPG_I18N[currentLang]) || {};

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) {
        el.textContent = dict[key];
      }
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (dict[key]) {
        el.setAttribute("placeholder", dict[key]);
      }
    });

    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-lang-btn") === currentLang;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });

    updateHotelEstimator();
    updateGroomingInquiry();
    updateMartLinks();
  }

  /* ------------------------------------------------------------------------
     2. Pet Hotel Interactive Stay Estimator (FR-02)
     ------------------------------------------------------------------------ */
  function initHotelDefaults() {
    const inEl = document.getElementById("hotelCheckIn");
    const outEl = document.getElementById("hotelCheckOut");
    if (!inEl || !outEl) return;

    const today = new Date();
    const checkInDefault = new Date(today);
    checkInDefault.setDate(today.getDate() + 2);
    const checkOutDefault = new Date(today);
    checkOutDefault.setDate(today.getDate() + 4);

    const minISO = formatDateISO(today);
    inEl.min = minISO;
    outEl.min = minISO;

    state.hotel.checkIn = formatDateISO(checkInDefault);
    state.hotel.checkOut = formatDateISO(checkOutDefault);
    inEl.value = state.hotel.checkIn;
    outEl.value = state.hotel.checkOut;
  }

  function updateHotelEstimator() {
    const rate = HOTEL_RATES[state.hotel.tier];
    const catsBtn3 = document.querySelector('[data-hotel-cats="3"]');

    // Enforce Superior max 2 cats
    if (catsBtn3) {
      if (state.hotel.tier === "Superior") {
        catsBtn3.disabled = true;
        catsBtn3.style.opacity = "0.42";
        catsBtn3.style.cursor = "not-allowed";
        if (state.hotel.cats > 2) {
          state.hotel.cats = 2;
        }
      } else {
        catsBtn3.disabled = false;
        catsBtn3.style.opacity = "1";
        catsBtn3.style.cursor = "pointer";
      }
    }

    document.querySelectorAll("[data-hotel-tier]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-hotel-tier") === state.hotel.tier);
    });
    document.querySelectorAll("[data-hotel-cats]").forEach((btn) => {
      btn.classList.toggle("is-selected", Number(btn.getAttribute("data-hotel-cats")) === state.hotel.cats);
    });

    // Compute nights
    let nights = 1;
    if (state.hotel.checkIn && state.hotel.checkOut) {
      const d1 = new Date(state.hotel.checkIn + "T00:00:00");
      const d2 = new Date(state.hotel.checkOut + "T00:00:00");
      const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      nights = diff > 0 ? diff : 1;
    }

    const extraCats = Math.max(0, state.hotel.cats - 1);
    const nightlyRate = rate.base + extraCats * rate.extra;
    const total = nightlyRate * nights;

    const totalEl = document.getElementById("hotelEstTotal");
    const detailEl = document.getElementById("hotelEstDetail");
    const waBtn = document.getElementById("hotelWaSubmit");

    if (totalEl) {
      totalEl.textContent = `RM${total}`;
    }

    if (detailEl) {
      if (currentLang === "bm") {
        detailEl.textContent = `${state.hotel.tier} • ${state.hotel.cats} ekor kucing • ${nights} malam (RM${nightlyRate}/malam termasuk makanan premium, pasir & CCTV 24j)`;
      } else {
        detailEl.textContent = `${state.hotel.tier} • ${state.hotel.cats} ${state.hotel.cats > 1 ? "cats" : "cat"} • ${nights} ${nights > 1 ? "nights" : "night"} (RM${nightlyRate}/night incl. premium food, litter & 24h CCTV)`;
      }
    }

    if (waBtn) {
      const notesLine = state.hotel.notes.trim() ? `\nNotes: ${state.hotel.notes.trim()}` : "";
      const msg =
        currentLang === "bm"
          ? `Hi Petz Planet Global Taman Melawati! Saya ingin semak kekosongan Hotel Kucing:\n• Bilik: ${state.hotel.tier}\n• Bilangan Kucing: ${state.hotel.cats} ekor\n• Check-in: ${formatNiceDate(state.hotel.checkIn)}\n• Check-out: ${formatNiceDate(state.hotel.checkOut)} (${nights} malam)\n• Anggaran: RM${total}${notesLine}`
          : `Hi Petz Planet Global Taman Melawati! I'd like to check Cat Hotel availability:\n• Suite Tier: ${state.hotel.tier}\n• Cats: ${state.hotel.cats}\n• Check-in: ${formatNiceDate(state.hotel.checkIn)}\n• Check-out: ${formatNiceDate(state.hotel.checkOut)} (${nights} ${nights > 1 ? "nights" : "night"})\n• Estimated Total: RM${total}${notesLine}`;
      waBtn.href = waUrl(msg);
    }
  }

  /* ------------------------------------------------------------------------
     3. Pet Grooming Quick Slot Inquiry (FR-03)
     ------------------------------------------------------------------------ */
  function updateGroomingInquiry() {
    const pkg = GROOMING_RATES[state.grooming.packageKey];
    const pkgLabel = currentLang === "bm" ? pkg.labelBm : pkg.labelEn;

    document.querySelectorAll("[data-groom-pkg]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-groom-pkg") === state.grooming.packageKey);
    });

    document.querySelectorAll("[data-groom-addon]").forEach((btn) => {
      const val = btn.getAttribute("data-groom-addon");
      btn.classList.toggle("is-selected", state.grooming.addons.includes(val));
    });

    const priceEl = document.getElementById("groomEstPrice");
    const detailEl = document.getElementById("groomEstDetail");
    const waBtn = document.getElementById("groomWaSubmit");

    if (priceEl) {
      priceEl.textContent = pkg.price;
    }

    if (detailEl) {
      const addonNote = state.grooming.addons.length
        ? (currentLang === "bm" ? ` + Tambahan: ${state.grooming.addons.join(", ")}` : ` + Add-ons: ${state.grooming.addons.join(", ")}`)
        : "";
      detailEl.textContent = `${pkgLabel}${addonNote}`;
    }

    if (waBtn) {
      const addonsLine = state.grooming.addons.length ? `\n• Add-ons: ${state.grooming.addons.join(", ")}` : "";
      const petLine = state.grooming.petInfo.trim() ? `\n• Cat Details: ${state.grooming.petInfo.trim()}` : "";
      const msg =
        currentLang === "bm"
          ? `Hi Petz Planet Global Taman Melawati! Saya ingin tempah slot Cat Grooming:\n• Pakej: ${pkgLabel} (${pkg.price})${addonsLine}\n• Hari/Masa Pilihan: ${state.grooming.daySlot}${petLine}`
          : `Hi Petz Planet Global Taman Melawati! I'd like to book a Cat Grooming slot:\n• Package: ${pkgLabel} (${pkg.price})${addonsLine}\n• Preferred Slot: ${state.grooming.daySlot}${petLine}`;
      waBtn.href = waUrl(msg);
    }
  }

  /* ------------------------------------------------------------------------
     4. Pet Mart Category & Stock Check Links (FR-04)
     ------------------------------------------------------------------------ */
  function updateMartLinks() {
    document.querySelectorAll("[data-mart-category]").forEach((link) => {
      const cat = link.getAttribute("data-mart-category");
      const msg =
        currentLang === "bm"
          ? `Hi Petz Planet Global Taman Melawati! Boleh saya semak stok Pet Mart untuk kategori: ${cat}?`
          : `Hi Petz Planet Global Taman Melawati! Could I check current Pet Mart stock for: ${cat}?`;
      link.href = waUrl(msg);
    });
  }

  function handleMartSearch(e) {
    e.preventDefault();
    const input = document.getElementById("martSearchInput");
    const query = input ? input.value.trim() : "";
    const msg = query
      ? currentLang === "bm"
        ? `Hi Petz Planet Global Taman Melawati! Adakah stok "${query}" tersedia di Pet Mart hari ini?`
        : `Hi Petz Planet Global Taman Melawati! Do you currently have "${query}" in stock at your Pet Mart today?`
      : currentLang === "bm"
      ? `Hi Petz Planet Global Taman Melawati! Saya ingin tanya stok barangan di Pet Mart hari ini.`
      : `Hi Petz Planet Global Taman Melawati! I'd like to check item availability at your Pet Mart today.`;
    window.open(waUrl(msg), "_blank", "noopener,noreferrer");
  }

  /* ------------------------------------------------------------------------
     5. Bind All DOM Events
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    // Promo bar dismiss
    const promoBar = document.getElementById("promoBar");
    const promoClose = document.getElementById("promoClose");
    if (promoBar && sessionStorage.getItem("ppg_promo_dismissed") === "1") {
      promoBar.classList.add("is-hidden");
    }
    if (promoClose && promoBar) {
      promoClose.addEventListener("click", () => {
        promoBar.classList.add("is-hidden");
        sessionStorage.setItem("ppg_promo_dismissed", "1");
      });
    }

    // Header scroll elevation
    const header = document.getElementById("siteHeader");
    window.addEventListener(
      "scroll",
      () => {
        if (header) {
          header.classList.toggle("is-scrolled", window.scrollY > 12);
        }
      },
      { passive: true }
    );

    // Mobile drawer menu
    const menuBtn = document.getElementById("mobileMenuBtn");
    const drawer = document.getElementById("mobileDrawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", () => {
        const isOpen = drawer.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });
      drawer.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          drawer.classList.remove("is-open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    // Language toggle buttons
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLanguage(btn.getAttribute("data-lang-btn"));
      });
    });

    // Hotel Estimator controls
    initHotelDefaults();
    document.querySelectorAll("[data-hotel-tier]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.hotel.tier = btn.getAttribute("data-hotel-tier");
        updateHotelEstimator();
      });
    });
    document.querySelectorAll("[data-hotel-cats]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        state.hotel.cats = Number(btn.getAttribute("data-hotel-cats"));
        updateHotelEstimator();
      });
    });

    const checkInEl = document.getElementById("hotelCheckIn");
    const checkOutEl = document.getElementById("hotelCheckOut");
    const hotelNotesEl = document.getElementById("hotelNotes");

    if (checkInEl) {
      checkInEl.addEventListener("change", () => {
        state.hotel.checkIn = checkInEl.value;
        if (checkOutEl && checkOutEl.value <= checkInEl.value) {
          const next = new Date(checkInEl.value + "T00:00:00");
          next.setDate(next.getDate() + 1);
          state.hotel.checkOut = formatDateISO(next);
          checkOutEl.value = state.hotel.checkOut;
        }
        updateHotelEstimator();
      });
    }
    if (checkOutEl) {
      checkOutEl.addEventListener("change", () => {
        state.hotel.checkOut = checkOutEl.value;
        updateHotelEstimator();
      });
    }
    if (hotelNotesEl) {
      hotelNotesEl.addEventListener("input", () => {
        state.hotel.notes = hotelNotesEl.value;
        updateHotelEstimator();
      });
    }

    // Quick select tier button from Hotel cards
    document.querySelectorAll("[data-select-hotel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.hotel.tier = btn.getAttribute("data-select-hotel");
        updateHotelEstimator();
        const est = document.getElementById("hotelEstimator");
        if (est) est.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    // Grooming Inquiry controls
    document.querySelectorAll("[data-groom-pkg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.grooming.packageKey = btn.getAttribute("data-groom-pkg");
        updateGroomingInquiry();
      });
    });

    document.querySelectorAll("[data-groom-addon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-groom-addon");
        const idx = state.grooming.addons.indexOf(val);
        if (idx >= 0) {
          state.grooming.addons.splice(idx, 1);
        } else {
          state.grooming.addons.push(val);
        }
        updateGroomingInquiry();
      });
    });

    const groomDayEl = document.getElementById("groomDaySlot");
    const groomPetEl = document.getElementById("groomPetInfo");
    if (groomDayEl) {
      groomDayEl.addEventListener("change", () => {
        state.grooming.daySlot = groomDayEl.value;
        updateGroomingInquiry();
      });
    }
    if (groomPetEl) {
      groomPetEl.addEventListener("input", () => {
        state.grooming.petInfo = groomPetEl.value;
        updateGroomingInquiry();
      });
    }

    // Pet Mart Search Form
    const martForm = document.getElementById("martSearchForm");
    if (martForm) {
      martForm.addEventListener("submit", handleMartSearch);
    }

    // FAQ Accordion
    document.querySelectorAll(".faq-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".faq-item");
        if (!item) return;
        const wasOpen = item.classList.contains("is-open");
        document.querySelectorAll(".faq-item").forEach((i) => {
          i.classList.remove("is-open");
          const b = i.querySelector(".faq-btn");
          if (b) b.setAttribute("aria-expanded", "false");
        });
        if (!wasOpen) {
          item.classList.add("is-open");
          btn.setAttribute("aria-expanded", "true");
        }
      });
    });

    // Official Rate Card Lightbox Modal
    const modal = document.getElementById("rateCardModal");
    const modalImg = document.getElementById("rateCardImg");
    const modalTitle = document.getElementById("rateCardTitle");
    const modalClose = document.getElementById("rateCardClose");

    document.querySelectorAll("[data-rate-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!modal || !modalImg || !modalTitle) return;
        modalImg.src = btn.getAttribute("data-rate-card");
        modalTitle.textContent = btn.getAttribute("data-rate-title") || "Official Rate Card";
        modal.classList.add("is-open");
        document.body.style.overflow = "hidden";
      });
    });

    function closeModal() {
      if (!modal) return;
      modal.classList.remove("is-open");
      document.body.style.overflow = "";
    }

    if (modalClose) modalClose.addEventListener("click", closeModal);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    // Scroll Reveal IntersectionObserver
    const revealEls = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    }

    // Active nav scroll spy
    const sections = ["hotel", "grooming", "mart", "gallery", "location"];
    const navLinks = document.querySelectorAll(".nav-links .nav-link");
    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY + 140;
        let current = "";
        sections.forEach((id) => {
          const sec = document.getElementById(id);
          if (sec && sec.offsetTop <= y) {
            current = id;
          }
        });
        navLinks.forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("href") === `#${current}`);
        });
      },
      { passive: true }
    );

    // Initialize language & dynamic links
    applyLanguage(currentLang);
  });
})();
