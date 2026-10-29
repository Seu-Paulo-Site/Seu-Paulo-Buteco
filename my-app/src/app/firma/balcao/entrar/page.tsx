import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { entrar } from '@/firma/acoes/publico';
import { tabletAtual, usuarioAtual } from '@/firma/lib/auth';
import Campo from '@/firma/ui/Campo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import Publica from '@/firma/ui/Publica';

export const metadata: Metadata = { title: 'Balcão' };

export default async function EntrarBalcao() {
  const tablet = await tabletAtual();
  if (!tablet) redirect('/firma/balcao/parear');
  const u = await usuarioAtual();
  if (u && (u.papel === 'atendente' || u.papel === 'admin')) redirect('/firma/balcao');
  return (
    <Publica titulo="Bom turno!" descricao={`${tablet.nome}. Entre com o seu e-mail de atendente.`}>
      <Formulario acao={entrar} className="flex flex-col gap-5">
        <Campo rotulo="E-mail" name="identificador" type="email" autoComplete="username" required autoFocus />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
        <Enviar className="f-btn f-btn-primario f-btn-grande mt-2 w-full">Entrar</Enviar>
      </Formulario>
    </Publica>
  );
}
