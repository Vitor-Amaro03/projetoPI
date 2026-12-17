import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import multer from "multer";
import nodemailer from "nodemailer";
import pool from "./server_conecta.js";
import crypto from "crypto";

const app = express();
const port = process.env.PORT || 3000;
const pastaPublic = path.join(import.meta.dirname, "public");
const pastaUploads = path.join(pastaPublic, "uploads");

// Armazena temporariamente os códigos de verificação dos admins
const codigosAdmin = new Map();

async function enviarCodigoAdmin({ nome, email, codigo }) {
  return transporter.sendMail({
    from: `"Martin Martin Moradias" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Código de acesso ao Painel Admin | Martin Martin Moradias",
    html: `
      <p>Olá, <strong>${nome}</strong>!</p>
      <p>Use o código abaixo para confirmar seu acesso ao painel administrativo:</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; margin: 20px 0;">
        ${codigo}
      </p>
      <p>Este código expira em <strong>5 minutos</strong>. Se você não tentou fazer login, ignore este e-mail.</p>
    `,
  });
}

// Armazena temporariamente os códigos de redefinição de senha dos clientes
const codigosRedefinicao = new Map();

async function enviarCodigoRedefinicao({ nome, email, codigo }) {
  return transporter.sendMail({
    from: `"Martin Martin Moradias" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Código para redefinir sua senha | Martin Martin Moradias",
    html: `
      <p>Olá, <strong>${nome}</strong>!</p>
      <p>Recebemos uma solicitação para redefinir a senha da sua conta. Use o código abaixo para continuar:</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; margin: 20px 0;">
        ${codigo}
      </p>
      <p>Este código expira em <strong>10 minutos</strong>. Se você não pediu essa alteração, basta ignorar este e-mail.</p>
    `,
  });
}

// Garante que a pasta public/uploads exista automaticamente
if (!fs.existsSync(pastaUploads)) {
  fs.mkdirSync(pastaUploads, { recursive: true });
}

// Configuração de onde salvar e qual nome dar à foto
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, pastaUploads);
  },
  filename: (req, file, cb) => {
    const extensao = path.extname(file.originalname);
    cb(null, `kitnet-${Date.now()}${extensao}`);
  },
});

const upload = multer({ storage });

// Configuração de envio de e-mail (SMTP)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

