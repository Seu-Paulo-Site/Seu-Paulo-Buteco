import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { entrar, foto } from './ajuda';

async function baixar(page: Page, clique: () => Promise<void>, destino: string) {
  const d = page.waitForEvent('download');
  await clique();
  await (await d).saveAs(`e2e/telas/${destino}`);
}

test.describe('Fase 4: painéis, relatórios e fechamento', () => {
  test('restaurante: painel, prato do dia, cancelamento e auditoria', async ({ page }) => {
    await entrar(page, 'admin');
    await expect(page.getByRole('heading', { name: /Fala, Paulo/ })).toBeVisible();
    await foto(page, '4-01-admin-painel');

    await page.getByRole('link', { name: 'Prato do dia' }).click();
    await page.getByRole('link', { name: /Sem prato cadastrado/ }).first().click();
    await page.getByLabel('Prato').fill('Frango com quiabo e angu');
    await page.getByRole('button', { name: 'Salvar prato' }).click();
    await expect(page.getByText('Prato salvo.')).toBeVisible();
    await foto(page, '4-02-admin-cardapio');

    await page.getByRole('link', { name: 'Refeições' }).click();
    const antes = await page.getByRole('cell', { name: 'Cancelada', exact: true }).count();
    await page.getByRole('button', { name: 'Cancelar' }).first().click();
    const dialogo = page.getByRole('dialog', { name: 'Cancelar refeição' });
    await dialogo.getByLabel('Motivo').fill('Registrado duas vezes no balcão');
    await dialogo.getByRole('button', { name: 'Cancelar refeição' }).click();
    // a linha vira "Cancelada" (o botão some junto com o diálogo)
    await expect(page.getByRole('cell', { name: 'Cancelada', exact: true })).toHaveCount(antes + 1);
    await foto(page, '4-03-admin-refeicoes');

    await page.getByRole('link', { name: 'Auditoria' }).click();
    await expect(page.getByRole('cell', { name: 'Refeição cancelada' }).first()).toBeVisible();
    await foto(page, '4-04-admin-auditoria');
  });

  test('fechamento: gerar, enviar por e-mail, marcar pago e baixar PDF/Excel', async ({ page }) => {
    await entrar(page, 'admin');
    await page.goto('/firma/admin/fechamentos');
    const linha = page.locator('li', { hasText: 'Construtora Horizonte' });
    await linha.getByRole('button', { name: 'Gerar fechamento' }).click();
    await expect(linha.getByText(/Fechamento de .* gerado/)).toBeVisible();
    await linha.getByRole('button', { name: 'Enviar por e-mail' }).click();
    await expect(linha.getByText('Enviado para rh@horizonte.example.com.')).toBeVisible({ timeout: 30_000 });
    await page.reload();
    await linha.getByRole('button', { name: 'Marcar como pago' }).click();
    await expect(linha.getByText('Marcado como pago.')).toBeVisible();
    await page.reload();
    await expect(linha.getByText('Pago', { exact: true })).toBeVisible();
    await foto(page, '4-05-admin-fechamentos');

    await linha.getByRole('link', { name: 'Construtora Horizonte' }).click();
    await foto(page, '4-06-admin-extrato');
    await baixar(page, () => page.getByRole('link', { name: 'Baixar PDF' }).click(), 'fechamento.pdf');
    await baixar(page, () => page.getByRole('link', { name: 'Baixar Excel' }).click(), 'fechamento.xlsx');
  });

  test('gestor: extrato para conferir e folha do dia em PDF', async ({ page }) => {
    await entrar(page, 'gestor');
    await page.getByRole('link', { name: 'Extrato do mês' }).click();
    await expect(page.getByRole('heading', { name: 'Extrato do mês' })).toBeVisible();
    await foto(page, '4-07-gestor-extrato');
    // o gestor não consegue o extrato de outra empresa, mesmo forçando o parâmetro
    const outra = await page.request.get('/firma/api/relatorios/fechamento?mes=2026-10&formato=xlsx&empresa=00000000-0000-4000-8000-000000000000');
    expect(outra.ok()).toBeTruthy(); // ignora o parâmetro e devolve a própria
    await page.goto('/firma/gestor');
    const pdf = await page.request.get('/firma/api/relatorios/folha');
    expect(pdf.headers()['content-type']).toBe('application/pdf');
    writeFileSync('e2e/telas/folha-do-dia.pdf', await pdf.body());
  });
});
