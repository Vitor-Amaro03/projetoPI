(() => {
  "use strict";

  // 1. Alternância de tema claro/escuro (#68574d)
  const themeBtn = document.getElementById("themeBtn");
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function aplicarTema(escuro) {
    document.body.classList.toggle("dark", escuro);
    document.body.classList.toggle("dark-mode", escuro);
    document.documentElement.setAttribute(
      "data-theme",
      escuro ? "dark" : "light"
    );

    if (themeMeta) {
      themeMeta.setAttribute("content", escuro ? "#68574d" : "#eee8de");
    }

    if (themeBtn) {
      themeBtn.textContent = escuro ? "Claro" : "Escuro";
    }
  }

  const temaSalvo =
    localStorage.getItem("tema") || localStorage.getItem("theme");
  aplicarTema(temaSalvo === "dark");

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const ativarEscuro = !document.body.classList.contains("dark");
      aplicarTema(ativarEscuro);
      localStorage.setItem("tema", ativarEscuro ? "dark" : "light");
      localStorage.setItem("theme", ativarEscuro ? "dark" : "light");
    });
  }

  // 2. Elementos das duas etapas
  const etapaLogin = document.getElementById("etapa-login");
  const etapaCodigo = document.getElementById("etapa-codigo");

  const formLogin = document.getElementById("form-login");
  const inputEmail = document.getElementById("login-email");
  const inputSenha = document.getElementById("login-senha");
  const msgLogin = document.getElementById("mensagem-login");
  const btnEntrar =
    document.getElementById("btn-entrar") ||
    formLogin?.querySelector('button[type="submit"]');

  const formCodigo = document.getElementById("form-codigo");
  const inputCodigo = document.getElementById("login-codigo");
  const msgCodigo = document.getElementById("mensagem-codigo");
  const descCodigo = document.getElementById("codigo-descricao");
  const btnConfirmar = document.getElementById("btn-confirmar-codigo");
  const btnReenviar = document.getElementById("btn-reenviar-codigo");
  const btnVoltar = document.getElementById("btn-voltar-login");
  const boxRedefinir = document.getElementById("box-redefinir");
  const linkRedefinir = document.getElementById("link-redefinir");

  let credenciaisPendentes = null;
  let cooldownTimer = null;
  const tentativasSenha = {2: 1, 3: 2, 4: 3}; // Número de tentativas antes de sugerir redefinição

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

  function concluirSessao(dados) {
    sessionStorage.setItem("usuarioLogado", JSON.stringify(dados.usuario));
    sessionStorage.setItem("tipoUsuario", dados.tipo);

    if (dados.tipo === "admin") {
      window.location.href = "./admin.html";
    } else {
      window.location.href = "./index.html";
    }
  }

  // Aceita apenas números no campo do código
  inputCodigo?.addEventListener("input", () => {
    inputCodigo.value = inputCodigo.value.replace(/\D/g, "").slice(0, 6);
  });

  // 3. Etapa 1: Envio do login (e-mail e senha)
  if (formLogin) {
    formLogin.addEventListener("submit", async (event) => {
      event.preventDefault();

      const email = inputEmail.value.trim();
      const emailChave = email.toLowerCase();
      const senha = inputSenha.value;

      setFeedback(msgLogin, "");
      if (btnEntrar) {
        btnEntrar.disabled = true;
        btnEntrar.textContent = "VERIFICANDO...";
      }
      if (boxRedefinir) {
        boxRedefinir.classList.add("auth-oculto");
        boxRedefinir.hidden = true;
      }

      try {
        const resposta = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, senha }),
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
          if (dados.senhaIncorreta && dados.podeRedefinir) {
            tentativasSenha[emailChave] = (tentativasSenha[emailChave] || 0) + 1;
            const tentativas = tentativasSenha[emailChave];

            if (tentativas >= 2) {
              const emailDestino = encodeURIComponent(dados.email || email);
              const urlRedefinir = `./esqueceu-senha.html?email=${emailDestino}`;

              setFeedback(
                msgLogin,
                "Senha incorreta pela 2ª vez. Você pode redefinir sua senha abaixo."
              );

              if (boxRedefinir && linkRedefinir) {
                linkRedefinir.href = urlRedefinir;
                boxRedefinir.classList.remove("auth-oculto");
                boxRedefinir.hidden = false;
              }

              // Se quiser jogar automaticamente para esqueceu-senha.html sem precisar clicar,
              // basta descomentar as 3 linhas abaixo:
              // setTimeout(() => {
              //   window.location.href = urlRedefinir;
              // }, 2000);
            } else {
              setFeedback(msgLogin, dados.erro || "Senha incorreta.");
            }
          } else {
            setFeedback(msgLogin, dados.erro || "E-mail ou senha inválidos.");
          }
          return;
        }

        // Login válido: zera o contador desse e-mail
        delete tentativasSenha[emailChave];

        // Apenas admin passa pela etapa de código por e-mail
        if (dados.tipo === "admin" && dados.requerCodigo) {
          credenciaisPendentes = { email: dados.email || email, senha };

          if (descCodigo) {
            descCodigo.textContent = `Enviamos um código de 6 dígitos para ${credenciaisPendentes.email}. Ele expira em 5 minutos.`;
          }

          if (etapaLogin) {
            etapaLogin.classList.add("auth-oculto");
            etapaLogin.hidden = true;
          }

          if (etapaCodigo) {
            etapaCodigo.classList.remove("auth-oculto");
            etapaCodigo.hidden = false;
          }

          if (inputCodigo) {
            inputCodigo.value = "";
            inputCodigo.focus();
          }

          setFeedback(msgCodigo, dados.mensagem || "Código enviado!", true);
          iniciarCooldown(30);
          return;
        }

        // Cliente entra diretamente
        concluirSessao(dados);
      } catch (erro) {
        console.error("Erro na requisição de login:", erro);
        setFeedback(msgLogin, "Erro de conexão com o servidor.");
      } finally {
        if (btnEntrar) {
          btnEntrar.disabled = false;
          btnEntrar.textContent = "ENTRAR";
        }
      }
    });
  }
  
  // 4. Etapa 2: Validação do código de 6 dígitos (Admin)
  if (formCodigo) {
    formCodigo.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!credenciaisPendentes) {
        setFeedback(msgCodigo, "Sessão expirada. Faça login novamente.");
        return;
      }

      const codigo = inputCodigo.value.trim();
      if (codigo.length !== 6) {
        setFeedback(msgCodigo, "Digite os 6 números do código.");
        return;
      }

      setFeedback(msgCodigo, "");
      if (btnConfirmar) {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = "CONFIRMANDO...";
      }

      try {
        const resposta = await fetch("/api/login/verificar-codigo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: credenciaisPendentes.email,
            codigo,
          }),
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
          setFeedback(msgCodigo, dados.erro || "Código inválido.");
          inputCodigo.select();
          return;
        }

        credenciaisPendentes = null;
        setFeedback(msgCodigo, dados.mensagem || "Acesso liberado!", true);
        concluirSessao(dados);
      } catch (erro) {
        console.error("Erro ao verificar código:", erro);
        setFeedback(msgCodigo, "Erro de conexão com o servidor.");
      } finally {
        if (btnConfirmar) {
          btnConfirmar.disabled = false;
          btnConfirmar.textContent = "CONFIRMAR CÓDIGO";
        }
      }
    });
  }

  // 5. Reenviar código
  btnReenviar?.addEventListener("click", async () => {
    if (!credenciaisPendentes) return;

    btnReenviar.disabled = true;
    setFeedback(msgCodigo, "Reenviando código...", true);

    try {
      const resposta = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credenciaisPendentes),
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        setFeedback(
          msgCodigo,
          dados.erro || "Não foi possível reenviar o código."
        );
        btnReenviar.disabled = false;
        return;
      }

      if (inputCodigo) {
        inputCodigo.value = "";
        inputCodigo.focus();
      }
      setFeedback(msgCodigo, "Novo código enviado para o seu e-mail.", true);
      iniciarCooldown(30);
    } catch (erro) {
      console.error("Erro ao reenviar código:", erro);
      setFeedback(msgCodigo, "Erro ao reenviar código.");
      btnReenviar.disabled = false;
    }
  });

  // 6. Voltar para trocar conta
  btnVoltar?.addEventListener("click", () => {
    credenciaisPendentes = null;

    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }

    if (btnReenviar) {
      btnReenviar.disabled = false;
      btnReenviar.textContent = "Reenviar código";
    }

    if (etapaCodigo) {
      etapaCodigo.classList.add("auth-oculto");
      etapaCodigo.hidden = true;
    }

    if (etapaLogin) {
      etapaLogin.classList.remove("auth-oculto");
      etapaLogin.hidden = false;
    }

    if (inputSenha) inputSenha.value = "";
    setFeedback(msgLogin, "");
    setFeedback(msgCodigo, "");
    inputEmail?.focus();
  });
  }
)();