async function enviarEmail({ nome, sobrenome, email }) {
  return transporter.sendMail({
    from: `"Martin Martin Moradias" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Recebemos sua solicitação de contato | Martin Martin Moradias",
    html: `
      <p>Olá, <strong>${nome} ${sobrenome}</strong>!</p>
      <p>Recebemos seu cadastro em nosso site e nossa equipe já está separando as kitnets disponíveis em Blumenau para você.</p>
      <p>Em breve entraremos em contato.</p>
      <p>Atenciosamente,<br><strong>Martin Martin Moradias</strong></p>
    `,
  });
}

function formatarDataBR(dataIso) {
  const [ano, mes, dia] = String(dataIso).split("-");
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

async function enviarEmailReservaCliente({ nome, email, kitnet, entrada, saida, preco }) {
  return transporter.sendMail({
    from: `"Martin Martin Moradias" <${process.env.SMTP_USER}>`,
    to: email,
    subject: `Solicitação de reserva recebida: ${kitnet} | Martin Martin Moradias`,
    html: `
      <p>Olá, <strong>${nome}</strong>!</p>
      <p>Recebemos a sua <strong>solicitação de reserva</strong> com sucesso. Confira os detalhes:</p>
      <ul>
        <li><strong>Unidade:</strong> ${kitnet}</li>
        <li><strong>Valor exibido:</strong> ${preco}</li>
        <li><strong>Data de entrada:</strong> ${formatarDataBR(entrada)}</li>
        <li><strong>Data de saída:</strong> ${formatarDataBR(saida)}</li>
      </ul>
      <p>Nossa equipe vai analisar a disponibilidade e entrar em contato com você em breve para confirmar a reserva.</p>
      <p>Atenciosamente,<br><strong>Martin Martin Moradias</strong></p>
    `,
  });
}

async function enviarEmailReservaAdmins({ nome, email, telefone, cpf, kitnet, entrada, saida, preco }) {
  const [admins] = await pool.query(
    "SELECT email FROM tb_admin WHERE email IS NOT NULL AND email != ''"
  );

  const emailsAdmins = admins
    .map((admin) => admin.email.trim())
    .filter(Boolean);

  if (emailsAdmins.length === 0) {
    console.warn("Nenhum e-mail de admin encontrado na tb_admin.");
    return;
  }

  const digitosTelefone = String(telefone || "").replace(/\D/g, "");
  const linkWhatsApp =
    digitosTelefone.length >= 10
      ? `<p><a href="https://wa.me/${digitosTelefone.startsWith("55") ? digitosTelefone : `55${digitosTelefone}`}" target="_blank">Iniciar conversa no WhatsApp</a></p>`
      : "";

  return transporter.sendMail({
    from: `"Martin Martin Moradias" <${process.env.SMTP_USER}>`,
    to: emailsAdmins,
    replyTo: email,
    subject: `Nova solicitação de reserva: ${kitnet} (${nome})`,
    html: `
      <p>Uma nova solicitação de reserva foi feita no site. Aqui estão todos os dados:</p>
      <h3>Dados do cliente</h3>
      <ul>
        <li><strong>Nome completo:</strong> ${nome}</li>
        <li><strong>E-mail:</strong> ${email}</li>
        <li><strong>Telefone:</strong> ${telefone || "Não informado"}</li>
        <li><strong>CPF:</strong> ${cpf || "Não informado"}</li>
      </ul>
      <h3>Dados da reserva</h3>
      <ul>
        <li><strong>Unidade:</strong> ${kitnet}</li>
        <li><strong>Valor exibido:</strong> ${preco}</li>
        <li><strong>Entrada:</strong> ${formatarDataBR(entrada)}</li>
        <li><strong>Saída:</strong> ${formatarDataBR(saida)}</li>
      </ul>
      ${linkWhatsApp}
    `,
  });
}

async function enviarWhatsApp({ nome, telefone }) {
  const response = await fetch(
    `https://graph.facebook.com/v21.0/${process.env.WA_PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WA_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: telefone,
        type: "template",
        template: {
          name: process.env.WA_TEMPLATE_NAME,
          language: { code: "pt_BR" },
          components: [
            {
              type: "body",
              parameters: [{ type: "text", text: nome }],
            },
          ],
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.json();
}

app.use(cors());
app.use(express.json());
app.use(express.static(pastaPublic));

async function enviarEmailAdmins({ nome, sobrenome, email, whatsapp, telefone }) {
  const [admins] = await pool.query(
    "SELECT email FROM tb_admin WHERE email IS NOT NULL AND email != ''"
  );

  const emailsAdmins = admins
    .map((admin) => admin.email.trim())
    .filter(Boolean);

  if (emailsAdmins.length === 0) {
    console.warn("Nenhum e-mail de admin encontrado na tb_admin.");
    return;
  }

  return transporter.sendMail({
    from: `"Martin Martin Moradias" <${process.env.SMTP_USER}>`,
    to: emailsAdmins,
    replyTo: email,
    subject: `Novo interesse em kitnet: ${nome} ${sobrenome}`,
    html: `
      <p>Uma pessoa que está interessada em uma das kitnets, aqui estão as informações dela:</p>
      <ul>
        <li><strong>Nome:</strong> ${nome} ${sobrenome}</li>
        <li><strong>E-mail:</strong> ${email}</li>
        <li><strong>Número / WhatsApp:</strong> ${whatsapp}</li>
      </ul>
      <p>
        <a href="https://wa.me/${telefone}" target="_blank">
          Iniciar conversa no WhatsApp
        </a>
      </p>
    `,
  });
}

app.post("/api/contato", async (req, res) => {
  const { nome, sobrenome, whatsapp, email, lgpd } = req.body || {};

  if (!nome || !sobrenome || !whatsapp || !email || !lgpd) {
    return res
      .status(400)
      .json({ erro: "Preencha todos os campos obrigatórios." });
  }

  const digitos = String(whatsapp).replace(/\D/g, "");
  if (digitos.length < 10 || digitos.length > 13) {
    return res.status(400).json({ erro: "Número de WhatsApp inválido." });
  }

  const telefone = digitos.startsWith("55") ? digitos : `55${digitos}`;

  try {
    await enviarEmail({
      nome: nome.trim(),
      sobrenome: sobrenome.trim(),
      email: email.trim(),
    });

    await enviarEmailAdmins({
      nome: nome.trim(),
      sobrenome: sobrenome.trim(),
      email: email.trim(),
      whatsapp: String(whatsapp).trim(),
      telefone,
    });

    if (process.env.WA_TOKEN && process.env.WA_PHONE_NUMBER_ID) {
      await enviarWhatsApp({ nome: nome.trim(), telefone });
    }

    return res.json({
      ok: true,
      mensagem: `Obrigado, ${nome.trim()}! Enviamos uma confirmação para o seu e-mail.`,
    });
  } catch (err) {
    console.error("Erro ao enviar contato:", err);
    return res
      .status(500)
      .json({ erro: "Não foi possível enviar a confirmação agora." });
  }
});

app.post("/api/login", async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: "Preencha e-mail e senha." });
  }

  try {
    const [admins] = await pool.query(
      "SELECT id_adm AS id, nome, email, senha FROM tb_admin WHERE email = ?",
      [email]
    );

    if (admins.length > 0) {
      const admin = admins[0];

      if (admin.senha !== senha) {
        return res.status(401).json({
          erro: "Senha incorreta.",
          senhaIncorreta: true,
          podeRedefinir: false,
        });
      }

      const usuarioAdmin = {
        id: admin.id,
        nome: admin.nome,
        email: admin.email,
      };
      const chave = admin.email.trim().toLowerCase();
      const codigo = String(crypto.randomInt(100000, 1000000));

      codigosAdmin.set(chave, {
        codigo,
        usuario: usuarioAdmin,
        expiraEm: Date.now() + 5 * 60 * 1000, // 5 minutos
        tentativas: 0,
      });

      await enviarCodigoAdmin({
        nome: admin.nome,
        email: admin.email,
        codigo,
      });

      return res.json({
        requerCodigo: true,
        tipo: "admin",
        email: admin.email,
        mensagem: "Enviamos um código de 6 dígitos para o seu e-mail.",
      });
    }

    const [clientes] = await pool.query(
      "SELECT id_cliente AS id, nome_completo AS nome, email, telefone, senha FROM tb_clientes WHERE email = ?",
      [email]
    );

    if (clientes.length > 0) {
      const cliente = clientes[0];

      if (cliente.senha !== senha) {
        return res.status(401).json({
          erro: "Senha incorreta.",
          senhaIncorreta: true,
          podeRedefinir: true,
          email: cliente.email,
        });
      }

      return res.json({
        mensagem: "Login realizado com sucesso!",
        tipo: "cliente",
        usuario: {
          id: cliente.id,
          nome: cliente.nome,
          email: cliente.email,
          telefone: cliente.telefone,
        },
      });
    }
    return res.status(401).json({ erro: "E-mail não cadastrado." });
  } catch (err) {
    console.error("Erro no login:", err);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

// Verificação do código de acesso do admin (FORA da rota /api/login)
app.post("/api/login/verificar-codigo", (req, res) => {
  const { email, codigo } = req.body || {};

  if (!email || !codigo) {
    return res.status(400).json({ erro: "Informe o e-mail e o código." });
  }

  const chave = String(email).trim().toLowerCase();
  const registro = codigosAdmin.get(chave);

  if (!registro) {
    return res
      .status(400)
      .json({ erro: "Nenhum código pendente. Faça login novamente." });
  }

  if (Date.now() > registro.expiraEm) {
    codigosAdmin.delete(chave);
    return res.status(400).json({
      erro: "Código expirado. Faça login novamente para gerar outro.",
    });
  }

  registro.tentativas += 1;
  if (registro.tentativas > 5) {
    codigosAdmin.delete(chave);
    return res.status(429).json({
      erro: "Muitas tentativas incorretas. Faça login novamente.",
    });
  }

  if (String(codigo).trim() !== registro.codigo) {
    return res.status(401).json({ erro: "Código inválido." });
  }

  codigosAdmin.delete(chave);

  return res.json({
    mensagem: "Login realizado com sucesso!",
    tipo: "admin",
    usuario: registro.usuario,
  });
});

app.post("/api/login", async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: "Preencha e-mail e senha." });
  }

  try {
    const [admins] = await pool.query(
      "SELECT id_adm AS id, nome, email FROM tb_admin WHERE email = ? AND senha = ?",
      [email, senha]
    );

    if (admins.length > 0) {
      const admin = admins[0];
      const chave = admin.email.trim().toLowerCase();
      const codigo = String(crypto.randomInt(100000, 1000000));

      codigosAdmin.set(chave, {
        codigo,
        usuario: admin,
        expiraEm: Date.now() + 2 * 60 * 1000, // 2 minutos
        tentativas: 0,
      });

      await enviarCodigoAdmin({
        nome: admin.nome,
        email: admin.email,
        codigo,
      });

      //Verificação do código de acesso do admin
      app.post("/api/login/verificar-codigo", (req, res) => {
        const { email, codigo } = req.body || {};

        if (!email || !codigo) {
          return res.status(400).json({ erro: "Informe o e-mail e o código." });
        }

        const chave = String(email).trim().toLowerCase();
        const registro = codigosAdmin.get(chave);

        if (!registro) {
          return res
            .status(400)
            .json({ erro: "Nenhum código pendente. Faça login novamente." });
        }

        if (Date.now() > registro.expiraEm) {
          codigosAdmin.delete(chave);
          return res
            .status(400)
            .json({
              erro: "Código expirado. Faça login novamente para gerar outro.",
            });
        }

        registro.tentativas += 1;
        if (registro.tentativas > 5) {
          codigosAdmin.delete(chave);
          return res
            .status(429)
            .json({
              erro: "Muitas tentativas incorretas. Faça login novamente.",
            });
        }

        if (String(codigo).trim() !== registro.codigo) {
          return res.status(401).json({ erro: "Código inválido." });
        }

        codigosAdmin.delete(chave);

        return res.json({
          mensagem: "Login realizado com sucesso!",
          tipo: "admin",
          usuario: registro.usuario,
        });
      });

      return res.json({
        requerCodigo: true,
        tipo: "admin",
        email: admin.email,
        mensagem: "Enviamos um código de 6 dígitos para o seu e-mail.",
      });
    }

    const [clientes] = await pool.query(
      "SELECT id_cliente AS id, nome_completo AS nome, email, senha FROM tb_clientes WHERE email = ?",
      [email]
    );

    if (clientes.length > 0) {
      const cliente = clientes[0];

      if (cliente.senha !== senha) {
        return res.status(401).json({
          erro: "Senha incorreta.",
          senhaIncorreta: true,
          podeRedefinir: true,
          email: cliente.email,
        });
      }

      return res.json({
        mensagem: "Login realizado com sucesso!",
        tipo: "cliente",
        usuario: {
          id: cliente.id,
          nome: cliente.nome,
          email: cliente.email,
        },
      });
    }

    return res.status(401).json({ erro: "E-mail não cadastrado." });
  } catch (err) {
    console.error("Erro no login:", err);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

// ROTA POST: Cadastrar kitnet com foto
app.post("/api/kitnets", upload.single("imagem"), async (req, res) => {
  const { endereco, bairro, numero, valor_aluguel, disponibilidade } = req.body;
  const imagem = req.file ? `/uploads/${req.file.filename}` : null;

  if (!endereco || !bairro || !numero || !valor_aluguel || !disponibilidade) {
    return res
      .status(400)
      .json({ erro: "Preencha todos os campos da kitnet." });
  }

  try {
    const sql = `
      INSERT INTO tb_kitnets (endereco, bairro, numero, valor_aluguel, disponibilidade, imagem)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(sql, [
      endereco,
      bairro,
      Number(numero),
      Number(valor_aluguel),
      disponibilidade,
      imagem,
    ]);

    return res.status(201).json({
      mensagem: "Kitnet cadastrada com sucesso!",
      id_kitnet: result.insertId,
    });
  } catch (err) {
    console.error("Erro ao cadastrar kitnet:", err);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

// ROTA PUT: Atualizar kitnet (mantém a foto antiga se nenhuma nova for enviada)
app.put("/api/kitnets/:id", upload.single("imagem"), async (req, res) => {
  const { id } = req.params;
  const { endereco, bairro, numero, valor_aluguel, disponibilidade } = req.body;

  if (!endereco || !bairro || !numero || !valor_aluguel || !disponibilidade) {
    return res
      .status(400)
      .json({ erro: "Preencha todos os campos da kitnet." });
  }

  try {
    let sql;
    let valores;

    if (req.file) {
      const imagem = `/uploads/${req.file.filename}`;
      sql = `
        UPDATE tb_kitnets
        SET endereco = ?, bairro = ?, numero = ?, valor_aluguel = ?, disponibilidade = ?, imagem = ?
        WHERE id_kitnet = ?
      `;
      valores = [
        endereco,
        bairro,
        Number(numero),
        Number(valor_aluguel),
        disponibilidade,
        imagem,
        Number(id),
      ];
    } else {
      sql = `
        UPDATE tb_kitnets
        SET endereco = ?, bairro = ?, numero = ?, valor_aluguel = ?, disponibilidade = ?
        WHERE id_kitnet = ?
      `;
      valores = [
        endereco,
        bairro,
        Number(numero),
        Number(valor_aluguel),
        disponibilidade,
        Number(id),
      ];
    }

    const [result] = await pool.query(sql, valores);

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: "Kitnet não encontrada." });
    }

    return res.json({ mensagem: "Kitnet atualizada com sucesso!" });
  } catch (err) {
    console.error("Erro ao atualizar kitnet:", err);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

app.delete("/api/kitnets/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await pool.query(
      "DELETE FROM tb_kitnets WHERE id_kitnet = ?",
      [Number(id)]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: "Kitnet não encontrada." });
    }

    return res.json({ mensagem: "Kitnet deletada com sucesso!" });
  } catch (err) {
    if (err.errno === 1451 || err.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        erro: "Não é possível excluir esta kitnet pois existem reservas vinculadas a ela.",
      });
    }

    console.error("Erro ao deletar kitnet:", err);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

app.get("/api/kitnets", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM tb_kitnets");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: "Erro ao buscar kitnets" });
  }
});

app.post("/api/clientes", async (req, res) => {
  const { nome_completo, CPF, email, senha, telefone } = req.body;

  if (!nome_completo || !CPF || !email || !senha || !telefone) {
    return res
      .status(400)
      .json({ erro: "Preencha todos os campos obrigatórios." });
  }

  try {
    const sql = `
      INSERT INTO tb_clientes (nome_completo, CPF, email, senha, telefone)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(sql, [
      nome_completo,
      CPF,
      email,
      senha,
      telefone,
    ]);

    return res.status(201).json({
      mensagem: "Cadastro realizado com sucesso!",
      id_cliente: result.insertId,
    });
  } catch (err) {
    if (err.errno === 1062 || err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ erro: "Este CPF ou e-mail já está cadastrado." });
    }

    console.error("Erro ao cadastrar cliente:", err);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

// ETAPA 1: Gerar e enviar código de 6 dígitos para o e-mail do cliente
app.post("/api/redefinir-senha/solicitar-codigo", async (req, res) => {
  const { email } = req.body || {};

  if (!email) {
    return res.status(400).json({ erro: "Informe o e-mail cadastrado." });
  }

  const chave = String(email).trim().toLowerCase();

  try {
    const [clientes] = await pool.query(
      "SELECT id_cliente, nome_completo, email FROM tb_clientes WHERE email = ?",
      [chave]
    );

    if (clientes.length === 0) {
      return res
        .status(404)
        .json({ erro: "Nenhuma conta de cliente encontrada com este e-mail." });
    }

    // Evita envios repetidos em menos de 30 segundos
    const pendente = codigosRedefinicao.get(chave);
    if (pendente && Date.now() - pendente.enviadoEm < 30 * 1000) {
      return res
        .status(429)
        .json({ erro: "Aguarde alguns segundos antes de solicitar um novo código." });
    }

    const cliente = clientes[0];
    const codigo = String(crypto.randomInt(100000, 1000000));

    codigosRedefinicao.set(chave, {
      codigo,
      expiraEm: Date.now() + 10 * 60 * 1000, // 10 minutos
      enviadoEm: Date.now(),
      tentativas: 0,
    });

    await enviarCodigoRedefinicao({
      nome: cliente.nome_completo,
      email: cliente.email,
      codigo,
    });

    return res.json({
      mensagem: "Enviamos um código de 6 dígitos para o seu e-mail.",
    });
  } catch (erro) {
    console.error("Erro ao enviar código de redefinição:", erro);
    return res
      .status(500)
      .json({ erro: "Não foi possível enviar o código agora." });
  }
});

// ETAPA 2: Validar o código e atualizar a senha no banco
app.put("/api/redefinir-senha/", async (req, res) => {
  const { email, codigo, novaSenha } = req.body || {};

  if (!email || !codigo || !novaSenha) {
    return res
      .status(400)
      .json({ erro: "Preencha e-mail, código de verificação e a nova senha." });
  }

  const chave = String(email).trim().toLowerCase();
  const registro = codigosRedefinicao.get(chave);

  if (!registro) {
    return res
      .status(400)
      .json({ erro: "Nenhum código pendente. Solicite um novo código." });
  }

  if (Date.now() > registro.expiraEm) {
    codigosRedefinicao.delete(chave);
    return res
      .status(400)
      .json({ erro: "Código expirado. Solicite um novo código." });
  }

  registro.tentativas += 1;
  if (registro.tentativas > 5) {
    codigosRedefinicao.delete(chave);
    return res
      .status(429)
      .json({ erro: "Muitas tentativas incorretas. Solicite um novo código." });
  }

  if (String(codigo).trim() !== registro.codigo) {
    return res.status(401).json({ erro: "Código de verificação inválido." });
  }

  try {
    const sql = "UPDATE tb_clientes SET senha = ? WHERE email = ?";
    const [resultado] = await pool.query(sql, [novaSenha, chave]);

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: "Cliente não encontrado." });
    }

    // Remove o código após o uso para impedir reutilização
    codigosRedefinicao.delete(chave);

    return res.status(200).json({ mensagem: "Senha atualizada com sucesso!" });
  } catch (erro) {
    console.error("Erro ao atualizar senha:", erro);
    return res.status(500).json({ erro: "Erro interno no servidor." });
  }
});

