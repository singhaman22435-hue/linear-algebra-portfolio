/* ==========================================================================
   Linear Algebra Portfolio — Navigation, Sticky Header, Search & Lightbox JS
   ========================================================================== */

(() => {
  // Conditionally load Popover polyfill only when native support is missing
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }

  const header = document.querySelector(".site-header");
  const headerInner = document.querySelector(".header-inner");
  const menu = document.getElementById("site-menu");
  const menuButton = document.querySelector(".menu-button");
  const sentinel = document.querySelector(".sticky-sentinel");
  const dropdownItems = Array.from(document.querySelectorAll(".nav-dropdown"));

  // ------------------------------------------------------------------------
  // 1. State-aware Sticky Header Fallback (IntersectionObserver on 1px sentinel)
  // ------------------------------------------------------------------------
  if (header && sentinel) {
    const stickyObserver = new IntersectionObserver(
      ([entry]) => {
        header.classList.toggle("is-stuck", !entry.isIntersecting);
      },
      { threshold: [0, 1] }
    );
    stickyObserver.observe(sentinel);
  }

  // ------------------------------------------------------------------------
  // 2. Responsive Navbar + Nested Submenus (ResizeObserver measurement)
  // ------------------------------------------------------------------------
  const hoverCapable = window.matchMedia("(hover: hover)");
  let lastCollapsedWidth = 0;

  function positionSubmenuFallback(trigger, submenu) {
    if (CSS.supports("position-area", "block-end")) return;
    const tRect = trigger.getBoundingClientRect();
    const sRect = submenu.getBoundingClientRect();
    let top = tRect.bottom + 6;
    if (top + sRect.height > window.innerHeight - 8) {
      top = Math.max(8, tRect.top - sRect.height - 6);
    }
    const maxLeft = Math.max(8, window.innerWidth - sRect.width - 8);
    const left = Math.min(Math.max(8, tRect.left), maxLeft);
    submenu.style.top = `${top}px`;
    submenu.style.left = `${left}px`;
  }

  function syncNavLayout() {
    if (!header || !headerInner || !menu) return;

    const currentWidth = header.getBoundingClientRect().width;
    const isCurrentlyWide = header.classList.contains("is-wide");
    if (!isCurrentlyWide && currentWidth <= lastCollapsedWidth && lastCollapsedWidth > 0) {
      return;
    }

    const menuWasOpen = !isCurrentlyWide && menu.matches(":popover-open, .\\:popover-open");
    header.classList.add("is-measuring");

    // Temporarily show inline layout to measure true natural scrollWidth
    header.classList.add("is-wide");
    menu.removeAttribute("popover");
    dropdownItems.forEach((item) => {
      const submenu = item.querySelector(".dropdown-list");
      const trigger = item.querySelector(".dropdown-trigger");
      if (submenu) {
        submenu.removeAttribute("popover");
        submenu.hidden = true;
      }
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    });

    const fitsWide = headerInner.scrollWidth <= headerInner.clientWidth + 1;

    if (fitsWide) {
      lastCollapsedWidth = 0;
      header.classList.add("is-wide");
      menu.removeAttribute("popover");
      dropdownItems.forEach((item) => {
        const submenu = item.querySelector(".dropdown-list");
        const trigger = item.querySelector(".dropdown-trigger");
        if (submenu) {
          submenu.setAttribute("popover", "auto");
          submenu.hidden = false;
        }
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      });
    } else {
      lastCollapsedWidth = currentWidth;
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      dropdownItems.forEach((item) => {
        const submenu = item.querySelector(".dropdown-list");
        const trigger = item.querySelector(".dropdown-trigger");
        if (submenu) {
          submenu.removeAttribute("popover");
          submenu.hidden = true;
        }
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      });

      if (menuWasOpen && typeof menu.showPopover === "function") {
        try {
          menu.showPopover();
        } catch {
          // Ignore if already open or detached
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  }

  // Wire nested dropdown behavior (wide popover vs narrow inline disclosure)
  dropdownItems.forEach((item) => {
    const trigger = item.querySelector(".dropdown-trigger");
    const submenu = item.querySelector(".dropdown-list");
    if (!trigger || !submenu) return;

    let isHoverPreview = false;

    submenu.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      trigger.setAttribute("aria-expanded", String(open));
      if (!open) {
        isHoverPreview = false;
      } else if (header?.classList.contains("is-wide")) {
        positionSubmenuFallback(trigger, submenu);
      }
    });

    trigger.addEventListener("click", (event) => {
      if (!header) return;
      if (header.classList.contains("is-wide")) {
        if (isHoverPreview && submenu.matches(":popover-open, .\\:popover-open")) {
          isHoverPreview = false;
          event.preventDefault();
        }
      } else {
        event.preventDefault();
        const willOpen = submenu.hidden;
        submenu.hidden = !willOpen;
        trigger.setAttribute("aria-expanded", String(willOpen));
      }
    });

    item.addEventListener("pointerenter", (event) => {
      if (
        header?.classList.contains("is-wide") &&
        hoverCapable.matches &&
        event.pointerType !== "touch" &&
        typeof submenu.showPopover === "function" &&
        !submenu.matches(":popover-open, .\\:popover-open")
      ) {
        try {
          isHoverPreview = true;
          submenu.showPopover({ source: trigger });
        } catch {
          try {
            submenu.showPopover();
          } catch {
            // Fallback ignored
          }
        }
      }
    });

    item.addEventListener("pointerleave", () => {
      if (
        header?.classList.contains("is-wide") &&
        isHoverPreview &&
        typeof submenu.hidePopover === "function" &&
        submenu.matches(":popover-open, .\\:popover-open")
      ) {
        try {
          submenu.hidePopover();
        } catch {
          // Ignore
        }
        isHoverPreview = false;
      }
    });

    item.addEventListener("focusout", (event) => {
      if (
        header?.classList.contains("is-wide") &&
        event.relatedTarget &&
        !item.contains(event.relatedTarget) &&
        typeof submenu.hidePopover === "function" &&
        submenu.matches(":popover-open, .\\:popover-open")
      ) {
        try {
          submenu.hidePopover();
        } catch {
          // Ignore
        }
        isHoverPreview = false;
      }
    });
  });

  if (header && menu && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => syncNavLayout());
    ro.observe(header);
    ro.observe(menu);
  }
  syncNavLayout();

  // ------------------------------------------------------------------------
  // 3. Portfolio Search Modal (<dialog closedby="any"> + boundary fallback)
  // ------------------------------------------------------------------------
  const SEARCH_INDEX = [
    { page: "Self Introduction", url: "index.html", title: "About Tanaz Sanadi — BCA 2nd Year Portfolio", keywords: "tanaz sanadi bca introduction goals strengths kletech" },
    { page: "Course Introduction", url: "course-introduction.html", title: "Course Metadata, Outcomes (CO1–CO5) & Evaluation Scheme", keywords: "25ebcb201 25ecib201 course intro importance objective isa esa credits" },
    { page: "Unit 1", url: "unit1.html", title: "Unit 1 Overview: Matrices & System of Linear Equations", keywords: "unit 1 matrices system linear equations python lab 12 hrs" },
    { page: "Chapter 1", url: "unit1-chapter1.html", title: "Chapter 1: Types of Matrices, Operations & Transpose", keywords: "diagonal scalar identity symmetric skew upper lower triangular multiplication" },
    { page: "Chapter 1", url: "unit1-chapter1.html#echelon-rank", title: "Chapter 1: Elementary Row Operations, REF, RREF & Rank", keywords: "echelon form ref rref rank pivot non-zero rows row reduction" },
    { page: "Chapter 1", url: "unit1-chapter1.html#determinant-inverse", title: "Chapter 1: Determinants, Adjoint & Matrix Inverse", keywords: "determinant cofactor adjugate inverse gauss-jordan singular" },
    { page: "Chapter 2", url: "unit1-chapter2.html", title: "Chapter 2: Consistency Rank Test, Gauss & Gauss-Jordan", keywords: "consistency unique infinite inconsistent augmented matrix gauss elimination jordan" },
    { page: "Chapter 2", url: "unit1-chapter2.html#gauss-seidel", title: "Chapter 2: Gauss-Seidel Iterative Method & Diagonal Dominance", keywords: "gauss seidel iterative diagonally dominant convergence" },
    { page: "Chapter 2", url: "unit1-chapter2.html#eigen-power", title: "Chapter 2: Eigenvalues, Eigenvectors, Power Method & Markov Chain", keywords: "eigenvalue eigenvector characteristic equation power method dominant markov pagerank" },
    { page: "Unit 2", url: "unit2.html", title: "Unit 2 Overview: Vector Spaces & Graph Theory", keywords: "unit 2 vector space graph theory python lab" },
    { page: "Chapter 3", url: "unit2-chapter3.html", title: "Chapter 3: Vector Spaces, Subspaces & Linear Span", keywords: "vector space 10 axioms subspace linear combination spanning set" },
    { page: "Chapter 3", url: "unit2-chapter3.html#basis-dimension", title: "Chapter 3: Linear Independence, Basis, Dimension & Row Space", keywords: "linearly dependent independent basis dimension row space direct sum coordinates rgb" },
    { page: "Chapter 4", url: "unit2-chapter4.html", title: "Chapter 4: Graph Definitions, Handshaking Theorem & Special Graphs", keywords: "graph degree handshaking complete cycle wheel bipartite regular complement adjacency incidence" },
    { page: "Chapter 4", url: "unit2-chapter4.html#euler-planar-color", title: "Chapter 4: Isomorphism, Euler/Hamilton, Planarity & Graph Coloring", keywords: "isomorphism euler circuit trail hamilton dirac ore planar kuratowski chromatic polynomial four color" },
    { page: "Unit 3", url: "unit3.html", title: "Unit 3 Overview: Trees, Optimization and Matching", keywords: "unit 3 trees optimization matching python lab" },
    { page: "Chapter 5", url: "unit3-chapter5.html", title: "Chapter 5: Trees, Rooted m-ary Trees & BST Sorting", keywords: "tree leaves rooted binary m-ary bst binary search tree n=mi+1" },
    { page: "Chapter 5", url: "unit3-chapter5.html#traversals-mst", title: "Chapter 5: Traversals, Huffman Codes, Spanning Trees, Kruskal, Prim & Dijkstra", keywords: "preorder inorder postorder huffman prefix spanning cayley kruskal prim mst dijkstra shortest path" },
    { page: "Lab Assessment", url: "lab-assessment.html", title: "Lab Assessment: Python Programs (NumPy, SymPy, NetworkX) & Outputs", keywords: "lab python numpy sympy networkx rref rank determinant inverse screenshots" }
  ];

  function addBackdropLightDismissFallback(dialog) {
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  }

  const searchDialog = document.getElementById("search-dialog");
  const searchOpenBtn = document.querySelector(".search-open-btn");
  const searchInput = document.getElementById("portfolio-search-input");
  const searchResultsEl = document.getElementById("portfolio-search-results");

  function renderSearchResults(query) {
    if (!searchResultsEl) return;
    const q = query.trim().toLowerCase();
    const matches = q
      ? SEARCH_INDEX.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.page.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q)
        )
      : SEARCH_INDEX.slice(0, 8);

    searchResultsEl.innerHTML = "";
    if (matches.length === 0) {
      const li = document.createElement("li");
      li.textContent = "No matching topics found. Try keywords like Matrix, Gauss, Vector, Euler, Kruskal, or Lab.";
      searchResultsEl.appendChild(li);
      return;
    }

    matches.forEach((item) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.className = "search-result-link";
      link.href = item.url;

      const badge = document.createElement("div");
      badge.className = "search-result-page";
      badge.textContent = item.page;

      const title = document.createElement("div");
      title.className = "search-result-title";
      title.textContent = item.title;

      link.append(badge, title);
      li.appendChild(link);
      searchResultsEl.appendChild(li);
    });
  }

  if (searchDialog && searchOpenBtn) {
    addBackdropLightDismissFallback(searchDialog);
    searchOpenBtn.addEventListener("click", () => {
      renderSearchResults(searchInput ? searchInput.value : "");
      searchDialog.showModal();
      searchInput?.focus();
    });
    searchInput?.addEventListener("input", () => {
      renderSearchResults(searchInput.value);
    });
  }

  // ------------------------------------------------------------------------
  // 4. Diagram / Lab Screenshot Lightbox Modal
  // ------------------------------------------------------------------------
  const lightboxDialog = document.getElementById("lightbox-dialog");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");

  if (lightboxDialog && lightboxImg && lightboxCaption) {
    addBackdropLightDismissFallback(lightboxDialog);
    document.querySelectorAll(".diagram-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const img = trigger.querySelector("img");
        if (!img) return;
        lightboxImg.src = img.currentSrc || img.src;
        lightboxImg.alt = img.alt;
        const figCaption = trigger.closest("figure")?.querySelector("figcaption");
        lightboxCaption.textContent = figCaption ? figCaption.textContent : img.alt;
        lightboxDialog.showModal();
      });
    });
  }

  // ------------------------------------------------------------------------
  // 5. Copy Code Buttons on Lab Assessment Snippets
  // ------------------------------------------------------------------------
  document.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.closest(".code-figure")?.querySelector("code");
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code.textContent.trim());
        const prev = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => {
          btn.textContent = prev;
        }, 1600);
      } catch {
        btn.textContent = "Select & Ctrl+C";
      }
    });
  });

  // Ensure accessible keyboard skip / menu focus doesn't leave old popovers dangling
  if (menuButton && menu) {
    menu.addEventListener("toggle", (e) => {
      menuButton.setAttribute("aria-expanded", String(e.newState === "open"));
    });
  }
})();
