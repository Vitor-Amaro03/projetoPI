(() => {
  "use strict";

  // 1. Tema claro / escuro
  const themeBtn = document.getElementById("themeBtn");
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function aplicarTema(escuro) {
    document.body.classList.toggle("dark", escuro);
    document.body.classList.toggle("dark-mode", escuro);
    document.documentElement.setAttribute("data-theme", escuro ? "dark" : "light");

    if (themeMeta) {
      themeMeta.setAttribute("content", escuro ? "#68574d" : "#eee8de");
    }
    if (themeBtn) {
      themeBtn.textContent = escuro ? "Claro" : "Escuro";
    }
  }

  const temaSalvo = localStorage.getItem("tema") || localStorage.getItem("theme");
  aplicarTema(temaSalvo === "dark");

  themeBtn?.addEventListener("click", () => {
    const ativarEscuro = !document.body.classList.contains("dark");
    aplicarTema(ativarEscuro);
    localStorage.setItem("tema", ativarEscuro ? "dark" : "light");
    localStorage.setItem("theme", ativarEscuro ? "dark" : "light");
  });

  // 2. Elementos das duas etapas
  const etapaSolicitar = document.getElementById("etapa-solicitar");
  const etapaNovaSenha = document.getElementById("etapa-nova-senha");

  const formSolicitar = document.getElementById("form-solicitar-codigo");
  const inputEmail = document.getElementById("redefinir-email");
  const msgSolicitar = document.getElementById("mensagem-solicitar");
  const btnEnviarCodigo = document.getElementById("btn-enviar-codigo");

  const formRedefinir = document.getElementById("form-redefinir");
  const descRedefinir = document.getElementById("redefinir-descricao");
  const inputCodigo = document.getElementById("redefinir-codigo");
  const inputNovaSenha = document.getElementById("nova-senha");
  const inputConfirmar = document.getElementById("confirmar-senha");
  const msgRedefinir = document.getElementById("mensagem-redefinir");
  const btnRedefinir = document.getElementById("btn-redefinir");
  const btnReenviar = document.getElementById("btn-reenviar-redefinicao");
  const btnTrocarEmail = document.getElementById("btn-trocar-email");

  let emailEmVerificacao = "";
  let cooldownTimer = null;

  // Preenche automaticamente o e-mail se veio do link no login
  const params = new URLSearchParams(window.location.search);
  const emailUrl = params.get("email");
  if (emailUrl && inputEmail) {
    inputEmail.value = emailUrl;
  }

  function setFeedback(el, texto, sucesso = false) {
    if (!el) return;
    el.textContent = texto;
    el.classList.toggle("sucesso", sucesso);
  }

  function iniciarCooldown(segundos = 30) {
    if (!btnReenviar) return;
    if (cooldownTimer) clearInterval(cooldownTimer);

    let restante = segundos;
    btnReenviar.disabled = true;
    btnReenviar.textContent = `Reenviar em ${restante}s`;

    cooldownTimer = setInterval(() => {
      restante -= 1;
      if (restante <= 0) {
        clearInterval(cooldownTimer);
        cooldownTimer = null;
        btnReenviar.disabled = false;
        btnReenviar.textContent = "Reenviar código";
      } else {
        btnReenviar.textContent = `Reenviar em ${restante}s`;
      }
    }, 1000);
  }

  async function solicitarCodigo(email) {
    const resposta = await fetch("/api/redefinir-senha/solicitar-codigo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const dados = await resposta.json();
    if (!resposta.ok) {
      throw new Error(dados.erro || dados.mensagem || "Não foi possível enviar o código.");
    }
    return dados;
  }

  // Aceita apenas números no campo do código
  inputCodigo?.addEventListener("input", () => {
    inputCodigo.value = inputCodigo.value.replace(/\D/g, "").slice(0, 6);
  });

  // ETAPA 1: Solicitar envio do código por e-mail
  formSolicitar?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = inputEmail.value.trim();
    setFeedback(msgSolicitar, "");
    btnEnviarCodigo.disabled = true;
    btnEnviarCodigo.textContent = "ENVIANDO...";

    try {
      const dados = await solicitarCodigo(email);

      emailEmVerificacao = email;
      descRedefinir.textContent = `Enviamos um código de 6 dígitos para ${emailEmVerificacao}. Ele expira em 10 minutos.`;

      etapaSolicitar.classList.add("auth-oculto");
      etapaSolicitar.hidden = true;
      etapaNovaSenha.classList.remove("auth-oculto");
      etapaNovaSenha.hidden = false;

      inputCodigo.value = "";
      inputNovaSenha.value = "";
      inputConfirmar.value = "";
      setFeedback(msgRedefinir, dados.mensagem || "Código enviado!", true);
      inputCodigo.focus();
      iniciarCooldown(30);
    } catch (erro) {
      setFeedback(msgSolicitar, erro.message || "Erro de conexão com o servidor.");
    } finally {
      btnEnviarCodigo.disabled = false;
      btnEnviarCodigo.textContent = "ENVIAR CÓDIGO";
    }
  });

  // ETAPA 2: Confirmar código e gravar nova senha
  formRedefinir?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const codigo = inputCodigo.value.trim();
    const novaSenha = inputNovaSenha.value;
    const confirmarSenha = inputConfirmar.value;

    if (codigo.length !== 6) {
      setFeedback(msgRedefinir, "Digite os 6 números do código enviado por e-mail.");
      inputCodigo.focus();
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setFeedback(msgRedefinir, "As senhas não coincidem. Verifique e tente novamente.");
      inputConfirmar.focus();
      return;
    }

    setFeedback(msgRedefinir, "");
    btnRedefinir.disabled = true;
    btnRedefinir.textContent = "VALIDANDO...";

    try {
      const resposta = await fetch("/api/redefinir-senha/", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailEmVerificacao,
          codigo,
          novaSenha,
        }),
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
      setFeedback(
        msgRedefinir,
        dados.erro || dados.mensagem || "Não foi possível atualizar a senha."
      );
      return;
    }

      setFeedback(msgRedefinir, "Senha atualizada com sucesso! Redirecionando para o login...", true);
      setTimeout(() => {
        window.location.href = "./login.html";
      }, 1800);
    } catch (erro) {
      console.error("Erro ao redefinir senha:", erro);
      setFeedback(msgRedefinir, "Erro de conexão com o servidor.");
    } finally {
      btnRedefinir.disabled = false;
      btnRedefinir.textContent = "SALVAR NOVA SENHA";
    }
  });

  // Reenviar código
  btnReenviar?.addEventListener("click", async () => {
    if (!emailEmVerificacao) return;

    btnReenviar.disabled = true;
    setFeedback(msgRedefinir, "Reenviando código...", true);

    try {
      await solicitarCodigo(emailEmVerificacao);
      inputCodigo.value = "";
      inputCodigo.focus();
      setFeedback(msgRedefinir, "Novo código enviado para o seu e-mail.", true);
      iniciarCooldown(30);
    } catch (erro) {
      setFeedback(msgRedefinir, erro.message || "Erro ao reenviar o código.");
      btnReenviar.disabled = false;
    }
  });

  // Voltar para trocar o e-mail
  btnTrocarEmail?.addEventListener("click", () => {
    emailEmVerificacao = "";
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }

    btnReenviar.disabled = false;
    btnReenviar.textContent = "Reenviar código";

    etapaNovaSenha.classList.add("auth-oculto");
    etapaNovaSenha.hidden = true;
    etapaSolicitar.classList.remove("auth-oculto");
    etapaSolicitar.hidden = false;

    setFeedback(msgSolicitar, "");
    setFeedback(msgRedefinir, "");
    inputEmail?.focus();
  });
})();