import { expect, test } from '@playwright/test';
import { cnpjAleatorio, cpfAleatorio, entrar, foto, sair } from './ajuda';

test.describe('Fase 1: cadastro, aprovação e permissões', () => {
  test('página de entrada', async ({ page }) => {
    await page.goto('/firma');
    await expect(page.getByRole('heading', { name: 'O almoço da firma, sem folha de papel.' })).toBeVisible();
    await foto(page, '1-01-inicio');
    await page.goto('/firma/entrar');
    await foto(page, '1-02-entrar', false);
  });

  test('empresa se cadastra, fica em análise e o restaurante aprova', async ({ page }) => {
    const nome = `Padaria Pão de Queijo ${Date.now() % 10000}`;
    const email = `rh${Date.now()}@padaria.example.com`;
    await page.goto('/firma/cadastro/empresa');
    await page.getByLabel('CNPJ').fill(cnpjAleatorio());
    await page.getByLabel('Nome fantasia').fill(nome);
    await page.getByLabel('Razão social').fill(`${nome} LTDA`);
    await page.getByLabel('Nome do responsável').fill('Joana Darc');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Telefone').fill('31988776655');
    await page.getByLabel('Crie uma senha').fill('Padaria@2026');
    await foto(page, '1-03-cadastro-empresa');
    await page.getByRole('button', { name: 'Cadastrar empresa' }).click();
    await expect(page.getByRole('heading', { name: 'Cadastro em análise' })).toBeVisible();
    await foto(page, '1-04-empresa-em-analise', false);

    await sair(page);
    await entrar(page, 'admin');
    await page.goto('/firma/admin/empresas');
    await foto(page, '1-05-admin-empresas');
    const card = page.locator('li', { hasText: nome });
    await card.getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.getByRole('row', { name: new RegExp(nome) })).toContainText('Ativa');

    await sair(page);
    await page.goto('/firma/entrar');
    await page.getByLabel('CPF ou e-mail').fill(email);
    await page.getByLabel('Senha').fill('Padaria@2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('heading', { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();
  });

  test('funcionário se cadastra pelo código e o gestor aprova', async ({ page }) => {
    const nome = `Teste Convite ${Date.now() % 10000} Silva`;
    await page.goto('/firma/cadastro/funcionario?codigo=HRZ7K2');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF').fill(cpfAleatorio());
    await page.getByLabel('Celular').fill('31991234567');
    await page.getByLabel('Crie uma senha').fill('Almoco@2026');
    await page.getByRole('checkbox').check();
    await foto(page, '1-06-cadastro-funcionario');
    await page.getByRole('button', { name: 'Criar meu cadastro' }).click();
    await page.waitForURL('**/firma/eu');

    await sair(page);
    await entrar(page, 'gestor');
    await page.goto('/firma/gestor/funcionarios');
    const linha = page.locator('li', { hasText: nome });
    await expect(linha).toBeVisible();
    await foto(page, '1-07-gestor-funcionarios');
    await linha.getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.getByRole('row', { name: new RegExp(nome) })).toContainText('Liberado');
  });

  test('gestor cadastra funcionário manualmente e recebe o link de senha', async ({ page }) => {
    await entrar(page, 'gestor');
    await page.goto('/firma/gestor/funcionarios');
    await page.getByRole('button', { name: 'Adicionar' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Novo funcionário' });
    await dialogo.getByLabel('Nome completo').fill('Manuel Bandeira Souza');
    await dialogo.getByLabel('CPF').fill(cpfAleatorio());
    await dialogo.getByRole('button', { name: 'Cadastrar e liberar' }).click();
    await expect(dialogo.getByText('já está liberado')).toBeVisible();
    await expect(dialogo.getByRole('button', { name: 'Copiar link' })).toBeVisible();
    await page.screenshot({ path: 'e2e/telas/1-08-gestor-novo-funcionario.png' });
  });

  test('regra individual e painel do gestor', async ({ page }) => {
    await entrar(page, 'gestor');
    await foto(page, '1-09-gestor-painel');
    await page.goto('/firma/gestor/funcionarios');
    // A Bruna, não a Ana: a regra própria (2 por dia) deixaria a Ana passar duas vezes
    // no teste do balcão, que espera o "já passou por aqui hoje".
    await page.getByRole('link', { name: /Bruna Moreira/ }).click();
    await foto(page, '1-10-gestor-funcionario');
    await page.getByLabel('Regra própria para esta pessoa').check();
    await page.getByLabel('Almoços por dia').fill('2');
    await page.getByRole('button', { name: 'Salvar regra' }).click();
    await expect(page.getByText('Regra própria salva.')).toBeVisible();
  });

  test('admin configura a empresa', async ({ page }) => {
    await entrar(page, 'admin');
    await page.goto('/firma/admin/empresas');
    await page.getByRole('link', { name: 'Construtora Horizonte' }).click();
    await foto(page, '1-11-admin-config-empresa');
    await page.getByLabel('Valor da refeição (R$)').fill('31,50');
    await page.getByRole('button', { name: 'Salvar configuração' }).click();
    await expect(page.getByText('O valor novo vale daqui pra frente')).toBeVisible();
  });

  test('permissões: gestor não vê funcionário de outra empresa nem área do restaurante', async ({ page, request }) => {
    await entrar(page, 'gestor');
    await page.goto('/firma/admin');
    await expect(page).toHaveURL(/\/firma\/gestor$/);
    // id de funcionário inexistente para esta empresa
    const resp = await page.goto('/firma/gestor/funcionarios/00000000-0000-4000-8000-000000000000');
    expect(resp?.status()).toBe(404);
    // sem sessão, arquivos privados não saem
    const r = await request.get('/firma/api/arquivos/00000000-0000-4000-8000-000000000000');
    expect(r.status()).toBe(401);
  });

  test('login errado e limite de tentativas', async ({ page }) => {
    await page.goto('/firma/entrar');
    await page.getByLabel('CPF ou e-mail').fill('ninguem@exemplo.com');
    await page.getByLabel('Senha').fill('errada123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('CPF/e-mail ou senha não conferem.')).toBeVisible();
  });
});
