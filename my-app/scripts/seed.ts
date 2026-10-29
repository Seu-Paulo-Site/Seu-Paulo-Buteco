/**
 * Dados fictícios para testar todas as telas. Apaga tudo e recria.
 * Uso: npm run db:seed   (credenciais em .env.example / README)
 */
import { config } from 'dotenv';
config({ path: '.env.local', quiet: true });

import { randomUUID } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import { sql } from 'drizzle-orm';

const SENHAS = {
  admin: 'SeuPaulo@2026',
  atendente: 'Balcao@2026',
  gestor: 'Gestor@2026',
  funcionario: 'Almoco@2026',
};
/** Código fixo de pareamento do tablet de teste (no mundo real vale 15 min). */
const CODIGO_TABLET = '246810';

async function main() {
  const { db, pool } = await import('../src/firma/db');
  const s = await import('../src/firma/db/schema');
  const { hashSenha } = await import('../src/firma/lib/senha');
  const { cifrar, hashCpf, sha256 } = await import('../src/firma/lib/cripto');
  const { agora: relogio, momento, somarDias, diaDaSemana, competenciaAnterior, limitesDoMes } = await import('../src/firma/lib/tempo');
  const { janelaDoDia } = await import('../src/firma/lib/regras');

  if (process.env.NODE_ENV === 'production' || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? '')) {
    throw new Error('O seed apaga o banco: só roda em banco local.');
  }

  let semente = 42;
  const rnd = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
  const escolher = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];

  console.log('Limpando…');
  await db.execute(sql`TRUNCATE auditoria, avaliacoes, refeicoes, confirmacoes, convidados, fechamentos, pratos_do_dia,
    sessoes, links, limites, funcionarios, usuarios, tablets, arquivos, empresas RESTART IDENTITY CASCADE`);

  const agora = relogio();
  const m = momento(agora);
  const hojeData = m.data;
  const inicioHistorico = limitesDoMes(competenciaAnterior(m.competencia)).inicio;

  // ---------------------------------------------------------------- equipe
  const [hAdmin, hAtendente, hGestor, hFunc] = await Promise.all([
    hashSenha(SENHAS.admin),
    hashSenha(SENHAS.atendente),
    hashSenha(SENHAS.gestor),
    hashSenha(SENHAS.funcionario),
  ]);
  const [admin] = await db
    .insert(s.usuarios)
    .values({ papel: 'admin', nome: 'Paulo (Seu Paulo Buteco)', email: 'paulo@seupaulobuteco.com.br', senhaHash: hAdmin })
    .returning();
  const [atendente] = await db
    .insert(s.usuarios)
    .values({ papel: 'atendente', nome: 'Rosângela', email: 'balcao@seupaulobuteco.com.br', senhaHash: hAtendente })
    .returning();
  const [tablet] = await db
    .insert(s.tablets)
    .values({
      nome: 'Balcão da entrada',
      codigoHash: sha256(CODIGO_TABLET),
      codigoExpiraEm: new Date(Date.now() + 365 * 86400_000),
    })
    .returning();

  // -------------------------------------------------------------- empresas
  const [horizonte, serra] = await db
    .insert(s.empresas)
    .values([
      {
        cnpj: '11222333000181',
        razaoSocial: 'Construtora Horizonte de Minas LTDA',
        nomeFantasia: 'Construtora Horizonte',
        responsavel: 'Patrícia Gomes',
        email: 'rh@horizonte.example.com',
        telefone: '31988887777',
        status: 'ativa',
        valorRefeicaoCentavos: 2990,
        diasPermitidos: 0b0111100,
        almocoInicio: 11 * 60 + 30,
        almocoFim: 14 * 60 + 30,
        aceitaConvidado: true,
        codigoConvite: 'HRZ7K2',
        aprovadaEm: new Date(inicioHistorico),
        aprovadaPor: admin.id,
      },
      {
        cnpj: '45723174000110',
        razaoSocial: 'Transportes Serra Azul S.A.',
        nomeFantasia: 'Transportes Serra Azul',
        responsavel: 'Marcos Teixeira',
        email: 'rh@serraazul.example.com',
        telefone: '3135551234',
        status: 'ativa',
        valorRefeicaoCentavos: 2750,
        diasPermitidos: 0b1111100,
        almocoInicio: 11 * 60 + 30,
        almocoFim: 15 * 60,
        limiteMensalPadrao: 20,
        aceitaConvidado: false,
        exigeConfirmacao: true,
        codigoConvite: 'SRA4M9',
        aprovadaEm: new Date(inicioHistorico),
        aprovadaPor: admin.id,
      },
    ])
    .returning();
  await db.insert(s.empresas).values({
    cnpj: '06990590000123',
    razaoSocial: 'Clínica Bem Viver Ltda',
    nomeFantasia: 'Clínica Bem Viver',
    responsavel: 'Dra. Helena Rocha',
    email: 'adm@bemviver.example.com',
    telefone: '31977776666',
    codigoConvite: 'BMV3Q8',
  });

  const [gHorizonte] = await db
    .insert(s.usuarios)
    .values({ papel: 'gestor', nome: 'Patrícia Gomes', email: 'rh@horizonte.example.com', senhaHash: hGestor, empresaId: horizonte.id })
    .returning();
  await db
    .insert(s.usuarios)
    .values({ papel: 'gestor', nome: 'Marcos Teixeira', email: 'rh@serraazul.example.com', senhaHash: hGestor, empresaId: serra.id });
  const [gClinica] = await db
    .select()
    .from(s.empresas)
    .where(sql`${s.empresas.codigoConvite} = 'BMV3Q8'`);
  await db
    .insert(s.usuarios)
    .values({ papel: 'gestor', nome: 'Dra. Helena Rocha', email: 'adm@bemviver.example.com', senhaHash: hGestor, empresaId: gClinica.id });

  // ---------------------------------------------------------- funcionários
  const NOMES = ['Ana Beatriz', 'Carlos Henrique', 'Juliana', 'Roberto', 'Fernanda', 'José Raimundo', 'Mariana', 'Wellington', 'Luciana', 'Anderson', 'Gabriela', 'Edson', 'Patrícia', 'Thiago', 'Sebastião', 'Aline', 'Rafael', 'Cristiane', 'Geraldo', 'Daniela', 'Wanderson', 'Simone', 'Leandro', 'Camila', 'Valdir', 'Renata', 'Diego', 'Elaine', 'Marcelo', 'Jéssica', 'Antônio Carlos', 'Kátia', 'Reginaldo', 'Bruna', 'Cleiton', 'Márcia', 'Vinícius', 'Tânia'];
  const SOBRENOMES = ['Costa', 'Melo', 'Prado', 'Alves Dias', 'Lima', 'Ferreira', 'Souza', 'Santos', 'Oliveira', 'Pereira', 'Rodrigues', 'Martins', 'Gonçalves', 'Ribeiro', 'Carvalho', 'Rocha', 'Moreira', 'Mendes', 'Barbosa', 'Teixeira', 'Araújo', 'Fonseca', 'Silveira'];
  const SETORES = ['Obra Centro', 'Obra Angola', 'Administrativo', 'Almoxarifado', 'Engenharia', 'Segurança do trabalho'];

  const gerarCpf = (base: number) => {
    const d = String(100000000 + base * 7919).slice(0, 9).split('').map(Number);
    const dv = (arr: number[], p: number) => {
      const r = (arr.reduce((acc, n, i) => acc + n * (p - i), 0) * 10) % 11;
      return r === 10 ? 0 : r;
    };
    d.push(dv(d, 10));
    d.push(dv(d, 11));
    return d.join('');
  };

  type Pessoa = { id: string; empresa: typeof horizonte; assinaturaId: string | null; dias: number; apetite: number; status: string };
  const pessoas: Pessoa[] = [];
  let n = 0;

  async function criarPessoa(empresa: typeof horizonte, i: number, opcoes: { status?: 'aprovado' | 'aguardando' | 'desativado'; semSenha?: boolean; cpf?: string; nome?: string; regra?: Partial<typeof s.funcionarios.$inferInsert> } = {}) {
    n++;
    const nome = opcoes.nome ?? `${NOMES[(i * 7) % NOMES.length]} ${SOBRENOMES[(i * 5 + 3) % SOBRENOMES.length]}`;
    const cpf = opcoes.cpf ?? gerarCpf(n + (empresa === serra ? 500 : 0));
    const [u] = await db
      .insert(s.usuarios)
      .values({
        papel: 'funcionario',
        nome,
        email: i % 3 === 0 ? `${nome.split(' ')[0].normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}${n}@exemplo.com` : null,
        telefone: `3199${String(1000000 + n * 3571).slice(0, 7)}`,
        cpfCifrado: cifrar(cpf),
        cpfHash: hashCpf(cpf),
        senhaHash: opcoes.semSenha ? null : hFunc,
        empresaId: empresa.id,
      })
      .returning();
    const status = opcoes.status ?? 'aprovado';
    const [assinatura] = status === 'aguardando' ? [null] : await db.insert(s.arquivos).values({ tipo: 'assinatura', mime: 'image/png', dados: assinaturaPng(rnd) }).returning();
    const [f] = await db
      .insert(s.funcionarios)
      .values({
        usuarioId: u.id,
        empresaId: empresa.id,
        setor: empresa === horizonte ? SETORES[i % SETORES.length] : i % 2 ? 'Motorista' : 'Pátio',
        status,
        origem: opcoes.semSenha ? 'csv' : i % 4 === 0 ? 'manual' : 'convite',
        lgpdAceiteEm: opcoes.semSenha ? null : new Date(inicioHistorico),
        lgpdVersao: opcoes.semSenha ? null : '2026-10',
        decididoEm: status === 'aguardando' ? null : new Date(inicioHistorico),
        decididoPor: status === 'aguardando' ? null : gHorizonte.id,
        desativadoEm: status === 'desativado' ? new Date(somarDias(hojeData, -10)) : null,
        criadoEm: status === 'aguardando' ? new Date(Date.now() - (i % 3) * 86400_000) : new Date(inicioHistorico),
        ...opcoes.regra,
      })
      .returning();
    pessoas.push({ id: f.id, empresa, assinaturaId: assinatura?.id ?? null, dias: f.diasPermitidos ?? empresa.diasPermitidos, apetite: 0.55 + rnd() * 0.4, status });
    return f;
  }

  // A conta de teste do funcionário, com CPF conhecido.
  await criarPessoa(horizonte, 0, { cpf: '52998224725', nome: 'Ana Beatriz Costa' });
  for (let i = 1; i < 28; i++) await criarPessoa(horizonte, i, i === 7 ? { regra: { limiteDiario: 2 } } : i === 11 ? { regra: { diasPermitidos: 0b1111100, limiteMensal: 22 } } : {});
  await criarPessoa(horizonte, 28, { status: 'desativado' });
  await criarPessoa(horizonte, 29, { semSenha: true });
  await criarPessoa(horizonte, 30, { semSenha: true });
  for (let i = 31; i < 34; i++) await criarPessoa(horizonte, i, { status: 'aguardando' });
  for (let i = 0; i < 9; i++) await criarPessoa(serra, i + 40);

  // ----------------------------------------------------------- pratos do dia
  const PRATOS = [
    ['Frango com quiabo', 'Frango caipira ensopado com quiabo e angu.'],
    ['Tutu à mineira', 'Tutu de feijão com linguiça, couve e torresmo.'],
    ['Vaca atolada', 'Costela cozida com mandioca, no caldo grosso.'],
    ['Feijão tropeiro', 'Tropeiro com bisteca, couve e ovo.'],
    ['Costelinha com canjiquinha', 'Canjiquinha cremosa com costelinha de porco.'],
    ['Bife acebolado', 'Contrafilé acebolado com batata frita.'],
    ['Galinhada', 'Arroz com frango, açafrão e pequi à parte.'],
    ['Carne de panela', 'Músculo na pressão com batata e cenoura.'],
    ['Lombo assado', 'Lombo com farofa de banana.'],
    ['Strogonoff de frango', 'Com batata palha.'],
    ['Peixe frito com pirão', 'Tilápia empanada e pirão.'],
    ['Feijoada', 'A completa de sábado, com laranja e torresmo.'],
  ];
  const pratos = [];
  for (let d = inicioHistorico; d <= somarDias(hojeData, 7); d = somarDias(d, 1)) {
    if (diaDaSemana(d) === 1) continue;
    const [nome, descricao] = diaDaSemana(d) === 6 ? PRATOS[11] : PRATOS[Math.floor(rnd() * 11)];
    pratos.push({ data: d, nome, descricao, atualizadoPor: admin.id });
  }
  await db.insert(s.pratosDoDia).values(pratos);

  // -------------------------------------------------------------- refeições
  const COMENTARIOS = ['Tropeiro tava top demais!', 'Comida de vó.', 'Poderia ter mais salada.', 'Sempre bom.', 'Arroz tava um pouco salgado hoje.', 'Melhor almoço da região, sem dúvida.', null, null];
  const refeicoes: (typeof s.refeicoes.$inferInsert)[] = [];
  const avaliacoes: { refeicaoId: string; nota: number; comentario: string | null; criadoEm: Date }[] = [];
  const virada = limitesDoMes(m.competencia).inicio;

  for (let d = inicioHistorico; d <= hojeData; d = somarDias(d, 1)) {
    const dia = diaDaSemana(d);
    for (const p of pessoas) {
      if (p.status === 'aguardando' || (p.status === 'desativado' && d >= somarDias(hojeData, -10))) continue;
      if (!(p.dias & (1 << dia))) continue;
      const j = janelaDoDia(p.empresa, dia);
      if (!j || rnd() > p.apetite) continue;
      const minuto = j.inicio + 5 + Math.floor(rnd() * Math.min(150, j.fim - j.inicio - 10));
      const instante = new Date(`${d}T${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}-03:00`);
      if (instante > agora) continue;
      const id = randomUUID();
      const manual = rnd() < 0.05;
      // A Horizonte pagava R$ 28,90 no mês passado: as refeições antigas guardam o valor da época.
      const valor = p.empresa === horizonte && d < virada ? 2890 : p.empresa.valorRefeicaoCentavos;
      refeicoes.push({
        id,
        empresaId: p.empresa.id,
        funcionarioId: p.id,
        data: d,
        seq: 1,
        registradaEm: instante,
        capturadaEm: instante,
        offline: rnd() < 0.03,
        valorCentavos: valor,
        atendenteId: atendente.id,
        tabletId: tablet.id,
        metodo: manual ? 'manual' : 'qr',
        assinaturaId: p.assinaturaId,
        idempotencyKey: randomUUID(),
      });
      if (rnd() < 0.22) avaliacoes.push({ refeicaoId: id, nota: rnd() < 0.7 ? 5 : rnd() < 0.7 ? 4 : 3, comentario: escolher(COMENTARIOS), criadoEm: new Date(instante.getTime() + 3600_000) });
    }
  }
  // Uma refeição cancelada por engano, para a auditoria e o extrato mostrarem.
  const cancelada = refeicoes.find((r) => r.data! >= virada && r.data! < hojeData);
  if (cancelada) {
    Object.assign(cancelada, { status: 'cancelada', canceladaEm: new Date(), canceladaPor: admin.id, motivoCancelamento: 'Registrada duas vezes no balcão (teste do sistema novo).' });
  }
  for (let i = 0; i < refeicoes.length; i += 500) await db.insert(s.refeicoes).values(refeicoes.slice(i, i + 500));
  if (avaliacoes.length) await db.insert(s.avaliacoes).values(avaliacoes.filter((a) => a.refeicaoId !== cancelada?.id));

  // --------------------------------------------- confirmações, convidados, fechamento
  const aprovados = pessoas.filter((p) => p.status === 'aprovado');
  const confirmam = aprovados.filter((p) => p.dias & (1 << m.diaSemana)).filter(() => rnd() < 0.8);
  if (confirmam.length) await db.insert(s.confirmacoes).values(confirmam.map((p) => ({ funcionarioId: p.id, data: hojeData })));

  await db.insert(s.convidados).values([
    { empresaId: horizonte.id, nome: 'Eng. Ricardo Fontes (cliente)', observacao: 'Visita à obra do Centro', data: hojeData, autorizadoPor: gHorizonte.id },
    { empresaId: horizonte.id, nome: 'Larissa Mota', observacao: 'Candidata, entrevista às 14h', data: hojeData, autorizadoPor: gHorizonte.id },
    { empresaId: horizonte.id, nome: 'Fiscal da prefeitura', data: somarDias(hojeData, 2), autorizadoPor: gHorizonte.id },
  ]);

  const anterior = competenciaAnterior(m.competencia);
  const { inicio: ini, fim } = limitesDoMes(anterior);
  for (const e of [horizonte, serra]) {
    const doMes = refeicoes.filter((r) => r.empresaId === e.id && r.data! >= ini && r.data! <= fim && r.status !== 'cancelada');
    await db.insert(s.fechamentos).values({
      empresaId: e.id,
      competencia: anterior,
      status: e === horizonte ? 'pago' : 'enviado',
      quantidade: doMes.length,
      totalCentavos: doMes.reduce((acc, r) => acc + r.valorCentavos!, 0),
      geradoPor: admin.id,
      geradoEm: new Date(`${somarDias(fim, 1)}T12:00:00-03:00`),
      enviadoEm: new Date(`${somarDias(fim, 1)}T12:05:00-03:00`),
      pagoEm: e === horizonte ? new Date(`${somarDias(fim, 8)}T10:00:00-03:00`) : null,
    });
  }

  await db.insert(s.auditoria).values({ atorId: admin.id, papel: 'admin', acao: 'seed', detalhes: { refeicoes: refeicoes.length } });

  console.log(`Pronto: ${pessoas.length} funcionários, ${refeicoes.length} refeições desde ${inicioHistorico}, ${avaliacoes.length} avaliações.`);
  await pool.end();
}

