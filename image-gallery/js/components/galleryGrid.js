import { createElement } from "../utils/dom.js";

/**
 * Renders the responsive gallery grid with skeleton placeholders,
 * IntersectionObserver lazy loading, image decode transitions, and error recovery.
 */
export function initGalleryGrid(elements, store, toast) {
  const { grid, emptyState, resultsSummary, activeTagChip, activeTagLabel, resetFiltersBtn, liveAnnouncer } =
    elements;

  let currentRenderedSignature = "";
  let observer = null;

  function ensureObserver() {
    if (observer) observer.disconnect();
    if (!("IntersectionObserver" in window)) return null;

    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const img = entry.target;
          observer.unobserve(img);
          loadCardImage(img);
        }
      },
      { rootMargin: "180px 0px" }
    );
    return observer;
  }

  function loadCardImage(img) {
    const src = img.dataset.src;
    if (!src || img.dataset.loadingStarted === "true") return;
    img.dataset.loadingStarted = "true";

    const mediaWrap = img.closest(".card-media");
    const errorBox = mediaWrap?.querySelector(".card-error");
    if (errorBox) errorBox.hidden = true;
    mediaWrap?.classList.add("is-loading");
    mediaWrap?.classList.remove("has-error", "is-loaded");

    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Ignore decode rejection for already-painted frames
      }
      mediaWrap?.classList.remove("is-loading");
      mediaWrap?.classList.add("is-loaded");
    };

    img.onerror = () => {
      mediaWrap?.classList.remove("is-loading", "is-loaded");
      mediaWrap?.classList.add("has-error");
      if (errorBox) errorBox.hidden = false;
    };

    img.src = src;
  }

  function renderSkeletons(count = 8) {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const card = createElement("div", { className: "skeleton-card", attrs: { "aria-hidden": "true" } }, [
        createElement("div", { className: "skeleton-thumb" }),
        createElement("div", { className: "skeleton-lines" }, [
          createElement("div", { className: "skeleton-line" }),
          createElement("div", { className: "skeleton-line skeleton-line--short" }),
        ]),
      ]);
      fragment.appendChild(card);
    }
    grid.replaceChildren(fragment);
  }

  function buildBookmarkIcon(isSaved) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", isSaved ? "currentColor" : "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z");
    svg.appendChild(path);
    return svg;
  }

  function buildCard(item, index, isSaved) {
    const classes = ["gallery-card"];
    if (item.featured) classes.push("is-featured");
    if (item.orientation === "portrait") classes.push("is-portrait");

    const img = createElement("img", {
      className: "card-image",
      attrs: {
        alt: item.alt,
        loading: "lazy",
        decoding: "async",
        width: String(item.width),
        height: String(item.height),
      },
      dataset: { src: item.src },
    });

    const retryBtn = createElement("button", {
      className: "retry-btn",
      attrs: { type: "button" },
      dataset: { retryId: item.id },
      text: "Retry image",
    });

    const errorFallback = createElement(
      "div",
      { className: "card-error", attrs: { hidden: "" } },
      [
        createElement("span", { text: "Preview unavailable" }),
        retryBtn,
      ]
    );

    const saveBtn = createElement(
      "button",
      {
        className: "card-save-btn",
        attrs: {
          type: "button",
          "aria-pressed": String(isSaved),
          "aria-label": isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`,
        },
        dataset: { saveId: item.id },
      },
      [buildBookmarkIcon(isSaved)]
    );

    const openTrigger = createElement("button", {
      className: "card-open-trigger",
      attrs: {
        type: "button",
        "aria-label": `Inspect ${item.title} in lightbox`,
      },
      dataset: { openId: item.id },
    });

    const media = createElement("div", { className: "card-media is-loading" }, [
      img,
      errorFallback,
      createElement("div", { className: "card-overlay", attrs: { "aria-hidden": "true" } }),
      createElement("div", { className: "card-top-actions" }, [
        createElement("span", { className: "card-badge", text: item.categoryLabel }),
        saveBtn,
      ]),
      openTrigger,
    ]);

    const paletteDots = createElement(
      "div",
      { className: "card-palette", attrs: { "aria-hidden": "true" } },
      item.palette.slice(0, 3).map((hex) => {
        const dot = createElement("span", { className: "palette-dot" });
        dot.style.backgroundColor = hex;
        return dot;
      })
    );

    const caption = createElement("figcaption", { className: "card-caption" }, [
      createElement("div", {}, [
        createElement("h2", { className: "card-title", text: item.title }),
        createElement("p", {
          className: "card-meta-line",
          text: `${item.creator} · ${item.year}`,
        }),
      ]),
      paletteDots,
    ]);

    const article = createElement(
      "article",
      {
        className: classes.join(" "),
        dataset: { itemId: item.id },
      },
      [createElement("figure", { className: "card-figure" }, [media, caption])]
    );

    article.style.setProperty("--stagger-index", String(index));
    return { article, img };
  }

  function updateSavedButtonsInPlace(savedIds) {
    const saveButtons = grid.querySelectorAll("[data-save-id]");
    saveButtons.forEach((btn) => {
      const id = btn.dataset.saveId;
      const isSaved = savedIds.has(id);
      btn.setAttribute("aria-pressed", String(isSaved));
      btn.replaceChildren(buildBookmarkIcon(isSaved));
    });
  }

  function updateSummary(snapshot) {
    const total = snapshot.allItems.length;
    const shown = snapshot.filteredItems.length;

    resultsSummary.replaceChildren(
      document.createTextNode("Showing "),
      createElement("strong", { text: String(shown) }),
      document.createTextNode(` of ${total} curated works`)
    );

    if (snapshot.activeTag) {
      activeTagLabel.textContent = `#${snapshot.activeTag}`;
      activeTagChip.hidden = false;
    } else {
      activeTagChip.hidden = true;
    }

    resetFiltersBtn.hidden = !snapshot.hasActiveFilters;
    liveAnnouncer.textContent = `Showing ${shown} of ${total} images.`;
  }

  grid.addEventListener("click", (event) => {
    const saveBtn = event.target.closest("[data-save-id]");
    if (saveBtn) {
      event.stopPropagation();
      const id = saveBtn.dataset.saveId;
      const nowSaved = store.toggleSavedItem(id);
      toast.show(nowSaved ? "Saved to your collection" : "Removed from saved");
      return;
    }

    const retryBtn = event.target.closest("[data-retry-id]");
    if (retryBtn) {
      event.stopPropagation();
      const card = retryBtn.closest(".gallery-card");
      const img = card?.querySelector(".card-image");
      if (img) {
        img.dataset.loadingStarted = "false";
        loadCardImage(img);
      }
      return;
    }

    const openBtn = event.target.closest("[data-open-id]");
    if (openBtn) {
      store.openLightboxById(openBtn.dataset.openId);
    }
  });

  function sync(snapshot) {
    grid.dataset.layout = snapshot.layout;
    updateSummary(snapshot);

    const signature = snapshot.filteredItems.map((i) => i.id).join("|");
    if (signature === currentRenderedSignature) {
      updateSavedButtonsInPlace(snapshot.savedIds);
      return;
    }

    currentRenderedSignature = signature;

    if (snapshot.filteredItems.length === 0) {
      if (observer) observer.disconnect();
      grid.replaceChildren();
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    const io = ensureObserver();
    const fragment = document.createDocumentFragment();
    const imagesToLoad = [];

    snapshot.filteredItems.forEach((item, index) => {
      const { article, img } = buildCard(item, index, snapshot.savedIds.has(item.id));
      fragment.appendChild(article);
      imagesToLoad.push(img);
    });

    grid.replaceChildren(fragment);

    if (io) {
      imagesToLoad.forEach((img) => io.observe(img));
    } else {
      imagesToLoad.forEach(loadCardImage);
    }
  }

  return { renderSkeletons, sync };
}