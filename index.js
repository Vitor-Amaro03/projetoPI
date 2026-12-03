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
      "SELECT id_cliente AS id, nome_completo AS nome, email FROM tb_clientes WHERE email = ? AND senha = ?",
      [email, senha]
    );

    if (clientes.length > 0) {
      return res.json({
        mensagem: "Login realizado com sucesso!",
        tipo: "cliente",
        usuario: clientes[0],
      });
    }

    return res.status(401).json({ erro: "E-mail ou senha inválidos." });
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

app.put("/api/redefinir-senha/", async (req, res) => {
  const email = req.body.email;
  const novaSenha = req.body.novaSenha;

  if (!email || !novaSenha) {
    return res
      .status(400)
      .json({ mensagem: "Preencha e-mail e a nova senha." });
  }

  try {
    const sql = "UPDATE tb_clientes SET senha = ? WHERE email = ?";
    const [resultado] = await pool.query(sql, [novaSenha, email]);

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ mensagem: "Cliente não encontrado." });
    }

    return res.status(200).json({ mensagem: "Senha atualizada com sucesso!" });
  } catch (erro) {
    console.error("Erro ao atualizar senha:", erro);
    return res.status(500).json({ mensagem: "Erro interno no servidor." });
  }
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});
