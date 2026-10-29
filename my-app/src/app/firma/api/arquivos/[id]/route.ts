import { eq } from 'drizzle-orm';
import { db } from '@/firma/db';
import { arquivos, funcionarios, refeicoes } from '@/firma/db/schema';
import { usuarioAtual } from '@/firma/lib/auth';

/**
 * Foto do funcionário e assinatura da refeição: dados pessoais (LGPD), então só
 * saem com sessão e para quem tem motivo para ver.
 * - restaurante (admin): tudo
 * - atendente: fotos (para conferir o rosto no balcão)
 * - gestor: fotos e assinaturas da própria empresa
 * - funcionário: a própria foto e as próprias assinaturas
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await usuarioAtual();
  if (!u) return new Response('Não autorizado', { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Não encontrado', { status: 404 });

  const [arq] = await db.select().from(arquivos).where(eq(arquivos.id, id));
  if (!arq) return new Response('Não encontrado', { status: 404 });

  let dono: { empresaId: string; usuarioId: string | null } | undefined;
  if (arq.tipo === 'foto') {
    [dono] = await db
      .select({ empresaId: funcionarios.empresaId, usuarioId: funcionarios.usuarioId })
      .from(funcionarios)
      .where(eq(funcionarios.fotoId, id));
  } else {
    [dono] = await db
      .select({ empresaId: refeicoes.empresaId, usuarioId: funcionarios.usuarioId })
      .from(refeicoes)
      .leftJoin(funcionarios, eq(funcionarios.id, refeicoes.funcionarioId))
      .where(eq(refeicoes.assinaturaId, id))
      .limit(1);
  }

  const pode =
    u.papel === 'admin' ||
    (u.papel === 'atendente' && arq.tipo === 'foto') ||
    (u.papel === 'gestor' && !!dono && dono.empresaId === u.empresaId) ||
    (u.papel === 'funcionario' && !!dono && dono.usuarioId === u.id);
  if (!pode) return new Response('Não encontrado', { status: 404 });

  return new Response(new Uint8Array(arq.dados), {
    headers: {
      'Content-Type': arq.mime,
      'Cache-Control': 'private, max-age=86400, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}
