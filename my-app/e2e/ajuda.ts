import type { Page } from '@playwright/test';

/** Mesmas credenciais do seed (scripts/seed.ts). */
export const CONTAS = {
  admin: { login: 'paulo@seupaulobuteco.com.br', senha: 'SeuPaulo@2026' },
  atendente: { login: 'balcao@seupaulobuteco.com.br', senha: 'Balcao@2026' },
  gestor: { login: 'rh@horizonte.example.com', senha: 'Gestor@2026' },
  funcionario: { login: '529.982.247-25', senha: 'Almoco@2026' },
};
export const CODIGO_TABLET = '246810';

export async function entrar(page: Page, conta: keyof typeof CONTAS) {
  await page.goto('/firma/entrar');
  await page.getByLabel('CPF ou e-mail').fill(CONTAS[conta].login);
  await page.getByLabel('Senha').fill(CONTAS[conta].senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL((u) => !u.pathname.endsWith('/entrar'));
}

export async function sair(page: Page) {
  await page.context().clearCookies();
}

/** Screenshot de página inteira, depois que fontes e imagens carregaram. */
export async function foto(page: Page, nome: string, inteira = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `e2e/telas/${nome}.png`, fullPage: inteira, animations: 'disabled' });
}

/** CNPJ válido aleatório (para cadastrar empresas novas a cada rodada). */
export function cnpjAleatorio(): string {
  const base = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).concat([0, 0, 0, 1]);
  const dv = (nums: number[]) => {
    const pesos = nums.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = nums.reduce((s, n, i) => s + n * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  base.push(dv(base));
  base.push(dv(base));
  return base.join('');
}

/** CPF válido aleatório. */
export function cpfAleatorio(): string {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (nums: number[], p: number) => {
    const r = (nums.reduce((s, n, i) => s + n * (p - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(d, 10));
  d.push(dv(d, 11));
  return d.join('');
}
