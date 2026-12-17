// 1. Proteção da página: somente admin logado acessa
const usuarioLogado = JSON.parse(sessionStorage.getItem('usuarioLogado'));
const tipoUsuario = sessionStorage.getItem('tipoUsuario');

if (!usuarioLogado || tipoUsuario !== 'admin') {
  window.location.href = './login.html';
} else {
  const boasVindas = document.getElementById('admin-boas-vindas');
  if (boasVindas) {
    const primeiroNome = String(usuarioLogado.nome || 'Admin').split(' ')[0];
    boasVindas.textContent = `Olá, ${primeiroNome}`;
  }
}

// 2. Alternância de tema claro/escuro (#68574d)
const themeBtn = document.getElementById('themeBtn');

function aplicarTema(escuro) {
  document.body.classList.toggle('dark', escuro);
  document.body.classList.toggle('dark-mode', escuro);
  document.documentElement.setAttribute('data-theme', escuro ? 'dark' : 'light');
  if (themeBtn) {
    themeBtn.textContent = escuro ? 'Claro' : 'Escuro';
  }
}

const temaSalvo = localStorage.getItem('theme');
aplicarTema(temaSalvo === 'dark');

if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const ativarEscuro = !document.body.classList.contains('dark');
    aplicarTema(ativarEscuro);
    localStorage.setItem('tema', ativarEscuro ? 'dark' : 'light');
    localStorage.setItem('theme', ativarEscuro ? 'dark' : 'light');
  });
}

// 3. Botão Sair
const btnSair = document.getElementById('btn-sair');
if (btnSair) {
  btnSair.addEventListener('click', () => {
    sessionStorage.clear();
    window.location.href = './login.html';
  });
}

// 4. Referências do CRUD de kitnets
const formKitnet = document.getElementById('admin-form-kitnet');
const formTitulo = document.getElementById('form-titulo');
const btnSalvar = document.getElementById('btn-salvar-kitnet');
const btnCancelar = document.getElementById('btn-cancelar-edicao');
const msgForm = document.getElementById('mensagem-kitnet');
const msgLista = document.getElementById('mensagem-lista');
const listaContainer = document.getElementById('admin-lista-kitnets');

const inputEndereco = document.getElementById('kit-endereco');
const inputBairro = document.getElementById('kit-bairro');
const inputNumero = document.getElementById('kit-numero');
const inputValor = document.getElementById('kit-valor');
const inputImagem = document.getElementById('kit-imagem');
const inputDisponibilidade = document.getElementById('kit-disponibilidade');

const imagensPadrao = [
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=900&q=80'
];

let kitnetsCache = [];
let idEmEdicao = null;

function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mostrarFeedback(elemento, texto, tipo = '') {
  elemento.textContent = texto;
  elemento.className = 'admin-feedback';
  if (tipo) elemento.classList.add(`admin-feedback--${tipo}`);
}

function classeStatus(disponibilidade) {
  const status = String(disponibilidade || '').toLowerCase();
  if (status.includes('anál') || status.includes('anal') || status.includes('manuten')) {
    return 'admin-card__tag--manutencao';
  }
  if (status.includes('indispon')) return 'admin-card__tag--indisponivel';
  return 'admin-card__tag--disponivel';
}
function sairModoEdicao() {
  idEmEdicao = null;
  formKitnet.reset();
  formTitulo.innerHTML = 'Cadastrar nova<br><em>kitnet</em>';
  btnSalvar.textContent = 'CADASTRAR KITNET';
  btnCancelar.hidden = true;
}