/**
 * Gera uma "assinatura" PNG (azul de caneta sobre transparente, 240x80), igual ao que o
 * balcão salva. Encoder PNG mínimo com zlib, sem dependência.
 */
function assinaturaPng(rnd: () => number): Buffer {
  const W = 240;
  const H = 80;
  const px = new Uint8Array(W * H * 4);
  const a = [rnd() * 3 + 1, rnd() * 5 + 2, rnd() * 9 + 4];
  const f = [rnd() * 6, rnd() * 6, rnd() * 6];
  const carimbar = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const xx = Math.round(x + dx);
        const yy = Math.round(y + dy);
        const d = Math.hypot(dx, dy);
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || d > 2) continue;
        const i = (yy * W + xx) * 4;
        const alfa = Math.round(255 * Math.min(1, 2 - d));
        px[i] = 29;
        px[i + 1] = 42;
        px[i + 2] = 92;
        px[i + 3] = Math.max(px[i + 3], alfa);
      }
  };
  for (let t = 0; t <= 1; t += 0.0015) {
    const x = 16 + t * 200 + Math.sin(t * 40 + f[0]) * 10;
    const y = 40 + Math.sin(t * a[0] * 6 + f[1]) * 14 + Math.sin(t * a[1] * 6 + f[2]) * 8 + Math.cos(t * a[2] * 4) * 4;
    carimbar(x, y);
  }
  const linhas = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) Buffer.from(px.subarray(y * W * 4, (y + 1) * W * 4)).copy(linhas, y * (W * 4 + 1) + 1);
  const pedaco = (tipo: string, dados: Buffer) => {
    const t = Buffer.from(tipo);
    const tam = Buffer.alloc(4);
    tam.writeUInt32BE(dados.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, dados])) >>> 0);
    return Buffer.concat([tam, t, dados, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedaco('IHDR', ihdr),
    pedaco('IDAT', deflateSync(linhas)),
    pedaco('IEND', Buffer.alloc(0)),
  ]);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
