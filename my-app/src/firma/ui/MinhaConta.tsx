import { Cabecalho } from './Painel';
import TrocarSenha from './TrocarSenha';

/** "Minha conta" do RH e do restaurante: quem está logado e a troca de senha. */
export default function MinhaConta({ nome, email }: { nome: string; email: string | null }) {
  return (
    <>
      <Cabecalho titulo="Minha conta" descricao="Seus dados de acesso. Trocando a senha, os outros aparelhos saem e pedem login de novo." />
      <div className="grid max-w-xl gap-6">
        <dl className="f-card flex flex-col divide-y divide-cream/6 p-0">
          <div className="flex justify-between gap-4 px-5 py-3.5">
            <dt className="text-sm text-cream/55">Nome</dt>
            <dd className="text-right text-[0.9375rem]">{nome}</dd>
          </div>
          <div className="flex justify-between gap-4 px-5 py-3.5">
            <dt className="text-sm text-cream/55">E-mail de acesso</dt>
            <dd className="text-right text-[0.9375rem] break-all">{email ?? '—'}</dd>
          </div>
        </dl>
        <section className="f-card" aria-labelledby="senha">
          <h2 id="senha" className="mb-4 text-lg font-semibold">
            Trocar senha
          </h2>
          <TrocarSenha classeBotao="f-btn f-btn-primario" />
        </section>
      </div>
    </>
  );
}