app.post("/api/reservas", async (req, res) => {
  const { id, id_kitnet, email, nome, telefone, kitnet, entrada, saida } =
    req.body || {};

  if (!email) {
    return res.status(401).json({ erro: "Faça login para solicitar uma reserva." });
  }

  if (!id_kitnet) {
    return res.status(400).json({ erro: "Kitnet não identificada na página." });
  }

  if (!entrada || !saida) {
    return res.status(400).json({ erro: "Selecione as datas de entrada e saída." });
  }

const [anoI, mesI, diaI] = String(entrada).split("-").map(Number);
  const [anoF, mesF, diaF] = String(saida).split("-").map(Number);

  const utcInicio = Date.UTC(anoI, mesI - 1, diaI);
  const utcFim = Date.UTC(anoF, mesF - 1, diaF);

  // Conta diárias/noites entre entrada e saída (ex.: 01/01 a 05/01 = 4 dias).
  const dias = Math.round((utcFim - utcInicio) / (1000 * 60 * 60 * 24));

  if (!Number.isFinite(dias) || dias <= 0) {
    return res
      .status(400)
      .json({ erro: "A data de saída precisa ser posterior à data de entrada." });
  }

  try {
    // 1. Busca o cliente na tb_clientes
    const [clientes] = await pool.query(
      "SELECT id_cliente, nome_completo, CPF, email, telefone FROM tb_clientes WHERE id_cliente = ? OR LOWER(email) = LOWER(?)",
      [id || 0, email.trim()]
    );

    if (clientes.length === 0) {
      return res.status(403).json({
        erro: "Faça login com uma conta de cliente cadastrada para registrar uma reserva.",
      });
    }

    // 2. Busca os dados e a disponibilidade atual da kitnet na tb_kitnets
    const [kitnets] = await pool.query(
      "SELECT id_kitnet, bairro, endereco, numero, valor_aluguel, disponibilidade FROM tb_kitnets WHERE id_kitnet = ?",
      [Number(id_kitnet)]
    );

    if (kitnets.length === 0) {
      return res.status(404).json({ erro: "Kitnet não encontrada no banco de dados." });
    }

    const cliente = clientes[0];
    const kitnetDb = kitnets[0];

    // Impede reservar se já estiver em análise, indisponível ou em manutenção
    if (String(kitnetDb.disponibilidade).toLowerCase() !== "disponível") {
      return res.status(409).json({
        erro: "Esta kitnet já está indisponível ou com reserva em análise.",
      });
    }

    const valorBanco = Number(kitnetDb.valor_aluguel);
    const valorTotal = Number(valorBanco.toFixed(2));

    // 3. Grava na tb_reservas
    const sqlReserva = `
      INSERT INTO tb_reservas
        (id_cliente, id_kitnet, data_entrada, data_saida, valor_total, status_reserva)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [resultado] = await pool.query(sqlReserva, [
      cliente.id_cliente,
      kitnetDb.id_kitnet,
      entrada,
      saida,
      valorTotal,
      "Pendente",
    ]);

    // 4. Muda automaticamente o status da kitnet para "Reserva em análise"
    await pool.query(
      "UPDATE tb_kitnets SET disponibilidade = ? WHERE id_kitnet = ?",
      ["Reserva em análise", kitnetDb.id_kitnet]
    );

    // 5. Envia os e-mails com o pedido e o valor total calculado
    await enviarEmailReservaCliente({
      nome: cliente.nome_completo || nome,
      email: cliente.email,
      kitnet: `${unidade} (Pedido #${idReserva})`,
      entrada,
      saida,
      preco: `${valorFormatado} (${dias} ${dias === 1 ? "dia" : "dias"})`
    });

    await enviarEmailReservaAdmins({
      nome: cliente.nome_completo || nome,
      email: cliente.email,
      telefone: cliente.telefone || telefone || null,
      cpf: cliente.CPF || null,
      kitnet: `${unidade} (Pedido #${idReserva})`,
      entrada,
      saida,
      preco: `${valorFormatado} (${dias} ${dias === 1 ? "dia" : "dias"})`
    });

    return res.status(201).json({
      ok: true,
      id_reserva: idReserva,
      valor_total: valorTotal,
      mensagem: "Solicitação de reserva feita! Confira seu email",
    });
  } catch (err) {
    console.error("Erro ao processar reserva:", err);
    return res
      .status(500)
      .json({ erro: "Não foi possível salvar a solicitação de reserva agora." });
  }
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});