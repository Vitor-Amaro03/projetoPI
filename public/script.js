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
      const progress =
        scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0;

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
      { selector: ".cadastro-container", stagger: 0 },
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
        rootMargin: "0px 0px -40px 0px",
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
      timer = setInterval(() => goToSlide(current + 1), 4000);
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
      themeMeta.setAttribute(
        "content",
        theme === "dark" ? "#68574D" : "#eee8de"
      );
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
    const submitBtn = form.querySelector(".btn-principal");
    const status = document.createElement("p");
    status.className = "form-status";
    status.setAttribute("aria-live", "polite");
    form.appendChild(status);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const payload = {
        nome: form.nome.value.trim(),
        sobrenome: form.sobrenome.value.trim(),
        whatsapp: form.whatsapp.value.replace(/\D/g, ""),
        email: form.email.value.trim(),
        lgpd: form.lgpd.checked,
      };

      const textoOriginal = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "ENVIANDO...";
      status.textContent = "";

      try {
        const res = await fetch("http://localhost:3000/api/contato", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.erro || "Erro ao solicitar contato.");
        }

        status.textContent = data.mensagem;
        form.reset();
      } catch (err) {
        status.textContent = err.message || "Erro de conexão com o servidor.";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = textoOriginal;
      }
    });
  }

  function escaparHtml(texto) {
    return String(texto ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function carregarKitnetsHome() {
    const track = document.getElementById("horizontalTrack");
    if (!track) return;

    // Remove cartões antigos mantendo o cabeçalho .horizontal-intro intacto
    track.querySelectorAll(".card, .card-aviso").forEach((el) => el.remove());

    const imagensPadrao = [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=900&q=80",
    ];

    const paginasPorId = {
      1: "./pousada1.html",
      2: "./pousada2.html",
      3: "./pousada3.html",
      4: "./pousada4.html",
    };

    const paginasPorOrdem = [
      "./pousada1.html",
      "./pousada2.html",
      "./pousada3.html",
      "./pousada4.html",
    ];

    try {
      const resposta = await fetch("/api/kitnets");
      const kitnets = await resposta.json();

      if (!resposta.ok || !Array.isArray(kitnets)) {
        track.insertAdjacentHTML(
          "beforeend",
          '<p class="card-aviso">Não foi possível carregar as unidades no momento.</p>'
        );
        return;
      }

      if (kitnets.length === 0) {
        track.insertAdjacentHTML(
          "beforeend",
          '<p class="card-aviso">Nenhuma kitnet disponível no momento.</p>'
        );
        return;
      }

      const cardsHtml = kitnets
        .map((kitnet, index) => {
          const valorFormatado = Number(kitnet.valor_aluguel).toLocaleString(
            "pt-BR",
            {
              style: "currency",
              currency: "BRL",
            }
          );

          const numeroCard = String(index + 1).padStart(2, "0");
          const imagem =
            kitnet.imagem || imagensPadrao[index % imagensPadrao.length];

          const destino =
            paginasPorId[kitnet.id_kitnet] ||
            paginasPorOrdem[index] ||
            "#cadastro";

          return `
        <a class="card" href="${escaparHtml(destino)}">
          <div class="card__media">
            <img
              class="card__img"
              src="${escaparHtml(imagem)}"
              alt="Kitnet no bairro ${escaparHtml(kitnet.bairro)}"
              loading="lazy"
            >
            <span class="card__tag">${numeroCard} / ${escaparHtml(kitnet.disponibilidade)}</span>
          </div>

          <div class="card__info">
            <div class="card__topo">
              <h3 class="card__name">Kitnet ${escaparHtml(kitnet.bairro)}</h3>
              <span class="card__place">${escaparHtml(kitnet.endereco)}, nº ${escaparHtml(kitnet.numero)} – Blumenau, SC</span>
            </div>

            <div class="card__price">
              <span>${valorFormatado} <small>/ mês</small></span>
              <span class="card__cta">Ver detalhes →</span>
            </div>
          </div>
        </a>
      `;
        })
        .join("");

      track.insertAdjacentHTML("beforeend", cardsHtml);

      // Recalcula o tamanho da secção horizontal após inserir os cartões
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
      });
    } catch (erro) {
      console.error("Erro ao carregar kitnets na home:", erro);
      track.insertAdjacentHTML(
        "beforeend",
        '<p class="card-aviso">Erro de conexão com o servidor.</p>'
      );
    }
  }

  document.addEventListener("DOMContentLoaded", carregarKitnetsHome);

  // === ESTADO DE LOGIN NA TOPBAR DA HOME ===
  function atualizarTopbarUsuario() {
    const authContainer = document.getElementById("topbarAuth");
    if (!authContainer) return;

    const usuarioSalvo = sessionStorage.getItem("usuarioLogado");
    const tipoUsuario = sessionStorage.getItem("tipoUsuario");

    if (!usuarioSalvo) {
      authContainer.innerHTML = `
      <a href="./login.html" class="topbar__auth-link">Entrar</a>
      <a href="./cadastro.html" class="topbar__auth-btn">Cadastrar</a>
    `;
      return;
    }

    let usuario = null;
    try {
      usuario = JSON.parse(usuarioSalvo);
    } catch {
      sessionStorage.clear();
      return atualizarTopbarUsuario();
    }

    const primeiroNome = String(usuario?.nome || "Usuário")
      .trim()
      .split(/\s+/)[0]
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const linkAdmin =
      tipoUsuario === "admin"
        ? '<a href="./admin.html" class="topbar__auth-link">Painel Admin</a>'
        : "";

    authContainer.innerHTML = `
    <span class="topbar__user">Olá, ${primeiroNome}</span>
    ${linkAdmin}
    <button type="button" id="btnSairHome" class="topbar__auth-btn">Sair</button>
  `;

    const btnSairHome = document.getElementById("btnSairHome");
    if (btnSairHome) {
      btnSairHome.addEventListener("click", () => {
        sessionStorage.clear();
        atualizarTopbarUsuario();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", atualizarTopbarUsuario);
})();
