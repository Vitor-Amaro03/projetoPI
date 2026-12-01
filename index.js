import express from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import pool from './server_conecta.js';

const app = express();
const port = 3000;

// Garante que a pasta public/uploads exista automaticamente
const pastaUploads = 'public/uploads';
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
  }
});

const upload = multer({ storage });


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

// ROTA POST: Cadastrar kitnet com foto
app.post('/api/kitnets', upload.single('imagem'), async (req, res) => {
  const { endereco, bairro, numero, valor_aluguel, disponibilidade } = req.body;
  const imagem = req.file ? `/uploads/${req.file.filename}` : null;

  if (!endereco || !bairro || !numero || !valor_aluguel || !disponibilidade) {
    return res.status(400).json({ erro: 'Preencha todos os campos da kitnet.' });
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
      imagem
    ]);

    return res.status(201).json({
      mensagem: 'Kitnet cadastrada com sucesso!',
      id_kitnet: result.insertId
    });
  } catch (err) {
    console.error('Erro ao cadastrar kitnet:', err);
    return res.status(500).json({ erro: 'Erro interno no servidor.' });
  }
});

// ROTA PUT: Atualizar kitnet (mantém a foto antiga se nenhuma nova for enviada)
app.put('/api/kitnets/:id', upload.single('imagem'), async (req, res) => {
  const { id } = req.params;
  const { endereco, bairro, numero, valor_aluguel, disponibilidade } = req.body;

  if (!endereco || !bairro || !numero || !valor_aluguel || !disponibilidade) {
    return res.status(400).json({ erro: 'Preencha todos os campos da kitnet.' });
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
      valores = [endereco, bairro, Number(numero), Number(valor_aluguel), disponibilidade, imagem, Number(id)];
    } else {
      sql = `
        UPDATE tb_kitnets
        SET endereco = ?, bairro = ?, numero = ?, valor_aluguel = ?, disponibilidade = ?
        WHERE id_kitnet = ?
      `;
      valores = [endereco, bairro, Number(numero), Number(valor_aluguel), disponibilidade, Number(id)];
    }

    const [result] = await pool.query(sql, valores);

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Kitnet não encontrada.' });
    }

    return res.json({ mensagem: 'Kitnet atualizada com sucesso!' });
  } catch (err) {
    console.error('Erro ao atualizar kitnet:', err);
    return res.status(500).json({ erro: 'Erro interno no servidor.' });
  }
});

app.delete('/api/kitnets/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await pool.query(
      'DELETE FROM tb_kitnets WHERE id_kitnet = ?',
      [Number(id)]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Kitnet não encontrada.' });
    }

    return res.json({ mensagem: 'Kitnet deletada com sucesso!' });
  } catch (err) {
    if (err.errno === 1451 || err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        erro: 'Não é possível excluir esta kitnet pois existem reservas vinculadas a ela.'
      });
    }

    console.error('Erro ao deletar kitnet:', err);
    return res.status(500).json({ erro: 'Erro interno no servidor.' });
  }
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
    
    if (!nome_completo || !CPF || !email || !senha || !telefone) {
        return res.status(400).json({ erro: 'Preencha todos os campos obrigatórios.' });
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
            telefone
        ]);
        
        return res.status(201).json({
            mensagem: 'Cadastro realizado com sucesso!',
            id_cliente: result.insertId
        });
    } catch (err) {
        if (err.errno === 1062 || err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ erro: 'Este CPF ou e-mail já está cadastrado.' });
        }
        
        console.error('Erro ao cadastrar cliente:', err);
        return res.status(500).json({ erro: 'Erro interno no servidor.' });
    }
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});