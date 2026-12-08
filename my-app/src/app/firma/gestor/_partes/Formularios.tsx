'use client';

import { useActionState, useEffect, useRef } from 'react';
import {
  adicionarFuncionario,
  gerarLinkSenha,
  importarFuncionarios,
  type EstadoImportacao,
  type EstadoNovo,
} from '@/firma/acoes/gestor';
import Copiar from '@/firma/ui/Copiar';
import { Enviar, useEnvioSemLimpar } from '@/firma/ui/Formulario';

function Retorno({ estado }: { estado: EstadoNovo | null }) {
  if (!estado) return null;
  return (
    <div aria-live="polite" className="mt-4 flex flex-col gap-3">
      {estado.erro && <p className="f-erro">{estado.erro}</p>}
      {estado.ok && <p className="f-aviso-ok">{estado.ok}</p>}
      {estado.link && <Copiar texto={estado.link} rotulo="Copiar link" />}
    </div>
  );
}

export function NovoFuncionario() {
  const [estado, acao] = useActionState(adicionarFuncionario, null);
  const enviar = useEnvioSemLimpar(acao);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.resetar) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} action={acao} onSubmit={enviar} className="flex flex-col gap-4" noValidate>
      <p className="text-sm leading-relaxed text-cream/60">
        Quem você cadastra aqui já entra liberado. A pessoa só precisa criar a senha pelo link.
      </p>
      <div>
        <label className="f-label" htmlFor="n-nome">Nome completo</label>
        <input id="n-nome" name="nome" className="f-input" required autoComplete="off" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="f-label" htmlFor="n-cpf">CPF</label>
          <input id="n-cpf" name="cpf" className="f-input" inputMode="numeric" required autoComplete="off" />
        </div>
        <div>
          <label className="f-label" htmlFor="n-tel">Celular</label>
          <input id="n-tel" name="telefone" type="tel" className="f-input" autoComplete="off" />
        </div>
        <div>
          <label className="f-label" htmlFor="n-email">E-mail (opcional)</label>
          <input id="n-email" name="email" type="email" className="f-input" autoComplete="off" />
        </div>
        <div>
          <label className="f-label" htmlFor="n-setor">Setor (opcional)</label>
          <input id="n-setor" name="setor" className="f-input" autoComplete="off" />
        </div>
      </div>
      <Enviar className="f-btn f-btn-primario mt-2">Cadastrar e liberar</Enviar>
      <Retorno estado={estado} />
    </form>
  );
}

export function Importar() {
  const [estado, acao] = useActionState<EstadoImportacao | null, FormData>(importarFuncionarios, null);
  const enviar = useEnvioSemLimpar(acao);
  return (
    <form action={acao} onSubmit={enviar} className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-cream/60">
        Uma planilha (.xlsx ou .csv) com uma pessoa por linha. A primeira linha tem os títulos:{' '}
        <strong className="text-cream/85">nome</strong> e <strong className="text-cream/85">cpf</strong> são obrigatórios;{' '}
        celular, e-mail e setor são opcionais.
      </p>
      <a href="/firma/api/gestor/modelo-planilha" className="self-start text-sm text-cream underline underline-offset-4">
        Baixar planilha modelo
      </a>
      <input
        type="file"
        name="arquivo"
        accept=".csv,.xlsx"
        required
        className="f-input py-3 file:mr-4 file:rounded-full file:border-0 file:bg-cream file:px-4 file:py-1.5 file:text-sm file:font-semibold file:text-ink"
      />
      <Enviar className="f-btn f-btn-primario">Importar</Enviar>
      {estado && (
        <div aria-live="polite" className="flex flex-col gap-3">
          {estado.erro && <p className="f-erro">{estado.erro}</p>}
          {estado.ok && <p className="f-aviso-ok">{estado.ok}</p>}
          {!!estado.falhas?.length && (
            <ul className="flex flex-col gap-1 text-sm text-cream/70">
              {estado.falhas.map((f) => (
                <li key={f.linha}>
                  Linha {f.linha}: {f.motivo}
                </li>
              ))}
            </ul>
          )}
          {!!estado.criados?.length && (
            <details className="text-sm">
              <summary className="cursor-pointer text-cream/80">Links de senha de quem não tem e-mail</summary>
              <ul className="mt-3 flex flex-col gap-2">
                {estado.criados.map((c) => (
                  <li key={c.link}>
                    <span className="mb-1 block text-cream/70">{c.nome}</span>
                    <Copiar texto={c.link} rotulo="Copiar" />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </form>
  );
}

export function LinkSenha({ id, ativado }: { id: string; ativado: boolean }) {
  const [estado, acao] = useActionState(gerarLinkSenha, null);
  return (
    <form action={acao}>
      <input type="hidden" name="id" value={id} />
      <Enviar className="f-btn f-btn-fantasma f-btn-pequeno">{ativado ? 'Gerar link para trocar a senha' : 'Gerar link de ativação'}</Enviar>
      <Retorno estado={estado} />
    </form>
  );
}
