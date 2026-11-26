const formLogin = document.getElementById("form-login");
const formCadastro = document.getElementById("form-cadastro");

if (formCadastro) {
  formCadastro.addEventListener("submit", async (event) => {
    event.preventDefault();

    const dadosCliente = {
      nome_completo: document.getElementById("cad-nome").value.trim(),
      CPF: document.getElementById("cad-cpf").value.trim(),
      email: document.getElementById("cad-email").value.trim(),
      telefone: document.getElementById("cad-telefone").value.trim(),
      senha: document.getElementById("cad-senha").value,
    };

    const msg = document.getElementById("mensagem-cadastro");

    try {
      const resposta = await fetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dadosCliente),
      });

      const resultado = await resposta.json();

      if (!resposta.ok) {
        msg.textContent =
          resultado.erro || "Não foi possível concluir o cadastro.";
        return;
      }

      msg.textContent = resultado.mensagem;
      formCadastro.reset();

      sessionStorage.setItem(
        "usuarioLogado",
        JSON.stringify({
          id: resultado.id_cliente,
          nome: dadosCliente.nome_completo,
          email: dadosCliente.email,
        })
      );
      sessionStorage.setItem("tipoUsuario", "cliente");

      setTimeout(() => {
        window.location.href = "/home.html";
      }, 1000);
    } catch (erro) {
      console.error("Erro na requisição de cadastro:", erro);
      msg.textContent = "Erro de conexão com o servidor.";
    }
  });
}

if (formLogin) {
  formLogin.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const senha = document.getElementById("login-senha").value;
    const msg = document.getElementById("mensagem-login");

    try {
      const resposta = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, senha }),
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        msg.textContent = dados.erro || "Não foi possível fazer login.";
        return;
      }

      sessionStorage.setItem("usuarioLogado", JSON.stringify(dados.usuario));
      sessionStorage.setItem("tipoUsuario", dados.tipo);

      if (dados.tipo === "admin") {
        window.location.href = "/admin.html";
      } else {
        window.location.href = "/index.html";
      }
    } catch (erro) {
      console.error("Erro na requisição de login:", erro);
      msg.textContent = "Erro de conexão com o servidor.";
    }
  });
}

async function cadastrarCliente(dadosCliente) {
  try {
    const resposta = await fetch("/api/clientes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dadosCliente),
    });

    const resultado = await resposta.json();
    console.log(resultado);
  } catch (erro) {
    console.error("Erro ao enviar cadastro:", erro);
  }
}

document.addEventListener("DOMContentLoaded", carregarKitnets);

const formKitnet = document.getElementById('form-kitnet');

if (formKitnet) {
  formKitnet.addEventListener('submit', async (event) => {
    event.preventDefault();

    const novaKitnet = {
      endereco: document.getElementById('kit-endereco').value.trim(),
      bairro: document.getElementById('kit-bairro').value.trim(),
      numero: document.getElementById('kit-numero').value,
      valor_aluguel: document.getElementById('kit-valor').value,
      disponibilidade: document.getElementById('kit-disponibilidade').value
    };

    const msg = document.getElementById('mensagem-kitnet');

    try {
      const resposta = await fetch('/api/kitnets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(novaKitnet)
      });

      const resultado = await resposta.json();

      if (!resposta.ok) {
        msg.textContent = resultado.erro || 'Erro ao cadastrar kitnet.';
        return;
      }

      msg.textContent = resultado.mensagem;
      formKitnet.reset();

      if (document.getElementById('lista-kitnets')) {
        carregarKitnets();
      }
    } catch (erro) {
      console.error('Erro ao enviar kitnet:', erro);
      msg.textContent = 'Erro de conexão com o servidor.';
    }
  });
}

async function carregarKitnets() {
  const container = document.getElementById('lista-kitnets');
  if (!container) return;

  try {
    const resposta = await fetch('/api/kitnets');
    const kitnets = await resposta.json();

    if (!Array.isArray(kitnets) || kitnets.length === 0) {
      container.innerHTML = '<p>Nenhuma kitnet cadastrada ainda.</p>';
      return;
    }

    container.innerHTML = kitnets.map((kitnet) => {
      const valorFormatado = Number(kitnet.valor_aluguel).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
      });

      return `
        <article class="card-kitnet">
          <h3>${kitnet.bairro} — Nº ${kitnet.numero}</h3>
          <p><strong>Endereço:</strong> ${kitnet.endereco}</p>
          <p><strong>Aluguel:</strong> ${valorFormatado}</p>
          <p><strong>Status:</strong> ${kitnet.disponibilidade}</p>
        </article>
      `;
    }).join('');
  } catch (erro) {
    console.error('Erro ao carregar kitnets:', erro);
    container.innerHTML = '<p>Não foi possível carregar as kitnets.</p>';
  }
}

document.addEventListener('DOMContentLoaded', carregarKitnets);