// 5. Listar kitnets (GET /api/kitnets)
async function carregarKitnetsAdmin() {
  try {
    const resposta = await fetch('/api/kitnets');
    const dados = await resposta.json();
    

    if (!resposta.ok) {
      mostrarFeedback(msgLista, dados.erro || 'Erro ao buscar kitnets.', 'erro');
      return;
    }

    kitnetsCache = Array.isArray(dados) ? dados : [];

    const total = kitnetsCache.length;
    const disponiveis = kitnetsCache.filter(
      (k) => String(k.disponibilidade).toLowerCase() === 'disponível'
    ).length;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-disponiveis').textContent = disponiveis;
    document.getElementById('stat-indisponiveis').textContent = total - disponiveis;

    if (total === 0) {
      listaContainer.innerHTML = `
        <div class="admin-vazio">
          Nenhuma kitnet cadastrada ainda. Use o formulário abaixo para adicionar a primeira unidade.
        </div>
      `;
      return;
    }

    listaContainer.innerHTML = kitnetsCache.map((kitnet, index) => {
      const valorFormatado = Number(kitnet.valor_aluguel).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
      });

      const imagem = kitnet.imagem || imagensPadrao[index % imagensPadrao.length];
      const numeroFormatado = String(index + 1).padStart(2, '0');

      return `
        <article class="admin-card">
          <div class="admin-card__media">
            <img src="${imagem}" alt="Kitnet no bairro ${escaparHtml(kitnet.bairro)}" loading="lazy">
            <span class="admin-card__tag ${classeStatus(kitnet.disponibilidade)}">
              ${escaparHtml(kitnet.disponibilidade)}
            </span>
          </div>

          <div class="admin-card__info">
            <span class="admin-card__id">${numeroFormatado} / Unidade #${kitnet.id_kitnet}</span>
            <h3 class="admin-card__name">Kitnet ${escaparHtml(kitnet.bairro)}</h3>
            <p class="admin-card__place">
              ${escaparHtml(kitnet.endereco)}, nº ${escaparHtml(kitnet.numero)} — Blumenau, SC
            </p>

            <div class="admin-card__price">
              ${valorFormatado} <small>/ mês</small>
            </div>

            <div class="admin-card__actions">
              <button type="button" class="btn-card btn-card--editar" data-editar="${kitnet.id_kitnet}">
                Editar
              </button>
              <button type="button" class="btn-card btn-card--excluir" data-excluir="${kitnet.id_kitnet}">
                Excluir
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  } catch (erro) {
    console.error('Erro ao carregar kitnets:', erro);
    mostrarFeedback(msgLista, 'Erro de conexão com o servidor.', 'erro');
  }
}

// 6. Cadastrar (POST) ou Atualizar (PUT)
formKitnet.addEventListener('submit', async (event) => {
  event.preventDefault();
  mostrarFeedback(msgForm, '');

  const formData = new FormData();
  formData.append('endereco', inputEndereco.value.trim());
  formData.append('bairro', inputBairro.value.trim());
  formData.append('numero', inputNumero.value);
  formData.append('valor_aluguel', inputValor.value);
  formData.append('disponibilidade', inputDisponibilidade.value);

  if (inputImagem.files[0]) {
    formData.append('imagem', inputImagem.files[0]);
  }

  const url = idEmEdicao ? `/api/kitnets/${idEmEdicao}` : '/api/kitnets';
  const method = idEmEdicao ? 'PUT' : 'POST';

  try {
    const resposta = await fetch(url, {
      method,
      body: formData
    });

    const resultado = await resposta.json();

    if (!resposta.ok) {
      mostrarFeedback(msgForm, resultado.erro || 'Não foi possível salvar.', 'erro');
      return;
    }

    mostrarFeedback(msgForm, resultado.mensagem, 'sucesso');
    sairModoEdicao();
    carregarKitnetsAdmin();
  } catch (erro) {
    console.error('Erro ao salvar kitnet:', erro);
    mostrarFeedback(msgForm, 'Erro de conexão com o servidor.', 'erro');
  }
});

btnCancelar.addEventListener('click', () => {
  sairModoEdicao();
  mostrarFeedback(msgForm, '');
});

// 7. Ações de Editar e Excluir nos cards
listaContainer.addEventListener('click', async (event) => {
  const btnEditar = event.target.closest('[data-editar]');
  const btnExcluir = event.target.closest('[data-excluir]');

  if (btnEditar) {
    const id = Number(btnEditar.dataset.editar);
    const kitnet = kitnetsCache.find((k) => k.id_kitnet === id);
    if (!kitnet) return;

    idEmEdicao = id;
    inputEndereco.value = kitnet.endereco;
    inputBairro.value = kitnet.bairro;
    inputNumero.value = kitnet.numero;
    inputValor.value = kitnet.valor_aluguel;
    inputDisponibilidade.value = kitnet.disponibilidade;

    formTitulo.innerHTML = `Editar kitnet<br><em>Unidade #${id}</em>`;
    btnSalvar.textContent = 'SALVAR ALTERAÇÕES';
    btnCancelar.hidden = false;
    mostrarFeedback(msgForm, '');

    document.getElementById('secao-formulario').scrollIntoView({ behavior: 'smooth' });
    return;
  }

  if (btnExcluir) {
    const id = Number(btnExcluir.dataset.excluir);
    const confirmar = confirm(`Tem certeza que deseja excluir a kitnet #${id}?`);
    if (!confirmar) return;

    try {
      const resposta = await fetch(`/api/kitnets/${id}`, { method: 'DELETE' });
      const resultado = await resposta.json();

      if (!resposta.ok) {
        mostrarFeedback(msgLista, resultado.erro || 'Erro ao excluir kitnet.', 'erro');
        return;
      }

      mostrarFeedback(msgLista, resultado.mensagem, 'sucesso');
      if (idEmEdicao === id) sairModoEdicao();
      carregarKitnetsAdmin();
    } catch (erro) {
      console.error('Erro ao excluir kitnet:', erro);
      mostrarFeedback(msgLista, 'Erro de conexão com o servidor.', 'erro');
    }
  }
});

document.addEventListener('DOMContentLoaded', carregarKitnetsAdmin);