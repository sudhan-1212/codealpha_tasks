import { readStorage, writeStorage } from "../utils/storage.js";

const STORAGE_KEYS = {
  SAVED_IDS: "lumina_saved_ids_v1",
  THEME: "lumina_theme_v1",
  LAYOUT: "lumina_layout_v1",
};

const VALID_LAYOUTS = new Set(["editorial", "uniform", "compact"]);
const VALID_SORTS = new Set(["curated", "newest", "title-asc", "title-desc"]);

/**
 * Centralized reactive store for gallery filtering, layout, bookmarks, and lightbox state.
 */
export function createGalleryStore(items, categories) {
  const validCategoryIds = new Set(categories.map((c) => c.id));

  const savedFromStorage = readStorage(STORAGE_KEYS.SAVED_IDS, []);
  const savedSet = new Set(Array.isArray(savedFromStorage) ? savedFromStorage : []);

  const initialLayout = readStorage(STORAGE_KEYS.LAYOUT, "editorial");
  const safeLayout = VALID_LAYOUTS.has(initialLayout) ? initialLayout : "editorial";

  const prefersDark =
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const storedTheme = readStorage(STORAGE_KEYS.THEME, null);
  const safeTheme =
    storedTheme === "dark" || storedTheme === "light"
      ? storedTheme
      : prefersDark
        ? "dark"
        : "light";

  const state = {
    allItems: items,
    categories,
    activeCategory: "all",
    searchQuery: "",
    activeTag: "",
    sortBy: "curated",
    savedOnly: false,
    layout: safeLayout,
    theme: safeTheme,
    savedIds: savedSet,
    lightboxOpen: false,
    lightboxIndex: -1,
    activeFilterPreset: "original",
  };

  const listeners = new Set();

  function notify() {
    const snapshot = getSnapshot();
    listeners.forEach((listener) => listener(snapshot));
  }

  function getFilteredItems() {
    const query = state.searchQuery.trim().toLowerCase();
    const tagQuery = state.activeTag.trim().toLowerCase();

    const filtered = state.allItems.filter((item) => {
      if (state.activeCategory !== "all" && item.category !== state.activeCategory) {
        return false;
      }
      if (state.savedOnly && !state.savedIds.has(item.id)) {
        return false;
      }
      if (tagQuery && !item.tags.some((tag) => tag.toLowerCase() === tagQuery)) {
        return false;
      }
      if (query) {
        const searchable = [
          item.title,
          item.creator,
          item.categoryLabel,
          item.description,
          item.medium,
          ...item.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!searchable.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    switch (state.sortBy) {
      case "newest":
        sorted.sort((a, b) => b.year - a.year || a.order - b.order);
        break;
      case "title-asc":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "title-desc":
        sorted.sort((a, b) => b.title.localeCompare(a.title));
        break;
      case "curated":
      default:
        sorted.sort((a, b) => a.order - b.order);
        break;
    }

    return sorted;
  }

  function getCategoryCounts() {
    const counts = { all: state.allItems.length };
    for (const cat of state.categories) {
      if (cat.id !== "all") counts[cat.id] = 0;
    }
    for (const item of state.allItems) {
      if (counts[item.category] !== undefined) {
        counts[item.category] += 1;
      }
    }
    return counts;
  }

  function getSnapshot() {
    const filteredItems = getFilteredItems();
    return {
      ...state,
      filteredItems,
      categoryCounts: getCategoryCounts(),
      savedCount: state.savedIds.size,
      hasActiveFilters:
        state.activeCategory !== "all" ||
        state.searchQuery.trim() !== "" ||
        state.activeTag !== "" ||
        state.savedOnly ||
        state.sortBy !== "curated",
    };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function setCategory(categoryId) {
    const next = validCategoryIds.has(categoryId) ? categoryId : "all";
    if (state.activeCategory === next) return;
    state.activeCategory = next;
    notify();
  }

  function setSearchQuery(query) {
    const next = String(query ?? "");
    if (state.searchQuery === next) return;
    state.searchQuery = next;
    notify();
  }

  function setActiveTag(tag) {
    const next = String(tag ?? "").trim();
    state.activeTag = state.activeTag === next ? "" : next;
    notify();
  }

  function clearTag() {
    if (!state.activeTag) return;
    state.activeTag = "";
    notify();
  }

  function setSortBy(sortBy) {
    const next = VALID_SORTS.has(sortBy) ? sortBy : "curated";
    if (state.sortBy === next) return;
    state.sortBy = next;
    notify();
  }

  function toggleSavedOnly() {
    state.savedOnly = !state.savedOnly;
    notify();
  }

  function setLayout(layout) {
    const next = VALID_LAYOUTS.has(layout) ? layout : "editorial";
    if (state.layout === next) return;
    state.layout = next;
    writeStorage(STORAGE_KEYS.LAYOUT, next);
    notify();
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    writeStorage(STORAGE_KEYS.THEME, state.theme);
    notify();
  }

  function toggleSavedItem(itemId) {
    if (state.savedIds.has(itemId)) {
      state.savedIds.delete(itemId);
    } else {
      state.savedIds.add(itemId);
    }
    writeStorage(STORAGE_KEYS.SAVED_IDS, Array.from(state.savedIds));
    notify();
    return state.savedIds.has(itemId);
  }

  function resetFilters() {
    state.activeCategory = "all";
    state.searchQuery = "";
    state.activeTag = "";
    state.sortBy = "curated";
    state.savedOnly = false;
    notify();
  }

  function openLightboxById(itemId) {
    const filtered = getFilteredItems();
    const index = filtered.findIndex((item) => item.id === itemId);
    if (index === -1) return false;
    state.lightboxOpen = true;
    state.lightboxIndex = index;
    state.activeFilterPreset = "original";
    notify();
    return true;
  }

  function setLightboxIndex(nextIndex) {
    const filtered = getFilteredItems();
    if (filtered.length === 0) {
      closeLightbox();
      return;
    }
    const wrappedIndex = ((nextIndex % filtered.length) + filtered.length) % filtered.length;
    state.lightboxIndex = wrappedIndex;
    notify();
  }

  function closeLightbox() {
    if (!state.lightboxOpen) return;
    state.lightboxOpen = false;
    state.lightboxIndex = -1;
    notify();
  }

  function setFilterPreset(preset) {
    state.activeFilterPreset = preset || "original";
    notify();
  }

  return {
    subscribe,
    getSnapshot,
    setCategory,
    setSearchQuery,
    setActiveTag,
    clearTag,
    setSortBy,
    toggleSavedOnly,
    setLayout,
    toggleTheme,
    toggleSavedItem,
    resetFilters,
    openLightboxById,
    setLightboxIndex,
    closeLightbox,
    setFilterPreset,
  };
}