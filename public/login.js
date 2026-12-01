// public/login.js

// 1. Alternância de tema claro/escuro (#68574d)
const themeBtn = document.getElementById('themeBtn');

function aplicarTema(escuro) {
  document.body.classList.toggle('dark', escuro);
  document.body.classList.toggle('dark-mode', escuro);
  document.documentElement.setAttribute('data-theme', escuro ? 'dark' : 'light');
  if (themeBtn) {
    themeBtn.textContent = escuro ? 'Claro' : 'Escuro';
  }
}

const temaSalvo = localStorage.getItem('tema') || localStorage.getItem('theme');
aplicarTema(temaSalvo === 'dark');

if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const ativarEscuro = !document.body.classList.contains('dark');
    aplicarTema(ativarEscuro);
    localStorage.setItem('tema', ativarEscuro ? 'dark' : 'light');
    localStorage.setItem('theme', ativarEscuro ? 'dark' : 'light');
  });
}

// 2. Envio do formulário de login
const formLogin = document.getElementById('form-login');

if (formLogin) {
  formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('login-email').value.trim();
    const senha = document.getElementById('login-senha').value;
    const msg = document.getElementById('mensagem-login');

    msg.textContent = '';

    try {
      const resposta = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha })
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        msg.textContent = dados.erro || 'E-mail ou senha inválidos.';
        return;
      }

      sessionStorage.setItem('usuarioLogado', JSON.stringify(dados.usuario));
      sessionStorage.setItem('tipoUsuario', dados.tipo);

      if (dados.tipo === 'admin') {
        window.location.href = './admin.html';
      } else {
        window.location.href = './index.html';
      }
    } catch (erro) {
      console.error('Erro na requisição de login:', erro);
      msg.textContent = 'Erro de conexão com o servidor.';
    }
  });
}