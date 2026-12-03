import { readFileSync } from 'node:fs';
import { devices, expect, test } from '@playwright/test';
import { cpfAleatorio, entrar, foto, sair } from './ajuda';
import { zerarAlmocoDaAna } from './preparar';

// Página do funcionário: sempre no celular.
test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium' });

test.describe('Fase 3: página do funcionário', () => {
  test('início, vou almoçar, QR dinâmico, histórico e avaliação', async ({ page }) => {
    // a fase 2 registrou o almoço da Ana no balcão: começa o dia dela de novo
    await zerarAlmocoDaAna();
    await entrar(page, 'funcionario');
    await expect(page).toHaveURL(/\/firma\/eu$/);
    await expect(page.getByRole('heading', { name: 'E aí, Ana!' })).toBeVisible();
    await foto(page, '3-01-inicio');

    // o seed pode já ter confirmado a Ana: desmarca e marca de novo, testando os dois sentidos
    const desmarcar = page.getByRole('button', { name: 'Mudei de ideia, não vou' });
    if (await desmarcar.isVisible()) {
      await desmarcar.click();
      await expect(page.getByRole('heading', { name: 'Vai almoçar no Seu Paulo hoje?' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Vou almoçar hoje' }).click();
    await expect(page.getByRole('heading', { name: 'Você confirmou: vem almoçar hoje' })).toBeVisible();

    // avaliação do último almoço sem nota
    const avaliar = page.getByRole('region', { name: /Como tava o almoço/ });
    if (await avaliar.isVisible()) {
      await avaliar.getByRole('radio', { name: '5 estrelas' }).click();
      await avaliar.getByLabel('Comentário').fill('Tutu de primeira!');
      await foto(page, '3-02-avaliacao');
      await avaliar.getByRole('button', { name: 'Enviar avaliação' }).click();
      await expect(page.getByText('Valeu demais! A cozinha agradece.')).toBeVisible();
    }

    await page.getByRole('link', { name: 'Meu QR', exact: true }).click();
    const qr = page.getByRole('img', { name: 'QR code para o balcão' });
    await expect(qr).toBeVisible();
    await expect(qr.locator('svg')).toBeVisible();
    const token = await qr.getAttribute('data-token');
    expect(token).toMatch(/^SP1\./);
    await foto(page, '3-03-qr');

    await page.getByRole('link', { name: 'Histórico' }).click();
    await expect(page.getByRole('heading', { name: 'Dia a dia' })).toBeVisible();
    await foto(page, '3-04-historico');

    await page.getByRole('link', { name: 'Conta', exact: true }).click();
    await foto(page, '3-05-conta');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Baixar meus dados' }).click();
    const arquivo = await (await download).path();
    const dados = JSON.parse(readFileSync(arquivo, 'utf8'));
    expect(dados.titular.cpf).toBe('52998224725');
    expect(dados.refeicoes.length).toBeGreaterThan(0);
  });

  test('outro funcionário não consegue QR de ninguém e quem espera aprovação vê o aviso', async ({ page }) => {
    const cpf = cpfAleatorio();
    const nome = `Joaquim Teste ${Date.now() % 10000}`;
    await page.goto('/firma/cadastro/funcionario?codigo=HRZ7K2');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF').fill(cpf);
    await page.getByLabel('Celular').fill('31990001111');
    await page.getByLabel('Crie uma senha').fill('Joaquim@2026');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Criar meu cadastro' }).click();
    await expect(page.getByRole('heading', { name: /Quase lá, Joaquim!/ })).toBeVisible();
    await foto(page, '3-06-aguardando');
    // sem aprovação, a API de QR recusa
    expect((await page.request.get('/firma/api/eu/qr')).status()).toBe(403);
    // e a área do gestor não abre para funcionário
    await page.goto('/firma/gestor');
    await expect(page).toHaveURL(/\/firma\/eu$/);

    // gestor aprova; o funcionário exclui os próprios dados (LGPD)
    await sair(page);
    await entrar(page, 'gestor');
    await page.goto('/firma/gestor/funcionarios');
    await page.locator('li', { hasText: nome }).getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.getByRole('row', { name: new RegExp(nome) })).toBeVisible();
    await sair(page);

    await page.goto('/firma/entrar');
    await page.getByLabel('CPF ou e-mail').fill(cpf);
    await page.getByLabel('Senha').fill('Joaquim@2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/firma/eu');
    await page.getByRole('link', { name: 'Conta', exact: true }).click();
    await page.getByRole('button', { name: 'Excluir meus dados' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Excluir meus dados' });
    await dialogo.getByLabel('Para confirmar, digite EXCLUIR').fill('EXCLUIR');
    await foto(page, '3-07-excluir-dados', false);
    await dialogo.getByRole('button', { name: 'Excluir para sempre' }).click();
    await page.waitForURL('**/firma?excluido=1');

    // o login não existe mais
    await page.goto('/firma/entrar');
    await page.getByLabel('CPF ou e-mail').fill(cpf);
    await page.getByLabel('Senha').fill('Joaquim@2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('CPF/e-mail ou senha não conferem.')).toBeVisible();
  });
});
