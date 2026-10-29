// Postgres local para desenvolvimento e testes, sem Docker.
// Roda um Postgres de verdade (binário oficial) em .firma-pg/, na porta 5433,
// e cria os bancos `firma` (dev) e `firma_test` (testes). Ctrl+C desliga.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';

const dir = path.resolve(import.meta.dirname, '..', '.firma-pg');
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'firma',
  password: 'firma',
  port: 5433,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

if (!existsSync(path.join(dir, 'PG_VERSION'))) await pg.initialise();
await pg.start();

const client = pg.getPgClient();
await client.connect();
const { rows } = await client.query('SELECT datname FROM pg_database');
const existentes = new Set(rows.map((r) => r.datname));
for (const nome of ['firma', 'firma_test']) {
  if (!existentes.has(nome)) await pg.createDatabase(nome);
}
await client.end();

console.log('Postgres local pronto em postgres://firma:firma@localhost:5433 (bancos firma e firma_test)');

const parar = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
setInterval(() => {}, 1 << 30);
