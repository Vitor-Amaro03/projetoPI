// index.js
import express from 'express';
import path from 'path';
import pool from './server_conecta.js';

const app = express();
const port = 3000;


app.use(express.json());
app.use(express.static('public'));

app.post('/api/login', async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: 'Preencha e-mail e senha.' });
  }

  try {
    const [admins] = await pool.query(
      'SELECT id_adm AS id, nome, email FROM tb_admin WHERE email = ? AND senha = ?',
      [email, senha]
    );

    if (admins.length > 0) {
      return res.json({
        mensagem: 'Login realizado com sucesso!',
        tipo: 'admin',
        usuario: admins[0]
      });
    }

    const [clientes] = await pool.query(
      'SELECT id_cliente AS id, nome_completo AS nome, email FROM tb_clientes WHERE email = ? AND senha = ?',
      [email, senha]
    );

    if (clientes.length > 0) {
      return res.json({
        mensagem: 'Login realizado com sucesso!',
        tipo: 'cliente',
        usuario: clientes[0]
      });
    }

    return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  } catch (err) {
    console.error('Erro no login:', err);
    return res.status(500).json({ erro: 'Erro interno no servidor.' });
  }
}); 

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});

app.get('/api/kitnets', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM tb_kitnets');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao buscar kitnets' });
  }
});

app.post('/api/clientes', async (req, res) => {
  const { nome_completo, CPF, email, senha, telefone } = req.body;

  try {
    const sql = `
      INSERT INTO tb_clientes (nome_completo, CPF, email, senha, telefone)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(sql, [nome_completo, CPF, email, senha, telefone]);

    res.status(201).json({
      mensagem: 'Cliente cadastrado com sucesso!',
      id_cliente: result.insertId
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao cadastrar cliente (verifique CPF/email duplicado)' });
  }
});
