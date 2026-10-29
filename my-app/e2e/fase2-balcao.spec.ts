import { expect, test, type Page } from '@playwright/test';
import { CODIGO_TABLET, CONTAS, entrar, foto } from './ajuda';

const ORIGEM = 'http://localhost:3118';

/** Pareia o tablet (código do seed) e entra como atendente. */
async function abrirBalcao(page: Page) {
  await page.goto('/firma/balcao');
  await expect(page).toHaveURL(/\/firma\/balcao\/parear$/);
  await foto(page, '2-01-parear-tablet', false);
  await page.getByLabel('Código de 6 números').fill(CODIGO_TABLET);
  await page.getByRole('button', { name: 'Parear este tablet' }).click();
  await page.waitForURL('**/firma/balcao/entrar');
  await page.getByLabel('E-mail').fill(CONTAS.atendente.login);
  await page.getByLabel('Senha').fill(CONTAS.atendente.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('**/firma/balcao');
  await expect(page.getByRole('heading', { name: 'Mostra o QR aí!' })).toBeVisible();
}

/** O QR que o celular da Ana mostraria agora (mesma API que a página dela usa). */
async function qrDaAna(page: Page): Promise<string> {
  const ctx = await page.context().browser()!.newContext({ baseURL: ORIGEM });
  const celular = await ctx.newPage();
  await entrar(celular, 'funcionario');
  const r = await celular.request.get('/firma/api/eu/qr');
  const { lote } = await r.json();
  await ctx.close();
  return lote[0].token;
}

async function lerCodigo(page: Page, token: string) {
  await page.getByRole('button', { name: 'Digitar código' }).click();
  await page.getByRole('textbox', { name: 'Código do QR' }).fill(token);
  await page.getByRole('button', { name: 'Conferir' }).click();
}

async function assinar(page: Page) {
  const area = page.getByLabel('Área de assinatura');
  const caixa = (await area.boundingBox())!;
  await page.mouse.move(caixa.x + 40, caixa.y + caixa.height / 2);
  await page.mouse.down();
  for (let i = 0; i <= 24; i++) {
    await page.mouse.move(caixa.x + 40 + i * 14, caixa.y + caixa.height / 2 + Math.sin(i / 2) * 30);
  }
  await page.mouse.up();
}

test.describe('Fase 2: balcão', () => {
  test('QR, assinatura, anti-duplicação, busca manual e modo offline', async ({ page, context }) => {
    await abrirBalcao(page);
    await foto(page, '2-02-balcao', false);

    // 1) QR válido: verde, assina, registra
    const token = await qrDaAna(page);
    await lerCodigo(page, token);
    await expect(page.getByText('Liberado!')).toBeVisible();
    await expect(page.getByText('Ana Beatriz Costa')).toBeVisible();
    await assinar(page);
    await foto(page, '2-03-liberado-assinatura', false);
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Bom almoço, Ana!')).toBeVisible();
    await foto(page, '2-04-bom-almoco', false);
    await page.getByRole('button', { name: 'Registrado' }).click();

    // 2) mesmo QR de novo: vermelho
    await lerCodigo(page, token);
    await expect(page.getByText('Não liberado')).toBeVisible();
    await expect(page.getByText(/já foi usado|Já passou por aqui/)).toBeVisible();
    // 3) QR novo da mesma pessoa: já almoçou hoje
    await page.getByRole('button', { name: 'Não liberado' }).click();
    await lerCodigo(page, await qrDaAna(page));
    await expect(page.getByText('Já passou por aqui hoje, sô!')).toBeVisible();
    await foto(page, '2-05-nao-liberado', false);
    await page.getByRole('button', { name: 'Não liberado' }).click();

    // 4) busca manual sem acento
    await page.getByRole('button', { name: 'Buscar nome' }).click();
    await page.getByRole('textbox', { name: 'Nome ou CPF' }).fill('sebastiao');
    await expect(page.getByRole('button', { name: /Sebastião Ribeiro/ })).toBeVisible();
    await foto(page, '2-06-busca-manual', false);
    await page.keyboard.press('Escape');

    // 5) sem internet: convidado é anotado na fila e sincroniza quando a rede volta
    await page.getByRole('button', { name: /Convidados/ }).click();
    const convidado = page.getByRole('button', { name: /Larissa Mota/ });
    await expect(convidado).toBeVisible();
    await context.setOffline(true);
    await convidado.click();
    await expect(page.getByText('Sem internet', { exact: true }).last()).toBeVisible();
    await assinar(page);
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Anotado!')).toBeVisible();
    await foto(page, '2-07-offline-anotado', false);
    await page.getByRole('button', { name: 'Registrado' }).click();
    await expect(page.getByRole('button', { name: /1 na fila/ })).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByRole('button', { name: /na fila/ })).toHaveCount(0, { timeout: 20_000 });

    // 6) o convidado sincronizado aparece como "já almoçou"
    await page.getByRole('button', { name: /Convidados/ }).click();
    await expect(page.getByRole('button', { name: /Larissa Mota/ })).toContainText('Já almoçou', { timeout: 15_000 });
    await page.keyboard.press('Escape');
    await foto(page, '2-08-balcao-depois', false);
  });

  test('HTTP: 10 check-ins simultâneos da mesma pessoa, só um entra', async ({ page }) => {
    // o tablet já foi pareado no teste anterior? cada teste tem contexto novo: pareia de novo via admin
    await entrar(page, 'admin');
    await page.goto('/firma/admin/equipe');
    await page.getByRole('button', { name: 'Gerar código' }).first().click();
    const dialogo = page.getByRole('dialog', { name: /Parear/ });
    await dialogo.getByRole('button', { name: 'Gerar código' }).click();
    const codigo = (await dialogo.locator('p.f-numero').innerText()).trim();
    await page.context().clearCookies();
    await page.goto('/firma/balcao/parear');
    await page.getByLabel('Código de 6 números').fill(codigo);
    await page.getByRole('button', { name: 'Parear este tablet' }).click();
    await page.waitForURL('**/firma/balcao/entrar');
    await page.getByLabel('E-mail').fill(CONTAS.atendente.login);
    await page.getByLabel('Senha').fill(CONTAS.atendente.senha);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL('**/firma/balcao');

    // O convidado que ainda não almoçou: 10 pedidos ao mesmo tempo, chaves diferentes.
    const hoje = await (await page.request.get('/firma/api/balcao/hoje')).json();
    const convidado = hoje.convidados.find((c: { nome: string }) => c.nome.startsWith('Eng. Ricardo'));
    const alvo = { tipo: 'convidado', convidadoId: convidado.id };
    const respostas = await Promise.all(
      Array.from({ length: 10 }, async (_, i) =>
        (
          await page.request.post('/firma/api/balcao/checkin', {
            headers: { Origin: ORIGEM, 'Idempotency-Key': `teste-concorrencia-${Date.now()}-${i}` },
            data: { alvo },
          })
        ).json(),
      ),
    );
    expect(respostas.filter((r) => r.status === 'liberado')).toHaveLength(1);
    expect(respostas.filter((r) => r.status === 'bloqueado')).toHaveLength(9);

    // sem Origin (pedido vindo de outro site): recusado
    const csrf = await page.request.post('/firma/api/balcao/checkin', {
      headers: { 'Idempotency-Key': 'teste-sem-origem-123456' },
      data: { alvo },
    });
    expect(csrf.status()).toBe(403);
  });
});
