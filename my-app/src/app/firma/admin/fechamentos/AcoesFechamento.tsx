'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { acaoFechamento } from '@/firma/acoes/fechamento';

function Botao({ children, classe }: { children: React.ReactNode; classe: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={classe} disabled={pending}>
      {children}
    </button>
  );
}

/** Os passos do fechamento, na ordem: gerar → enviar → pago (e reabrir, se precisar corrigir). */
export default function AcoesFechamento({ empresa, mes, status }: { empresa: string; mes: string; status: 'aberto' | 'enviado' | 'pago' | null }) {
  const [estado, acao] = useActionState(acaoFechamento, null);
  const form = (valor: string, rotulo: string, classe = 'f-btn f-btn-fantasma f-btn-pequeno') => (
    <form action={acao}>
      <input type="hidden" name="empresa" value={empresa} />
      <input type="hidden" name="mes" value={mes} />
      <input type="hidden" name="acao" value={valor} />
      <Botao classe={classe}>
        {rotulo}
      </Botao>
    </form>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {(status === null || status === 'aberto') && form('gerar', status ? 'Atualizar totais' : 'Gerar fechamento')}
        {(status === null || status === 'aberto') && form('enviar', 'Enviar por e-mail', 'f-btn f-btn-primario f-btn-pequeno')}
        {status === 'enviado' && form('pago', 'Marcar como pago', 'f-btn f-btn-ok f-btn-pequeno')}
        {(status === 'enviado' || status === 'pago') && form('reabrir', 'Reabrir')}
      </div>
      <div aria-live="polite" className="empty:hidden">
        {estado?.erro && <p className="f-erro text-sm">{estado.erro}</p>}
        {estado?.ok && <p className="f-aviso-ok text-sm">{estado.ok}</p>}
      </div>
    </div>
  );
}
