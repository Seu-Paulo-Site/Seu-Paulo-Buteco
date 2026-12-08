'use server';

import { and, eq, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { senhaNova, z } from '../lib/validacao';
import { db } from '../db';
import { arquivos, empresas, funcionarios, links, usuarios } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { conferirSenha, criarSessao, hashSenha, INICIO, tabletAtual } from '../lib/auth';
import { cifrar, hashCpf, hmac } from '../lib/cripto';
import { enviarEmail, urlPublica } from '../lib/email';
import { cnpjValido, cpfValido, soDigitos } from '../lib/formatos';
import { lerImagem } from '../lib/imagem';
import { ipDoCliente } from '../lib/ip';
import { lerLink } from '../lib/links';
import { dentroDoLimite, zerarLimite } from '../lib/limite';
import type { Estado } from '../ui/Formulario';
import { gerarCodigoConvite } from '../servicos/empresas';
import { VERSAO_TERMO } from '../lib/lgpd';


const senhaSchema = senhaNova;

const primeiroErro = (e: z.ZodError) => e.issues[0]?.message ?? 'Confere os dados e tenta de novo.';

const ip = ipDoCliente;

/* ------------------------------------------------------------------ entrar */

export async function entrar(_: Estado, dados: FormData): Promise<Estado> {
  const identificador = String(dados.get('identificador') ?? '').trim();
  const senha = String(dados.get('senha') ?? '');
  if (!identificador || !senha) return { erro: 'Preencha o CPF (ou e-mail) e a senha.' };

  const digitos = soDigitos(identificador);
  const porCpf = digitos.length === 11 && !identificador.includes('@');

  // Limite por conta e por IP: 8 tentativas a cada 15 minutos. A chave da conta usa o
  // CPF só com os números (ou o e-mail em minúsculas): escrever o mesmo CPF com ou sem
  // pontos não abre um contador novo.
  const conta = porCpf ? `cpf:${digitos}` : `email:${identificador.toLowerCase()}`;
  const chaveConta = `login:${hmac('limite', conta, 12)}`;
  const chaveIp = `login-ip:${hmac('limite', await ip(), 12)}`;
  const [okConta, okIp] = await Promise.all([dentroDoLimite(chaveConta, 8, 900), dentroDoLimite(chaveIp, 40, 900)]);
  if (!okConta || !okIp) return { erro: 'Muitas tentativas. Espera uns 15 minutos e tenta de novo.' };

  if (porCpf && !cpfValido(digitos)) return { erro: 'Esse CPF não parece válido. Confere os números.' };

  const [u] = await db
    .select()
    .from(usuarios)
    .where(porCpf ? eq(usuarios.cpfHash, hashCpf(digitos)) : eq(usuarios.email, identificador.toLowerCase()));

  const certo = await conferirSenha(u?.senhaHash ?? null, senha);
  // Mesma resposta para CPF inexistente, senha errada e conta sem senha: não revela quem tem cadastro.
  if (!u || !certo) return { erro: 'CPF/e-mail ou senha não conferem.' };
  if (!u.ativo) return { erro: 'Esse acesso está desativado. Fale com o RH da sua empresa.' };

  await zerarLimite(chaveConta);
  const tablet = u.papel === 'atendente' ? await tabletAtual() : null;
  await criarSessao(u, tablet?.id ?? null);
  await auditar(db, { id: u.id, papel: u.papel }, 'login', { tabletId: tablet?.id, empresaId: u.empresaId });
  redirect(INICIO[u.papel]);
}

/* --------------------------------------------------------- cadastro empresa */

const empresaSchema = z.object({
  cnpj: z.string().refine(cnpjValido, 'CNPJ inválido. Confere os números.'),
  razaoSocial: z.string().trim().min(3, 'Informe a razão social.').max(160, 'Razão social: use no máximo 160 caracteres.'),
  nomeFantasia: z.string().trim().min(2, 'Informe o nome fantasia.').max(80, 'Nome fantasia: use no máximo 80 caracteres.'),
  responsavel: z.string().trim().min(3, 'Informe o nome do responsável.').max(120, 'Nome do responsável: use no máximo 120 caracteres.'),
  email: z.email('E-mail inválido.').max(160),
  telefone: z.string().refine((t) => [10, 11].includes(soDigitos(t).length), 'Telefone com DDD, por favor.'),
  senha: senhaSchema,
});

export async function cadastrarEmpresa(_: Estado, dados: FormData): Promise<Estado> {
  if (!(await dentroDoLimite(`cad-empresa:${hmac('limite', await ip(), 12)}`, 10, 3600))) {
    return { erro: 'Muitos cadastros daqui em pouco tempo. Tenta mais tarde.' };
  }
  const r = empresaSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: primeiroErro(r.error) };
  const d = r.data;
  const email = d.email.toLowerCase();

  const [jaEmpresa] = await db.select({ id: empresas.id }).from(empresas).where(eq(empresas.cnpj, soDigitos(d.cnpj)));
  if (jaEmpresa) return { erro: 'Esse CNPJ já tem cadastro. Se é da sua empresa, entre com o e-mail do gestor.' };
  const [jaEmail] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email));
  if (jaEmail) return { erro: 'Esse e-mail já está em uso. Entre com ele ou use outro.' };

  const senhaHash = await hashSenha(d.senha);
  const gestor = await db.transaction(async (tx) => {
    const [e] = await tx
      .insert(empresas)
      .values({
        cnpj: soDigitos(d.cnpj),
        razaoSocial: d.razaoSocial,
        nomeFantasia: d.nomeFantasia,
        responsavel: d.responsavel,
        email,
        telefone: soDigitos(d.telefone),
        codigoConvite: await gerarCodigoConvite(tx),
      })
      .returning();
    const [g] = await tx
      .insert(usuarios)
      .values({ papel: 'gestor', nome: d.responsavel, email, telefone: soDigitos(d.telefone), senhaHash, empresaId: e.id })
      .returning();
    await auditar(tx, { id: g.id, papel: 'gestor' }, 'empresa.cadastrada', { entidade: 'empresa', entidadeId: e.id, empresaId: e.id });
    return g;
  });

  const admins = await db.select({ email: usuarios.email }).from(usuarios).where(and(eq(usuarios.papel, 'admin'), eq(usuarios.ativo, true)));
  await Promise.all(
    admins.filter((a) => a.email).map((a) =>
      enviarEmail({
        para: a.email!,
        assunto: `Nova empresa para aprovar: ${d.nomeFantasia}`,
        texto: `${d.nomeFantasia} (${d.razaoSocial}) se cadastrou no Seu Paulo Empresas.\n\nAprove ou recuse em ${urlPublica('/firma/admin/empresas')}`,
      }),
    ),
  );

  await criarSessao(gestor);
  redirect('/firma/gestor');
}

