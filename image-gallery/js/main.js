import { CATEGORIES, GALLERY_ITEMS } from "./data/galleryData.js";
import { createGalleryStore } from "./state/galleryStore.js";
import { createToastManager } from "./components/toast.js";
import { initFilterBar } from "./components/filterBar.js";
import { initGalleryGrid } from "./components/galleryGrid.js";
import { initLightbox } from "./components/lightbox.js";

function bootstrapGallery() {
  const store = createGalleryStore(GALLERY_ITEMS, CATEGORIES);

  // Hydrate initial filters safely from URL parameters (ignoring invalid values)
  const params = new URLSearchParams(window.location.search);
  const urlCategory = params.get("category");
  const urlQuery = params.get("q");
  if (urlCategory) store.setCategory(urlCategory);
  if (urlQuery) store.setSearchQuery(urlQuery);

  const toast = createToastManager(document.getElementById("toast-container"));

  const themeToggleBtn = document.getElementById("theme-toggle");
  const themeIconSun = document.getElementById("theme-icon-sun");
  const themeIconMoon = document.getElementById("theme-icon-moon");
  const themeLabel = document.getElementById("theme-label");

  const metricTotal = document.getElementById("metric-total");
  const metricCategories = document.getElementById("metric-categories");
  const metricSaved = document.getElementById("metric-saved");

  const filterBar = initFilterBar(
    {
      categoryNav: document.getElementById("category-nav"),
      searchInput: document.getElementById("search-input"),
      searchClearBtn: document.getElementById("search-clear"),
      searchKbdHint: document.getElementById("search-kbd-hint"),
      sortSelect: document.getElementById("sort-select"),
      savedFilterBtn: document.getElementById("saved-filter-btn"),
      layoutButtons: Array.from(document.querySelectorAll("[data-layout-option]")),
      clearTagBtn: document.getElementById("clear-tag-btn"),
      resetFiltersBtn: document.getElementById("reset-filters-btn"),
      emptyResetBtn: document.getElementById("empty-reset-btn"),
    },
    store
  );

  const galleryGrid = initGalleryGrid(
    {
      grid: document.getElementById("gallery-grid"),
      emptyState: document.getElementById("empty-state"),
      resultsSummary: document.getElementById("results-summary"),
      activeTagChip: document.getElementById("active-tag-chip"),
      activeTagLabel: document.getElementById("active-tag-label"),
      resetFiltersBtn: document.getElementById("reset-filters-btn"),
      liveAnnouncer: document.getElementById("live-announcer"),
    },
    store,
    toast
  );

  const lightbox = initLightbox(
    {
      root: document.getElementById("lightbox"),
      counter: document.getElementById("lightbox-counter"),
      title: document.getElementById("lightbox-title"),
      zoomOutBtn: document.getElementById("lb-zoom-out"),
      zoomResetBtn: document.getElementById("lb-zoom-reset"),
      zoomInBtn: document.getElementById("lb-zoom-in"),
      zoomLabel: document.getElementById("lb-zoom-label"),
      saveBtn: document.getElementById("lb-save-btn"),
      saveLabel: document.getElementById("lb-save-label"),
      infoBtn: document.getElementById("lb-info-btn"),
      downloadBtn: document.getElementById("lb-download-btn"),
      closeBtn: document.getElementById("lb-close-btn"),
      prevBtn: document.getElementById("lb-prev-btn"),
      nextBtn: document.getElementById("lb-next-btn"),
      stage: document.getElementById("lightbox-stage"),
      spinner: document.getElementById("lb-spinner"),
      image: document.getElementById("lb-image"),
      drawer: document.getElementById("lb-drawer"),
      drawerCategory: document.getElementById("lb-drawer-category"),
      drawerTitle: document.getElementById("lb-drawer-title"),
      drawerDesc: document.getElementById("lb-drawer-desc"),
      specCreator: document.getElementById("lb-spec-creator"),
      specYear: document.getElementById("lb-spec-year"),
      specDims: document.getElementById("lb-spec-dims"),
      specMedium: document.getElementById("lb-spec-medium"),
      swatchesContainer: document.getElementById("lb-swatches"),
      tagsContainer: document.getElementById("lb-tags"),
      filterChips: Array.from(document.querySelectorAll("[data-filter-preset]")),
      filmstrip: document.getElementById("lb-filmstrip"),
    },
    store,
    toast
  );

  function syncTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    themeToggleBtn.setAttribute("aria-pressed", String(isDark));
    themeIconSun.hidden = isDark;
    themeIconMoon.hidden = !isDark;
    themeLabel.textContent = isDark ? "Light" : "Dark";
  }

  function syncUrl(snapshot) {
    const nextParams = new URLSearchParams();
    if (snapshot.activeCategory !== "all") {
      nextParams.set("category", snapshot.activeCategory);
    }
    if (snapshot.searchQuery.trim()) {
      nextParams.set("q", snapshot.searchQuery.trim());
    }
    const queryStr = nextParams.toString();
    const nextUrl = queryStr ? `${window.location.pathname}?${queryStr}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }

  function renderAll(snapshot) {
    syncTheme(snapshot.theme);
    metricTotal.textContent = String(snapshot.allItems.length);
    metricCategories.textContent = String(snapshot.categories.length - 1);
    metricSaved.textContent = String(snapshot.savedCount);

    filterBar.sync(snapshot);
    galleryGrid.sync(snapshot);
    lightbox.sync(snapshot);
    syncUrl(snapshot);
  }

  themeToggleBtn.addEventListener("click", () => {
    store.toggleTheme();
  });

  document.addEventListener("keydown", (event) => {
    const snapshot = store.getSnapshot();
    if (snapshot.lightboxOpen) return;

    const targetTag = event.target.tagName;
    const isTyping = targetTag === "INPUT" || targetTag === "TEXTAREA" || targetTag === "SELECT";

    if ((event.key === "/" && !isTyping) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
      event.preventDefault();
      const searchInput = document.getElementById("search-input");
      searchInput.focus();
      searchInput.select();
    }
  });

  store.subscribe(renderAll);

  galleryGrid.renderSkeletons(8);
  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      renderAll(store.getSnapshot());
    }, 180);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrapGallery);
} else {
  bootstrapGallery();
}