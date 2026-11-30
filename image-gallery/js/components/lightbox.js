import { copyToClipboard, createElement, getFocusableElements } from "../utils/dom.js";

const ZOOM_STEPS = [1, 1.75, 2.5];

/**
 * Full-screen studio lightbox with focus trap, keyboard navigation, touch swipe,
 * zoom/pan inspection, non-destructive filter presets, and filmstrip sync.
 */
export function initLightbox(elements, store, toast) {
  const {
    root,
    counter,
    title,
    zoomOutBtn,
    zoomResetBtn,
    zoomInBtn,
    zoomLabel,
    saveBtn,
    saveLabel,
    infoBtn,
    downloadBtn,
    closeBtn,
    prevBtn,
    nextBtn,
    stage,
    spinner,
    image,
    drawer,
    drawerCategory,
    drawerTitle,
    drawerDesc,
    specCreator,
    specYear,
    specDims,
    specMedium,
    swatchesContainer,
    tagsContainer,
    filterChips,
    filmstrip,
  } = elements;

  let previouslyFocusedEl = null;
  let zoomIndex = 0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let drawerOpen = window.innerWidth >= 900;
  let currentFilmstripSignature = "";
  let lastRenderedItemId = "";

  function applyTransform() {
    const scale = ZOOM_STEPS[zoomIndex];
    image.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${scale})`;
    image.classList.toggle("is-zoomed", scale > 1);
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
    zoomOutBtn.disabled = zoomIndex === 0;
    zoomInBtn.disabled = zoomIndex === ZOOM_STEPS.length - 1;
  }

  function resetZoom() {
    zoomIndex = 0;
    panX = 0;
    panY = 0;
    applyTransform();
  }

  function zoomIn() {
    if (zoomIndex < ZOOM_STEPS.length - 1) {
      zoomIndex += 1;
      applyTransform();
    }
  }

  function zoomOut() {
    if (zoomIndex > 0) {
      zoomIndex -= 1;
      if (zoomIndex === 0) {
        panX = 0;
        panY = 0;
      }
      applyTransform();
    }
  }

  function toggleDrawer(forceState) {
    drawerOpen = typeof forceState === "boolean" ? forceState : !drawerOpen;
    drawer.hidden = !drawerOpen;
    infoBtn.setAttribute("aria-pressed", String(drawerOpen));
  }

  function preloadAdjacent(items, index) {
    if (items.length <= 1) return;
    const prevIdx = (index - 1 + items.length) % items.length;
    const nextIdx = (index + 1) % items.length;
    [items[prevIdx], items[nextIdx]].forEach((neighbor) => {
      if (!neighbor) return;
      const preloader = new Image();
      preloader.src = neighbor.src;
    });
  }

  function renderFilmstrip(items, activeIndex) {
    const signature = items.map((i) => i.id).join("|");
    if (signature !== currentFilmstripSignature) {
      currentFilmstripSignature = signature;
      const fragment = document.createDocumentFragment();

      items.forEach((item, idx) => {
        const thumbBtn = createElement(
          "button",
          {
            className: "filmstrip-thumb",
            attrs: {
              type: "button",
              "aria-label": `View ${item.title}`,
              "aria-current": idx === activeIndex ? "true" : "false",
            },
            dataset: { filmstripIndex: String(idx) },
          },
          [
            createElement("img", {
              attrs: {
                src: item.src,
                alt: "",
                loading: "lazy",
                decoding: "async",
              },
            }),
          ]
        );
        fragment.appendChild(thumbBtn);
      });

      filmstrip.replaceChildren(fragment);
    } else {
      const buttons = filmstrip.querySelectorAll("[data-filmstrip-index]");
      buttons.forEach((btn) => {
        const idx = Number(btn.dataset.filmstripIndex);
        btn.setAttribute("aria-current", idx === activeIndex ? "true" : "false");
      });
    }

    const activeThumb = filmstrip.querySelector('[aria-current="true"]');
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }

  function renderMetadata(item) {
    drawerCategory.textContent = item.categoryLabel;
    drawerTitle.textContent = item.title;
    drawerDesc.textContent = item.description;
    specCreator.textContent = item.creator;
    specYear.textContent = String(item.year);
    specDims.textContent = `${item.width} × ${item.height}`;
    specMedium.textContent = item.medium;

    const swatchFragment = document.createDocumentFragment();
    item.palette.forEach((hex) => {
      const colorDot = createElement("span", { className: "swatch-color" });
      colorDot.style.backgroundColor = hex;

      const btn = createElement(
        "button",
        {
          className: "swatch-btn",
          attrs: { type: "button", "aria-label": `Copy color ${hex}` },
          dataset: { copyHex: hex },
        },
        [colorDot, createElement("span", { text: hex })]
      );
      swatchFragment.appendChild(btn);
    });
    swatchesContainer.replaceChildren(swatchFragment);

    const tagFragment = document.createDocumentFragment();
    item.tags.forEach((tag) => {
      const btn = createElement("button", {
        className: "drawer-tag-btn",
        attrs: { type: "button" },
        dataset: { filterTag: tag },
        text: `#${tag}`,
      });
      tagFragment.appendChild(btn);
    });
    tagsContainer.replaceChildren(tagFragment);
  }

  function loadLightboxImage(item) {
    if (lastRenderedItemId === item.id) return;
    lastRenderedItemId = item.id;
    resetZoom();
    spinner.hidden = false;
    image.classList.add("is-switching");
    image.alt = item.alt;

    const tempImg = new Image();
    tempImg.onload = () => {
      if (lastRenderedItemId !== item.id) return;
      image.src = item.src;
      spinner.hidden = true;
      image.classList.remove("is-switching");
    };
    tempImg.onerror = () => {
      if (lastRenderedItemId !== item.id) return;
      image.src = item.src;
      spinner.hidden = true;
      image.classList.remove("is-switching");
      toast.show("Unable to load full-resolution preview");
    };
    tempImg.src = item.src;
  }

  function handleKeydown(event) {
    const snapshot = store.getSnapshot();
    if (!snapshot.lightboxOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      store.closeLightbox();
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      store.setLightboxIndex(snapshot.lightboxIndex - 1);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      store.setLightboxIndex(snapshot.lightboxIndex + 1);
      return;
    }

    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomIn();
      return;
    }

    if (event.key === "-") {
      event.preventDefault();
      zoomOut();
      return;
    }

    if (event.key === "0") {
      event.preventDefault();
      resetZoom();
      return;
    }

    if (event.key.toLowerCase() === "i") {
      event.preventDefault();
      toggleDrawer();
      return;
    }

    if (event.key === "Tab") {
      const focusable = getFocusableElements(root);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  document.addEventListener("keydown", handleKeydown);

  closeBtn.addEventListener("click", () => store.closeLightbox());
  prevBtn.addEventListener("click", () => {
    const { lightboxIndex } = store.getSnapshot();
    store.setLightboxIndex(lightboxIndex - 1);
  });
  nextBtn.addEventListener("click", () => {
    const { lightboxIndex } = store.getSnapshot();
    store.setLightboxIndex(lightboxIndex + 1);
  });

  stage.addEventListener("click", (event) => {
    if (event.target === stage) {
      store.closeLightbox();
    }
  });

  zoomInBtn.addEventListener("click", zoomIn);
  zoomOutBtn.addEventListener("click", zoomOut);
  zoomResetBtn.addEventListener("click", resetZoom);
  infoBtn.addEventListener("click", () => toggleDrawer());

  image.addEventListener("dblclick", () => {
    if (zoomIndex === 0) {
      zoomIn();
    } else {
      resetZoom();
    }
  });

  image.addEventListener("pointerdown", (event) => {
    if (ZOOM_STEPS[zoomIndex] <= 1) return;
    isDragging = true;
    dragStartX = event.clientX - panX;
    dragStartY = event.clientY - panY;
    image.classList.add("is-dragging");
    image.setPointerCapture(event.pointerId);
  });

  image.addEventListener("pointermove", (event) => {
    if (!isDragging) return;
    const maxOffset = 220 * ZOOM_STEPS[zoomIndex];
    panX = Math.max(-maxOffset, Math.min(maxOffset, event.clientX - dragStartX));
    panY = Math.max(-maxOffset, Math.min(maxOffset, event.clientY - dragStartY));
    applyTransform();
  });

  const stopDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    image.classList.remove("is-dragging");
  };

  image.addEventListener("pointerup", stopDrag);
  image.addEventListener("pointercancel", stopDrag);

  stage.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1 || ZOOM_STEPS[zoomIndex] > 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchend",
    (event) => {
      if (event.changedTouches.length !== 1 || ZOOM_STEPS[zoomIndex] > 1) return;
      const deltaX = event.changedTouches[0].clientX - touchStartX;
      const deltaY = event.changedTouches[0].clientY - touchStartY;
      if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3) {
        const { lightboxIndex } = store.getSnapshot();
        store.setLightboxIndex(deltaX > 0 ? lightboxIndex - 1 : lightboxIndex + 1);
      }
    },
    { passive: true }
  );

  saveBtn.addEventListener("click", () => {
    const snapshot = store.getSnapshot();
    const item = snapshot.filteredItems[snapshot.lightboxIndex];
    if (!item) return;
    const nowSaved = store.toggleSavedItem(item.id);
    toast.show(nowSaved ? "Saved to your collection" : "Removed from saved");
  });

  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      store.setFilterPreset(chip.dataset.filterPreset);
    });
  });

  filmstrip.addEventListener("click", (event) => {
    const thumb = event.target.closest("[data-filmstrip-index]");
    if (!thumb) return;
    store.setLightboxIndex(Number(thumb.dataset.filmstripIndex));
  });

  swatchesContainer.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-copy-hex]");
    if (!btn) return;
    const hex = btn.dataset.copyHex;
    try {
      await copyToClipboard(hex);
      toast.show(`Copied ${hex} to clipboard`);
    } catch {
      toast.show(`Color code: ${hex}`);
    }
  });

  tagsContainer.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-filter-tag]");
    if (!btn) return;
    const tag = btn.dataset.filterTag;
    store.closeLightbox();
    store.setActiveTag(tag);
    toast.show(`Filtered by #${tag}`);
  });

  function sync(snapshot) {
    const shouldOpen = snapshot.lightboxOpen && snapshot.filteredItems.length > 0;

    if (!shouldOpen) {
      if (!root.hidden) {
        root.classList.remove("is-open");
        root.hidden = true;
        document.body.classList.remove("is-modal-open");
        lastRenderedItemId = "";
        resetZoom();
        if (previouslyFocusedEl && typeof previouslyFocusedEl.focus === "function") {
          previouslyFocusedEl.focus();
          previouslyFocusedEl = null;
        }
      }
      return;
    }

    if (root.hidden) {
      previouslyFocusedEl = document.activeElement;
      root.hidden = false;
      document.body.classList.add("is-modal-open");
      toggleDrawer(window.innerWidth >= 900);
      requestAnimationFrame(() => {
        root.classList.add("is-open");
        closeBtn.focus();
      });
    }

    const item = snapshot.filteredItems[snapshot.lightboxIndex];
    if (!item) return;

    const total = snapshot.filteredItems.length;
    counter.textContent = `${snapshot.lightboxIndex + 1} / ${total}`;
    title.textContent = item.title;

    const isSaved = snapshot.savedIds.has(item.id);
    saveBtn.setAttribute("aria-pressed", String(isSaved));
    saveLabel.textContent = isSaved ? "Saved" : "Save";

    downloadBtn.href = item.src;
    downloadBtn.setAttribute("download", `${item.id}.jpg`);

    prevBtn.disabled = total <= 1;
    nextBtn.disabled = total <= 1;

    image.dataset.filter = snapshot.activeFilterPreset;
    filterChips.forEach((chip) => {
      chip.setAttribute(
        "aria-pressed",
        String(chip.dataset.filterPreset === snapshot.activeFilterPreset)
      );
    });

    loadLightboxImage(item);
    preloadAdjacent(snapshot.filteredItems, snapshot.lightboxIndex);
    renderMetadata(item);
    renderFilmstrip(snapshot.filteredItems, snapshot.lightboxIndex);
  }

  return { sync };
}