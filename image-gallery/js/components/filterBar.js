import { createElement } from "../utils/dom.js";
import { debounce } from "../utils/debounce.js";

/**
 * Manages category pills, debounced search input, sort select, saved filter, and layout switcher.
 */
export function initFilterBar(elements, store) {
  const {
    categoryNav,
    searchInput,
    searchClearBtn,
    searchKbdHint,
    sortSelect,
    savedFilterBtn,
    layoutButtons,
    clearTagBtn,
    resetFiltersBtn,
    emptyResetBtn,
  } = elements;

  function renderCategories(snapshot) {
    const fragment = document.createDocumentFragment();
    for (const cat of snapshot.categories) {
      const isActive = snapshot.activeCategory === cat.id;
      const count = snapshot.categoryCounts[cat.id] ?? 0;

      const btn = createElement(
        "button",
        {
          className: "category-pill",
          attrs: {
            type: "button",
            "aria-pressed": String(isActive),
          },
          dataset: { categoryId: cat.id },
        },
        [
          createElement("span", { text: cat.label }),
          createElement("span", { className: "category-count", text: String(count) }),
        ]
      );

      fragment.appendChild(btn);
    }
    categoryNav.replaceChildren(fragment);
  }

  categoryNav.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-category-id]");
    if (!btn) return;
    store.setCategory(btn.dataset.categoryId);
  });

  const debouncedSearch = debounce((value) => {
    store.setSearchQuery(value);
  }, 160);

  searchInput.addEventListener("input", (event) => {
    const value = event.target.value;
    searchClearBtn.hidden = value.length === 0;
    searchKbdHint.hidden = value.length > 0;
    debouncedSearch(value);
  });

  searchClearBtn.addEventListener("click", () => {
    debouncedSearch.cancel();
    searchInput.value = "";
    searchClearBtn.hidden = true;
    searchKbdHint.hidden = false;
    store.setSearchQuery("");
    searchInput.focus();
  });

  sortSelect.addEventListener("change", (event) => {
    store.setSortBy(event.target.value);
  });

  savedFilterBtn.addEventListener("click", () => {
    store.toggleSavedOnly();
  });

  layoutButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      store.setLayout(btn.dataset.layoutOption);
    });
  });

  clearTagBtn.addEventListener("click", () => {
    store.clearTag();
  });

  const handleReset = () => {
    debouncedSearch.cancel();
    searchInput.value = "";
    searchClearBtn.hidden = true;
    searchKbdHint.hidden = false;
    store.resetFilters();
  };

  resetFiltersBtn.addEventListener("click", handleReset);
  emptyResetBtn.addEventListener("click", handleReset);

  function sync(snapshot) {
    renderCategories(snapshot);

    if (document.activeElement !== searchInput && searchInput.value !== snapshot.searchQuery) {
      searchInput.value = snapshot.searchQuery;
    }
    const hasText = searchInput.value.length > 0;
    searchClearBtn.hidden = !hasText;
    searchKbdHint.hidden = hasText;

    sortSelect.value = snapshot.sortBy;
    savedFilterBtn.setAttribute("aria-pressed", String(snapshot.savedOnly));

    layoutButtons.forEach((btn) => {
      const isSelected = btn.dataset.layoutOption === snapshot.layout;
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  return { sync };
}