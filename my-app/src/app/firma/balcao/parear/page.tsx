import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { parearTablet } from '@/firma/acoes/balcao';
import { tabletAtual } from '@/firma/lib/auth';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Publica from '@/firma/ui/Publica';

export const metadata: Metadata = { title: 'Parear tablet' };

export default async function Parear() {
  if (await tabletAtual()) redirect('/firma/balcao/entrar');
  return (
    <Publica
      titulo="Este é o tablet do balcão?"
      descricao="No painel do restaurante, em Balcão e equipe, gere um código para este tablet e digite aqui. Só precisa fazer isso uma vez."
    >
      <Formulario acao={parearTablet} className="flex flex-col gap-5">
        <label htmlFor="codigo" className="f-label">
          Código de 6 números
        </label>
        <input
          id="codigo"
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          autoFocus
          className="f-input f-numero h-20 text-center text-5xl tracking-[0.3em]"
        />
        <Enviar className="f-btn f-btn-primario f-btn-grande w-full">Parear este tablet</Enviar>
      </Formulario>
    </Publica>
  );
}
