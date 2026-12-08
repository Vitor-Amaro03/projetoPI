(() => {
  "use strict";

  // Mantém o mesmo tema claro/escuro escolhido no site
  try {
    const temaSalvo =
      localStorage.getItem("theme") || localStorage.getItem("tema") || "light";
    document.documentElement.setAttribute("data-theme", temaSalvo);
    document.body.classList.toggle("dark", temaSalvo === "dark");
  } catch {
    // Ignora erro em modo restrito
  }

  const formReserva = document.querySelector(".reserva form");
  const inputEntrada = document.getElementById("entrada");
  const inputSaida = document.getElementById("saida");
  const btnReservar = formReserva?.querySelector('button[type="submit"]');

  if (!formReserva || !inputEntrada || !inputSaida) return;

  // Impede selecionar datas no passado
  const hoje = new Date().toISOString().split("T")[0];
  inputEntrada.min = hoje;
  inputSaida.min = hoje;

  // Ao escolher a entrada, ajusta o mínimo da saída
  inputEntrada.addEventListener("change", () => {
    if (inputEntrada.value) {
      inputSaida.min = inputEntrada.value;
      if (inputSaida.value && inputSaida.value <= inputEntrada.value) {
        inputSaida.value = "";
      }
    }
  });

  // Cria área de feedback abaixo do botão sem precisar alterar o HTML/CSS
  const feedback = document.createElement("p");
  feedback.setAttribute("aria-live", "polite");
  feedback.style.marginTop = "14px";
  feedback.style.fontSize = "0.82rem";
  feedback.style.lineHeight = "1.5";
  feedback.style.minHeight = "1.2em";
  formReserva.appendChild(feedback);

  function mostrarMensagem(texto, erro = false) {
    feedback.textContent = texto;
    feedback.style.color = erro ? "#b44335" : "var(--accent)";
  }

  formReserva.addEventListener("submit", async (e) => {
    e.preventDefault();
    mostrarMensagem("");

    // 1. Confere se o usuário está logado
    const usuarioSalvo = sessionStorage.getItem("usuarioLogado");
    if (!usuarioSalvo) {
      mostrarMensagem(
        "Você precisa entrar na sua conta para reservar. Redirecionando...",
        true
      );
      setTimeout(() => {
        window.location.href = "./login.html";
      }, 1600);
      return;
    }

    let usuario = null;
    try {
      usuario = JSON.parse(usuarioSalvo);
    } catch {
      sessionStorage.clear();
      window.location.href = "./login.html";
      return;
    }

    // 2. Valida as datas escolhidas
    const entrada = inputEntrada.value;
    const saida = inputSaida.value;

    if (!entrada || !saida) {
      mostrarMensagem("Preencha a data de entrada e a data de saída.", true);
      return;
    }

    if (saida <= entrada) {
      mostrarMensagem(
        "A data de saída deve ser posterior à data de entrada.",
        true
      );
      return;
    }

    // 3. Captura o nome e preço exibidos na página atual
    const nomeKitnet =
      document.querySelector(".cabecalho h1")?.textContent.trim() || "Kitnet";
    const precoKitnet =
      document
        .querySelector(".reserva .preco")
        ?.textContent.replace(/\s+/g, " ")
        .trim() || "";

    const textoOriginal = btnReservar.textContent;
    btnReservar.disabled = true;
    btnReservar.textContent = "ENVIANDO...";

    try {
      const resposta = await fetch("/api/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: usuario.id,
          email: usuario.email,
          nome: usuario.nome,
          telefone: usuario.telefone,
          kitnet: nomeKitnet,
          id_kitnet: idKitnet,
          preco: precoKitnet,
          entrada,
          saida,
        }),
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        mostrarMensagem(
          dados.erro || "Não foi possível enviar a reserva.",
          true
        );
        return;
      }

      mostrarMensagem(dados.mensagem || "Solicitação de reserva feita! Confira seu email");
      formReserva.reset();
    } catch (erro) {
      console.error("Erro ao enviar reserva:", erro);
      mostrarMensagem("Erro de conexão com o servidor.", true);
    } finally {
      btnReservar.disabled = false;
      btnReservar.textContent = textoOriginal;
    }
  });

  const matchArquivo = window.location.pathname.match(/pousada(\d+)\.html/i);
  const idKitnet = Number(
    formReserva.dataset.kitnetId || (matchArquivo ? matchArquivo[1] : 0)
  );
})();
