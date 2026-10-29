import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

/** Banco de dev limpo e com os dados fictícios antes de cada rodada. */
export default function preparar() {
  mkdirSync('e2e/telas', { recursive: true });
  execSync('npm run db:seed', { stdio: 'inherit' });
}