/* ----------------------------------------------------- cadastro funcionário */

const funcionarioSchema = z.object({
  codigo: z.string().trim().min(4, 'Informe o código da empresa.').max(20),
  nome: z.string().trim().min(5, 'Nome completo, por favor.').max(120),
  cpf: z.string().refine(cpfValido, 'CPF inválido. Confere os números.'),
  telefone: z.string().refine((t) => [10, 11].includes(soDigitos(t).length), 'Celular com DDD, por favor.'),
  email: z.union([z.literal(''), z.email('E-mail inválido.')]),
  senha: senhaSchema,
  lgpd: z.literal('on', { error: 'Para seguir, aceite o termo de uso dos seus dados.' }),
  foto: z.string().optional(),
});

export async function cadastrarFuncionario(_: Estado, dados: FormData): Promise<Estado> {
  if (!(await dentroDoLimite(`cad-func:${hmac('limite', await ip(), 12)}`, 30, 3600))) {
    return { erro: 'Muitos cadastros daqui em pouco tempo. Tenta mais tarde.' };
  }
  const r = funcionarioSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: primeiroErro(r.error) };
  const d = r.data;
  const cpf = soDigitos(d.cpf);
  const email = d.email ? d.email.toLowerCase() : null;

  const [empresa] = await db
    .select()
    .from(empresas)
    .where(eq(sql`upper(${empresas.codigoConvite})`, d.codigo.toUpperCase().replace(/\s/g, '')));
  if (!empresa) return { erro: 'Código não encontrado. Confere com o RH da sua empresa.' };
  if (empresa.status !== 'ativa') return { erro: 'A empresa ainda não está liberada no Seu Paulo. Tenta de novo em breve.' };

  const [jaCpf] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.cpfHash, hashCpf(cpf)));
  if (jaCpf) return { erro: 'Esse CPF já tem cadastro. É só entrar com ele.' };
  if (email) {
    const [jaEmail] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email));
    if (jaEmail) return { erro: 'Esse e-mail já está em uso.' };
  }

  const foto = d.foto ? lerImagem(d.foto, 300_000, ['image/webp', 'image/jpeg']) : null;
  if (d.foto && !foto) return { erro: 'Não deu para usar essa foto. Tenta outra (JPG ou PNG).' };

  const senhaHash = await hashSenha(d.senha);
  const u = await db.transaction(async (tx) => {
    const [novo] = await tx
      .insert(usuarios)
      .values({
        papel: 'funcionario',
        nome: d.nome,
        email,
        telefone: soDigitos(d.telefone),
        cpfCifrado: cifrar(cpf),
        cpfHash: hashCpf(cpf),
        senhaHash,
        empresaId: empresa.id,
      })
      .returning();
    let fotoId: string | null = null;
    if (foto) {
      [{ id: fotoId }] = await tx.insert(arquivos).values({ tipo: 'foto', ...foto }).returning({ id: arquivos.id });
    }
    const [f] = await tx
      .insert(funcionarios)
      .values({
        usuarioId: novo.id,
        empresaId: empresa.id,
        fotoId,
        origem: 'convite',
        status: 'aguardando',
        lgpdAceiteEm: new Date(),
        lgpdVersao: VERSAO_TERMO,
      })
      .returning();
    await auditar(tx, { id: novo.id, papel: 'funcionario' }, 'funcionario.cadastrado', {
      entidade: 'funcionario',
      entidadeId: f.id,
      empresaId: empresa.id,
      detalhes: { origem: 'convite', comFoto: !!foto },
    });
    return novo;
  });

  await enviarEmail({
    para: empresa.email,
    assunto: `${d.nome.split(' ')[0]} quer almoçar no Seu Paulo`,
    texto: `${d.nome} se cadastrou com o código da ${empresa.nomeFantasia} e está esperando aprovação.\n\nAprove em ${urlPublica('/firma/gestor/funcionarios')}`,
  });

  await criarSessao(u);
  redirect('/firma/eu');
}

