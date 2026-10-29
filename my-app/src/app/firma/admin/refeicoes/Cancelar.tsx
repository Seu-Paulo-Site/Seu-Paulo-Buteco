'use client';

import { cancelar } from '@/firma/acoes/admin';
import Dialogo from '@/firma/ui/Dialogo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';

export default function Cancelar({ id, nome }: { id: string; nome: string }) {
  return (
    <Dialogo titulo="Cancelar refeição" gatilho="Cancelar" classeGatilho="f-btn f-btn-fantasma f-btn-pequeno">
      <Formulario acao={cancelar} className="flex flex-col gap-4 text-left">
        <p className="text-[0.9375rem] text-cream/75">
          A refeição de <strong className="text-cream">{nome}</strong> sai da conta da empresa. Ela continua visível, riscada, e o cancelamento fica na auditoria com o seu nome.
        </p>
        <input type="hidden" name="id" value={id} />
        <div>
          <label htmlFor={`motivo-${id}`} className="f-label">Motivo</label>
          <textarea id={`motivo-${id}`} name="motivo" required minLength={5} maxLength={300} placeholder="Ex.: registrado duas vezes, a pessoa voltou para buscar a sobremesa" className="f-input" />
        </div>
        <Enviar className="f-btn f-btn-primario">Cancelar refeição</Enviar>
      </Formulario>
    </Dialogo>
  );
}
