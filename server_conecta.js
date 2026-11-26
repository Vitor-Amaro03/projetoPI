// server_conecta.js
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'db_memMoradias',
  waitForConnections: true,
  connectionLimit: 10
});

pool.getConnection()
  .then((conn) => {
    console.log('Conectado ao banco db_memMoradias com sucesso!');
    conn.release();
  })
  .catch((err) => {
    console.error('Erro ao conectar no MySQL:', err.message);
  });

export default pool;