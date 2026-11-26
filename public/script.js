const formLogin = document.getElementById('form-login');

if (formLogin) {
  formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('login-email').value.trim();
    const senha = document.getElementById('login-senha').value;
    const msg = document.getElementById('mensagem-login');

    try {
      const resposta = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha })
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        msg.textContent = dados.erro || 'Não foi possível fazer login.';
        return;
      }

      sessionStorage.setItem('usuarioLogado', JSON.stringify(dados.usuario));
      sessionStorage.setItem('tipoUsuario', dados.tipo);

      if (dados.tipo === 'admin') {
        window.location.href = '/admin.html';
      } else {
        window.location.href = '/index.html';
      }
    } catch (erro) {
      console.error('Erro na requisição de login:', erro);
      msg.textContent = 'Erro de conexão com o servidor.';
    }
  });
}

async function carregarKitnets() {
  try {
    const resposta = await fetch('/api/kitnets');
    const kitnets = await resposta.json();
    console.log('Kitnets vindas do banco:', kitnets);

    // Aqui você monta o HTML com os campos:
    // kitnet.endereco, kitnet.bairro, kitnet.numero, kitnet.valor_aluguel, kitnet.disponibilidade
  } catch (erro) {
    console.error('Erro ao carregar kitnets:', erro);
  }
}

async function cadastrarCliente(dadosCliente) {
  try {
    const resposta = await fetch('/api/clientes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dadosCliente)
    });

    const resultado = await resposta.json();
    console.log(resultado);
  } catch (erro) {
    console.error('Erro ao enviar cadastro:', erro);
  }
}

document.addEventListener('DOMContentLoaded', carregarKitnets);