/* --------------------------------------------------- ativar / trocar senha */

export async function ativarConta(_: Estado, dados: FormData): Promise<Estado> {
  const token = String(dados.get('token') ?? '');
  const r = senhaSchema.safeParse(dados.get('senha'));
  if (!r.success) return { erro: primeiroErro(r.error) };
  if (dados.get('senha') !== dados.get('confirmacao')) return { erro: 'As duas senhas não estão iguais.' };

  const link = await lerLink(token);
  if (!link) return { erro: 'Esse link venceu ou já foi usado. Peça um novo para o RH.' };

  const precisaTermo = link.tipo === 'ativacao';
  if (precisaTermo && dados.get('lgpd') !== 'on') return { erro: 'Para seguir, aceite o termo de uso dos seus dados.' };

  const senhaHash = await hashSenha(r.data);
  const u = await db.transaction(async (tx) => {
    const [usado] = await tx
      .update(links)
      .set({ usadoEm: new Date() })
      .where(and(eq(links.tokenHash, link.tokenHash), sql`${links.usadoEm} IS NULL`))
      .returning();
    if (!usado) return null;
    const [u] = await tx.update(usuarios).set({ senhaHash }).where(eq(usuarios.id, link.usuarioId)).returning();
    if (precisaTermo && u.papel === 'funcionario') {
      await tx
        .update(funcionarios)
        .set({ lgpdAceiteEm: new Date(), lgpdVersao: VERSAO_TERMO })
        .where(eq(funcionarios.usuarioId, u.id));
    }
    await auditar(tx, { id: u.id, papel: u.papel }, link.tipo === 'ativacao' ? 'conta.ativada' : 'senha.redefinida', {
      empresaId: u.empresaId,
    });
    return u;
  });
  if (!u) return { erro: 'Esse link já foi usado.' };
  if (!u.ativo) return { erro: 'Esse acesso está desativado. Fale com o RH da sua empresa.' };

  await criarSessao(u);
  redirect(INICIO[u.papel]);
}
