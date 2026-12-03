import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { config } from 'dotenv';
import { Pool } from 'pg';

/**
 * Banco de dev limpo e com os dados fictícios antes de cada rodada, no mesmo relógio
 * parado do servidor (FIRMA_AGORA). A Ana (conta de teste) começa o dia sem almoço,
 * para o teste do balcão registrar o dela.
 */
export default async function preparar() {
  config({ path: '.env.local', quiet: true });
  mkdirSync('e2e/telas', { recursive: true });
  execSync('npm run db:seed', { stdio: 'inherit', env: process.env });
  await zerarAlmocoDaAna();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  // A Horizonte aceita confirmação até 13h nos testes, para o "Vou almoçar hoje" aparecer ao meio-dia.
  await pool.query(`UPDATE empresas SET confirmacao_ate = 780 WHERE codigo_convite = 'HRZ7K2'`);
  await pool.end();
}

/**
 * Tira o almoço do dia da Ana (e a avaliação dele). Roda no início da rodada e de
 * novo na fase 3: a fase 2 registra o almoço dela no balcão, e a fase 3 precisa
 * dela ainda sem almoço para testar o "Vou almoçar hoje".
 */
export async function zerarAlmocoDaAna() {
  config({ path: '.env.local', quiet: true });
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const dia = process.env.FIRMA_AGORA!.slice(0, 10);
  await pool.query(
    `DELETE FROM avaliacoes WHERE refeicao_id IN (
       SELECT r.id FROM refeicoes r JOIN funcionarios f ON f.id = r.funcionario_id JOIN usuarios u ON u.id = f.usuario_id
       WHERE u.nome = 'Ana Beatriz Costa' AND r.data = $1)`,
    [dia],
  );
  await pool.query(
    `DELETE FROM refeicoes WHERE data = $1 AND funcionario_id = (
       SELECT f.id FROM funcionarios f JOIN usuarios u ON u.id = f.usuario_id WHERE u.nome = 'Ana Beatriz Costa')`,
    [dia],
  );
  await pool.end();
}
