// npm run check: can this app reach your database? Prints what is in it.
require('dotenv').config();

const green = s => `\x1b[32m${s}\x1b[0m`;
const red = s => `\x1b[31m${s}\x1b[0m`;

async function checkMongo() {
  const { MongoClient } = require('mongodb');
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    const dbName = process.env.MONGODB_DB;
    if (!dbName) {
      const dbs = await client.db().admin().listDatabases();
      console.log(green('Connected to MongoDB.'));
      console.log('Set MONGODB_DB in .env to one of these databases:');
      dbs.databases.filter(d => !['admin', 'local', 'config'].includes(d.name))
        .forEach(d => console.log('  ' + d.name));
      return;
    }
    const db = client.db(dbName);
    const cols = await db.listCollections().toArray();
    console.log(green(`Connected to MongoDB database "${dbName}".`));
    if (cols.length === 0) console.log(red('This database has no collections. Check the MONGODB_DB name.'));
    for (const c of cols) {
      const n = await db.collection(c.name).estimatedDocumentCount();
      console.log(`  ${c.name}: ${n} documents`);
    }
    if (!process.env.TEAM) console.log(red('Also set TEAM in .env (for example team07), so your saved data has its own name.'));
    console.log('\nYou are ready. Open Copilot Chat, switch to Agent, and paste the first prompt from README.md.');
  } finally {
    await client.close();
  }
}

async function checkSql() {
  const sql = require('mssql');
  const pool = await sql.connect({
    server: process.env.SQL_SERVER,
    database: process.env.SQL_DATABASE,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    options: { encrypt: true, trustServerCertificate: true },
    connectionTimeout: 10000
  });
  try {
    const r = await pool.request().query(`
      SELECT s.name + '.' + t.name AS tbl, SUM(p.rows) AS n
      FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id
      JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
      GROUP BY s.name, t.name ORDER BY tbl;`);
    console.log(green(`Connected to SQL Server database "${process.env.SQL_DATABASE}".`));
    r.recordset.forEach(row => console.log(`  ${row.tbl}: ${row.n} rows`));
    console.log('\nYou are ready. Open Copilot Chat, switch to Agent, and paste the first prompt from README.md.');
  } finally {
    await pool.close();
  }
}

(async () => {
  try {
    if (process.env.MONGODB_URI) await checkMongo();
    else if (process.env.SQL_SERVER && process.env.SQL_PASSWORD) await checkSql();
    else {
      console.log(red('No connection settings found.'));
      console.log('Copy .env.example to a new file named .env and fill in MONGODB_URI (or the SQL Server lines).');
      process.exitCode = 1;
    }
  } catch (err) {
    console.log(red('Could not connect: ' + err.message));
    console.log('Paste this whole message into Copilot Chat and ask: "Why can\'t I connect, and what should I check?"');
    console.log('Common causes: wrong password in the connection string; Atlas Network Access does not allow 0.0.0.0/0;');
    console.log('for SQL Server, you are not on UW Wi-Fi or Husky OnNet (Codespaces cannot reach the class server).');
    process.exitCode = 1;
  }
})();
