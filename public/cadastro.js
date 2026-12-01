// public/cadastro.js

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

// 2. Máscaras leves para CPF e Telefone
const inputCpf = document.getElementById('cad-cpf');
const inputTelefone = document.getElementById('cad-telefone');

if (inputCpf) {
  inputCpf.addEventListener('input', (e) => {
    let valor = e.target.value.replace(/\D/g, '').slice(0, 11);
    valor = valor.replace(/(\d{3})(\d)/, '$1.$2');
    valor = valor.replace(/(\d{3})(\d)/, '$1.$2');
    valor = valor.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    e.target.value = valor;
  });
}

if (inputTelefone) {
  inputTelefone.addEventListener('input', (e) => {
    let valor = e.target.value.replace(/\D/g, '').slice(0, 11);
    if (valor.length > 10) {
      valor = valor.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    } else if (valor.length > 6) {
      valor = valor.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
    } else if (valor.length > 2) {
      valor = valor.replace(/(\d{2})(\d{0,5})/, '($1) $2');
    }
    e.target.value = valor;
  });
}

// 3. Envio do formulário de cadastro (POST /api/clientes)
const formCadastro = document.getElementById('form-cadastro');

if (formCadastro) {
  formCadastro.addEventListener('submit', async (event) => {
    event.preventDefault();

    const nome_completo = document.getElementById('cad-nome').value.trim();
    const CPF = document.getElementById('cad-cpf').value.trim();
    const telefone = document.getElementById('cad-telefone').value.trim();
    const email = document.getElementById('cad-email').value.trim();
    const senha = document.getElementById('cad-senha').value;
    const msg = document.getElementById('mensagem-cadastro');

    msg.textContent = '';
    msg.className = 'auth-feedback';

    try {
      const resposta = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome_completo, CPF, email, senha, telefone })
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        msg.textContent = dados.erro || 'Não foi possível concluir o cadastro.';
        return;
      }

      msg.textContent = dados.mensagem || 'Cadastro realizado com sucesso!';
      msg.classList.add('auth-feedback--sucesso');

      sessionStorage.setItem(
        'usuarioLogado',
        JSON.stringify({ id: dados.id_cliente, nome: nome_completo, email })
      );
      sessionStorage.setItem('tipoUsuario', 'cliente');

      setTimeout(() => {
        window.location.href = './index.html';
      }, 900);
    } catch (erro) {
      console.error('Erro na requisição de cadastro:', erro);
      msg.textContent = 'Erro de conexão com o servidor.';
    }
  });
}