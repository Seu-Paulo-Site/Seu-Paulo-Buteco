'use server';

import { revalidatePath } from 'next/cache';
import { z } from '../lib/validacao';
import { exigir } from '../lib/auth';
import { enviarFechamento, gerarFechamento, mudarStatusFechamento } from '../servicos/fechamento';
import type { Estado } from '../ui/Formulario';

const alvo = z.object({
  empresa: z.uuid(),
  mes: z.string().regex(/^\d{4}-\d{2}$/),
  acao: z.enum(['gerar', 'enviar', 'pago', 'reabrir']),
});

/** Fechamento do mês, só pelo restaurante: gerar, enviar por e-mail, marcar pago ou reabrir. */
export async function acaoFechamento(_: Estado, dados: FormData): Promise<Estado> {
  const u = await exigir('admin');
  const r = alvo.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: 'Pedido inválido.' };
  const { empresa, mes, acao } = r.data;
  const ator = { id: u.id, papel: 'admin' as const };
  const res =
    acao === 'gerar'
      ? await gerarFechamento(empresa, mes, ator)
      : acao === 'enviar'
        ? await enviarFechamento(empresa, mes, ator)
        : await mudarStatusFechamento(empresa, mes, acao === 'pago' ? 'pago' : 'aberto', ator);
  revalidatePath('/firma/admin/fechamentos');
  return res;
}
