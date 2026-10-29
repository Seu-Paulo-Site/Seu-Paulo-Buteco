import { asc, eq } from 'drizzle-orm';
import { db } from '@/firma/db';
import { avaliacoes, confirmacoes, empresas, funcionarios, refeicoes, usuarios } from '@/firma/db/schema';
import { rota } from '@/firma/lib/api';
import { exigirApi } from '@/firma/lib/auth';
import { auditar } from '@/firma/lib/auditoria';
import { decifrar } from '@/firma/lib/cripto';
import { momento } from '@/firma/lib/tempo';

/** Portabilidade (LGPD): tudo o que guardamos sobre o próprio funcionário, em JSON. */
export const GET = rota(async () => {
  const u = await exigirApi('funcionario');
  const [l] = await db
    .select({ u: usuarios, f: funcionarios, empresa: empresas.nomeFantasia })
    .from(usuarios)
    .innerJoin(funcionarios, eq(funcionarios.usuarioId, usuarios.id))
    .innerJoin(empresas, eq(empresas.id, funcionarios.empresaId))
    .where(eq(usuarios.id, u.id));
  const [lista, confs, notas] = await Promise.all([
    db
      .select({ data: refeicoes.data, horario: refeicoes.capturadaEm, status: refeicoes.status, metodo: refeicoes.metodo, motivoCancelamento: refeicoes.motivoCancelamento })
      .from(refeicoes)
      .where(eq(refeicoes.funcionarioId, l.f.id))
      .orderBy(asc(refeicoes.capturadaEm)),
    db.select({ data: confirmacoes.data }).from(confirmacoes).where(eq(confirmacoes.funcionarioId, l.f.id)),
    db
      .select({ data: refeicoes.data, nota: avaliacoes.nota, comentario: avaliacoes.comentario })
      .from(avaliacoes)
      .innerJoin(refeicoes, eq(refeicoes.id, avaliacoes.refeicaoId))
      .where(eq(refeicoes.funcionarioId, l.f.id)),
  ]);
  await auditar(db, { id: u.id, papel: 'funcionario' }, 'lgpd.exportacao', { empresaId: l.f.empresaId });

  const corpo = {
    geradoEm: new Date().toISOString(),
    controlador: 'Seu Paulo Buteco, Betim/MG',
    titular: {
      nome: l.u.nome,
      cpf: l.u.cpfCifrado ? decifrar(l.u.cpfCifrado) : null,
      celular: l.u.telefone,
      email: l.u.email,
      temFoto: !!l.f.fotoId,
    },
    vinculo: {
      empresa: l.empresa,
      setor: l.f.setor,
      situacao: l.f.status,
      cadastradoEm: l.f.criadoEm,
      termoAceitoEm: l.f.lgpdAceiteEm,
      versaoDoTermo: l.f.lgpdVersao,
    },
    refeicoes: lista,
    confirmacoesDePresenca: confs.map((c) => c.data),
    avaliacoes: notas,
  };
  return new Response(JSON.stringify(corpo, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="meus-dados-seu-paulo-${momento().data}.json"`,
      'Cache-Control': 'no-store',
    },
  });
});
