import 'server-only';
import { headers } from 'next/headers';

/**
 * IP de quem fez o pedido, para limitar tentativas. Na Vercel, x-vercel-forwarded-for
 * e x-real-ip são escritos pela própria plataforma; o x-forwarded-for pode vir
 * forjado pelo cliente, então só é usado como último recurso (dev local).
 */
export async function ipDoCliente(): Promise<string> {
  const h = await headers();
  return (h.get('x-vercel-forwarded-for') ?? h.get('x-real-ip') ?? h.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
}
