(() => {
  "use strict";

  // BARRA SUPERIOR AO ROLAR
  const topbar = document.getElementById("topbar");

  if (topbar) {
    const updateTopbar = () => {
      topbar.classList.toggle("is-scrolled", window.scrollY > 40);
    };

    window.addEventListener("scroll", updateTopbar, { passive: true });
    updateTopbar();
  }

  // SCROLL HORIZONTAL NA SEÇÃO DE KITNETS (MUDANÇA DE EIXO)
  const hSection = document.querySelector(".horizontal-section");
  const hTrack = document.getElementById("horizontalTrack");
  const hFill = document.getElementById("horizontalFill");

  if (hSection && hTrack) {
    let maxTranslate = 0;
    let ticking = false;

    function updateHorizontalLayout() {
      if (window.innerWidth <= 850) {
        hSection.style.height = "";
        hTrack.style.transform = "";
        maxTranslate = 0;
        return;
      }

      maxTranslate = Math.max(0, hTrack.scrollWidth - window.innerWidth);
      hSection.style.height = `${window.innerHeight + maxTranslate}px`;
      updateHorizontalPosition();
    }

    function updateHorizontalPosition() {
      ticking = false;

      if (window.innerWidth <= 850 || maxTranslate <= 0) return;

      const rect = hSection.getBoundingClientRect();
      const scrollable = hSection.offsetHeight - window.innerHeight;
      const progress = scrollable > 0
        ? Math.min(1, Math.max(0, -rect.top / scrollable))
        : 0;

      const offsetX = progress * maxTranslate;
      hTrack.style.transform = `translate3d(-${offsetX.toFixed(2)}px, 0, 0)`;

      if (hFill) {
        hFill.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
    }

    function onHorizontalScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateHorizontalPosition);
      }
    }

    window.addEventListener("scroll", onHorizontalScroll, { passive: true });
    window.addEventListener("resize", updateHorizontalLayout);
    window.addEventListener("load", updateHorizontalLayout);
    updateHorizontalLayout();
  }

  // REVELAÇÃO SUAVE AO ROLAR (TEXTOS E SEÇÕES VERTICAIS)
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (!reduceMotion && "IntersectionObserver" in window) {
    const revealGroups = [
      { selector: "#blumenau .secao-header > *", stagger: 90 },
      { selector: ".carrossel-controles", stagger: 0 },
      { selector: ".blumenau-carrossel", stagger: 0 },
      { selector: ".manifesto__inner > *", stagger: 100 },
      { selector: ".cadastro-container", stagger: 0 }
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const el = entry.target;
          const delay = Number(el.dataset.revealDelay || 0);

          el.classList.add("is-visible");
          observer.unobserve(el);

          setTimeout(() => {
            el.classList.remove("reveal", "is-visible");
            el.style.removeProperty("--reveal-delay");
          }, delay + 900);
        });
      },
      {
        threshold: 0.14,
        rootMargin: "0px 0px -40px 0px"
      }
    );

    revealGroups.forEach(({ selector, stagger }) => {
      const elements = document.querySelectorAll(selector);

      elements.forEach((el, index) => {
        const delay = index * stagger;
        el.classList.add("reveal");
        el.dataset.revealDelay = String(delay);
        if (delay > 0) {
          el.style.setProperty("--reveal-delay", `${delay}ms`);
        }
        observer.observe(el);
      });
    });
  }

  // CARROSSEL DE BLUMENAU
  const carrossel = document.getElementById("blumenauCarrossel");

  if (carrossel) {
    const track = carrossel.querySelector(".carrossel-track");
    const slides = [...carrossel.querySelectorAll(".carrossel-slide")];
    const dots = [...carrossel.querySelectorAll(".carrossel-dots .dot")];
    const prev = document.querySelector("#blumenau .carrossel-btn.prev");
    const next = document.querySelector("#blumenau .carrossel-btn.next");
    const contador = document.getElementById("carrosselContador");

    let current = 0;
    let timer = null;
    let touchStartX = 0;

    function goToSlide(index) {
      current = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;

      slides.forEach((slide, i) => {
        slide.classList.toggle("ativo", i === current);
      });

      dots.forEach((dot, i) => {
        dot.classList.toggle("ativo", i === current);
      });

      if (contador) {
        const atual = String(current + 1).padStart(2, "0");
        const total = String(slides.length).padStart(2, "0");
        contador.textContent = `${atual} / ${total}`;
      }
    }

    function startAutoplay() {
      stopAutoplay();
      timer = setInterval(() => goToSlide(current + 1), 6000);
    }

    function stopAutoplay() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    prev?.addEventListener("click", () => {
      goToSlide(current - 1);
      startAutoplay();
    });

    next?.addEventListener("click", () => {
      goToSlide(current + 1);
      startAutoplay();
    });

    dots.forEach((dot, i) => {
      dot.addEventListener("click", () => {
        goToSlide(i);
        startAutoplay();
      });
    });

    carrossel.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0].screenX;
      },
      { passive: true }
    );

    carrossel.addEventListener(
      "touchend",
      (e) => {
        const diff = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(diff) > 45) {
          goToSlide(diff < 0 ? current + 1 : current - 1);
          startAutoplay();
        }
      },
      { passive: true }
    );

    carrossel.addEventListener("mouseenter", stopAutoplay);
    carrossel.addEventListener("mouseleave", startAutoplay);

    goToSlide(0);
    startAutoplay();
  }

  // TEMA CLARO E ESCURO
  const themeBtn = document.getElementById("themeBtn");
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function getSavedTheme() {
    try {
      return localStorage.getItem("theme") || "light";
    } catch {
      return "light";
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);

    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Ignora erro de armazenamento em modo restrito
    }

    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#68574D" : "#eee8de");
    }

    if (themeBtn) {
      themeBtn.textContent = theme === "dark" ? "Claro" : "Escuro";
      themeBtn.setAttribute(
        "aria-label",
        theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
      );
    }
  }

  applyTheme(getSavedTheme());

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });
  }

  // MÁSCARA DE WHATSAPP E ENVIO DO FORMULÁRIO
  const whatsappInput = document.getElementById("whatsapp");

  if (whatsappInput) {
    whatsappInput.addEventListener("input", (e) => {
      let v = e.target.value.replace(/\D/g, "").slice(0, 11);
      if (v.length > 6) {
        v = `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
      } else if (v.length > 2) {
        v = `(${v.slice(0, 2)}) ${v.slice(2)}`;
      }
      e.target.value = v;
    });
  }

  const form = document.querySelector("#cadastro form");

  if (form) {
    const status = document.createElement("p");
    status.className = "form-status";
    status.setAttribute("aria-live", "polite");
    form.appendChild(status);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nome = form.nome.value.trim();
      status.textContent = `Obrigado, ${nome}! Recebemos seus dados e entraremos em contato em breve.`;
      form.reset();
    });
  }
})();