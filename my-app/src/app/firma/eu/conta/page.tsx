import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import { excluirMeusDados, trocarSenha } from '@/firma/acoes/funcionario';
import { exigir } from '@/firma/lib/auth';
import { decifrar } from '@/firma/lib/cripto';
import { formatarCpf, formatarTelefone } from '@/firma/lib/formatos';
import { TERMO } from '@/firma/lib/lgpd';
import { dataCurta, momento } from '@/firma/lib/tempo';
import { meuCadastro } from '@/firma/servicos/eu';
import Avatar from '@/firma/ui/Avatar';
import Campo from '@/firma/ui/Campo';
import Dialogo from '@/firma/ui/Dialogo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';

export const metadata: Metadata = { title: 'Minha conta' };

export default async function Conta() {
  const u = await exigir('funcionario');
  const c = (await meuCadastro(u))!;
  const dados: [string, string][] = [
    ['CPF', c.cpfCifrado ? formatarCpf(decifrar(c.cpfCifrado)) : '—'],
    ['Celular', c.telefone ? formatarTelefone(c.telefone) : '—'],
    ['E-mail', c.email ?? '—'],
    ['Empresa', c.e.nomeFantasia],
    ['Setor', c.f.setor ?? '—'],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <Avatar nome={u.nome} fotoId={c.f.fotoId} tamanho={72} />
        <div>
          <h1 className="text-2xl font-semibold">{u.nome}</h1>
          <p className="text-sm text-cream/55">Para corrigir algum dado, fale com o RH.</p>
        </div>
      </div>

      <dl className="f-card flex flex-col divide-y divide-cream/6 p-0">
        {dados.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-5 py-3.5">
            <dt className="text-sm text-cream/55">{k}</dt>
            <dd className="text-right text-[0.9375rem]">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="f-card" aria-labelledby="senha">
        <h2 id="senha" className="mb-4 text-lg font-semibold">
          Trocar senha
        </h2>
        <Formulario acao={trocarSenha} className="flex flex-col gap-4">
          <Campo rotulo="Senha atual" name="atual" type="password" autoComplete="current-password" required />
          <Campo rotulo="Senha nova" name="nova" type="password" autoComplete="new-password" minLength={8} required />
          <Enviar className="f-btn f-btn-fantasma">Trocar senha</Enviar>
        </Formulario>
      </section>

      <section className="f-card" aria-labelledby="dados">
        <h2 id="dados" className="text-lg font-semibold">
          Seus dados
        </h2>
        <p className="mt-1 text-sm text-cream/55">
          Termo aceito em {c.f.lgpdAceiteEm ? dataCurta(momento(c.f.lgpdAceiteEm).data) : '—'} (versão {c.f.lgpdVersao ?? '—'}).
        </p>
        <details className="mt-4">
          <summary className="cursor-pointer text-[0.9375rem] text-cream/80">Rever o termo</summary>
          <dl className="mt-3 flex flex-col gap-3 text-sm leading-relaxed">
            {TERMO.map((t) => (
              <div key={t.titulo}>
                <dt className="font-medium text-cream/85">{t.titulo}</dt>
                <dd className="text-cream/60">{t.texto}</dd>
              </div>
            ))}
          </dl>
        </details>
        <div className="mt-5 flex flex-col gap-3">
          <a href="/firma/api/eu/dados" className="f-btn f-btn-fantasma w-full" download>
            <Download size={18} aria-hidden="true" /> Baixar meus dados
          </a>
          <Dialogo titulo="Excluir meus dados" gatilho="Excluir meus dados" classeGatilho="f-btn w-full text-cream/60 hover:text-cream">
            <Formulario acao={excluirMeusDados} className="flex flex-col gap-4">
              <p className="text-[0.9375rem] leading-relaxed text-cream/75">
                Apagamos seu nome, CPF, contato, foto, assinaturas e senha, e seu acesso deixa de existir. Os almoços já feitos continuam na conta da empresa, só como número, sem
                identificar você. Não dá para desfazer.
              </p>
              <Campo rotulo="Para confirmar, digite EXCLUIR" name="confirmacao" autoComplete="off" required />
              <Enviar className="f-btn f-btn-primario">Excluir para sempre</Enviar>
            </Formulario>
          </Dialogo>
        </div>
      </section>

      <form action="/firma/sair" method="post">
        <button className="f-btn f-btn-fantasma w-full">Sair</button>
      </form>
    </div>
  );
}
