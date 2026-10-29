'use client';

import { Check, CloudOff, Keyboard, Search, TriangleAlert, UserRound, Users, Wifi, X } from 'lucide-react';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Assinatura, { type AssinaturaRef } from './Assinatura';
import { dispensarPendencia, enfileirar, enviarCheckin, listarFila, listarPendencias, sincronizar, type Alvo, type Pendencia, type RespostaCheckin } from './fila';
import Leitor from './Leitor';

type Pessoa = { nome: string; empresa: string; fotoId: string | null; setor: string | null };
type Hoje = {
  data: string;
  prato: string | null;
  total: number;
  empresas: { id: string; nome: string; confirmados: number; pessoas: { id: string; nome: string; hora: string; metodo: string }[] }[];
  convidados: { id: string; nome: string; empresa: string; observacao: string | null; almocou: boolean }[];
};
type Achado = Pessoa & { id: string; cpf: string | null; status: string };

type Tela =
  | { fase: 'lendo' }
  | { fase: 'conferindo' }
  | { fase: 'assinar'; alvo: Alvo; pessoa: Pessoa | null; chave: string; capturadaEm: string; semRede: boolean }
  | { fase: 'registrando' }
  | { fase: 'pronto'; pessoa: Pessoa | null; hora: string; semRede: boolean }
  | { fase: 'bloqueado'; mensagem: string; pessoa?: Pessoa | null };

const primeiro = (n: string) => n.split(' ')[0];

/** Bipe curto: dois tons subindo para "liberado", um tom grave para "não pode". */
function bipe(ok: boolean) {
  try {
    const ctx = new AudioContext();
    const tons = ok ? [660, 990] : [220];
    tons.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + (ok ? 0.12 : 0.4));
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12);
      o.stop(ctx.currentTime + i * 0.12 + 0.45);
    });
    navigator.vibrate?.(ok ? 60 : [80, 60, 80]);
  } catch {
    /* sem áudio, sem problema */
  }
}

async function postJson<T>(url: string, corpo: unknown): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (r.status >= 500) throw new TypeError('servidor');
  if (r.status === 401 || r.status === 403) {
    window.location.href = '/firma/balcao/entrar';
    throw new Error('sessão');
  }
  return r.json();
}

export default function Balcao({ tablet, atendente }: { tablet: string; atendente: string }) {
  const [tela, setTela] = useState<Tela>({ fase: 'lendo' });
  const [hoje, setHoje] = useState<Hoje | null>(null);
  const [online, setOnline] = useState(true);
  const [naFila, setNaFila] = useState(0);
  const [pendencias, setPendencias] = useState<Pendencia[]>([]);
  const [podeConfirmar, setPodeConfirmar] = useState(false);
  const [painel, setPainel] = useState<null | 'buscar' | 'convidados' | 'pendencias' | 'codigo'>(null);
  const assinatura = useRef<AssinaturaRef>(null);

  const atualizarHoje = useCallback(async () => {
    try {
      const r = await fetch('/firma/api/balcao/hoje', { cache: 'no-store' });
      if (r.ok) {
        setHoje(await r.json());
        setOnline(true);
      }
    } catch {
      setOnline(false);
    }
  }, []);

  const atualizarFila = useCallback(async () => {
    setNaFila((await listarFila()).length);
    setPendencias(await listarPendencias());
  }, []);

  const rodarSincronia = useCallback(async () => {
    if (!navigator.onLine) return;
    const r = await sincronizar();
    if (r.enviados || r.recusados) atualizarHoje();
    atualizarFila();
  }, [atualizarFila, atualizarHoje]);

  useEffect(() => {
    atualizarHoje();
    atualizarFila();
    const t1 = setInterval(atualizarHoje, 10_000);
    const t2 = setInterval(rodarSincronia, 15_000);
    const on = () => {
      setOnline(true);
      rodarSincronia();
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    setOnline(navigator.onLine);
    // O balcão continua abrindo mesmo se a internet cair e alguém recarregar a página.
    navigator.serviceWorker?.register('/firma-balcao-sw.js', { scope: '/firma/balcao' }).catch(() => {});
    return () => {
      clearInterval(t1);
      clearInterval(t2);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [atualizarFila, atualizarHoje, rodarSincronia]);

  // vermelho e "pronto" somem sozinhos; o atendente não precisa tocar em nada
  useEffect(() => {
    if (tela.fase !== 'pronto' && tela.fase !== 'bloqueado') return;
    const t = setTimeout(() => setTela({ fase: 'lendo' }), tela.fase === 'pronto' ? 3500 : 7000);
    return () => clearTimeout(t);
  }, [tela]);

  /** Conferir: verde abre a assinatura; vermelho mostra o motivo; sem rede, assina e confere depois. */
  const conferir = useCallback(async (alvo: Alvo, pessoaConhecida: Pessoa | null = null) => {
    setPainel(null);
    setTela({ fase: 'conferindo' });
    const chave = crypto.randomUUID();
    const capturadaEm = new Date().toISOString();
    try {
      const r = await postJson<RespostaCheckin>('/firma/api/balcao/conferir', { alvo });
      setOnline(true);
      if (r.status === 'bloqueado') {
        bipe(false);
        setTela({ fase: 'bloqueado', mensagem: r.mensagem, pessoa: r.pessoa ?? null });
      } else {
        bipe(true);
        setPodeConfirmar(false);
        setTela({ fase: 'assinar', alvo, pessoa: r.pessoa, chave, capturadaEm, semRede: false });
      }
    } catch (e) {
      if (!(e instanceof TypeError)) return setTela({ fase: 'lendo' });
      setOnline(false);
      setPodeConfirmar(false);
      setTela({ fase: 'assinar', alvo, pessoa: pessoaConhecida, chave, capturadaEm, semRede: true });
    }
  }, []);

  async function confirmar() {
    if (tela.fase !== 'assinar') return;
    const png = assinatura.current?.png() ?? null;
    const item = { chave: tela.chave, alvo: tela.alvo, assinatura: png, capturadaEm: tela.capturadaEm };
    const { pessoa } = tela;
    setTela({ fase: 'registrando' });
    try {
      if (tela.semRede) throw new TypeError('sem rede');
      const r = await enviarCheckin(item, false);
      if (r.status === 'bloqueado') {
        bipe(false);
        setTela({ fase: 'bloqueado', mensagem: r.mensagem, pessoa: r.pessoa ?? pessoa });
      } else {
        setTela({ fase: 'pronto', pessoa: r.pessoa, hora: r.refeicao?.hora ?? '', semRede: false });
        atualizarHoje();
      }
    } catch (e) {
      if (!(e instanceof TypeError)) {
        setTela({ fase: 'bloqueado', mensagem: (e as Error).message });
        return;
      }
      await enfileirar({ ...item, nome: pessoa?.nome ?? null, tentativas: 0 });
      setOnline(false);
      atualizarFila();
      setTela({ fase: 'pronto', pessoa, hora: '', semRede: true });
    }
  }

  const empresasHoje = hoje?.empresas ?? [];
  const convidadosAbertos = hoje?.convidados.filter((c) => !c.almocou) ?? [];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="f-vidro sticky top-0 z-20 flex items-center gap-4 border-x-0 border-t-0 px-4 py-3 sm:px-6">
        <Image src="/logo-light.png" alt="Seu Paulo" width={1100} height={516} className="h-8 w-auto" priority />
        <div className="hidden text-sm text-cream/60 sm:block">
          {tablet} · com {atendente}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {online ? (
            <span className="f-chip f-chip-ok">
              <Wifi size={14} aria-hidden="true" /> Online
            </span>
          ) : (
            <span className="f-chip f-chip-alerta">
              <CloudOff size={14} aria-hidden="true" /> Sem internet
            </span>
          )}
          {(naFila > 0 || pendencias.length > 0) && (
            <button type="button" onClick={() => setPainel('pendencias')} className="f-chip f-chip-alerta h-9 px-4">
              {naFila > 0 && `${naFila} na fila`}
              {naFila > 0 && pendencias.length > 0 && ' · '}
              {pendencias.length > 0 && `${pendencias.length} ${pendencias.length === 1 ? 'pendência' : 'pendências'}`}
            </button>
          )}
          <form action="/firma/sair" method="post">
            <button className="f-btn f-btn-fantasma f-btn-pequeno">Sair</button>
          </form>
        </div>
      </header>

      <main id="conteudo" className="grid flex-1 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,1fr)]">
        <section aria-label="Leitura do QR" className="flex flex-col gap-4">
          <div>
            <h1 className="f-titulo text-4xl sm:text-5xl">Mostra o QR aí!</h1>
            <p className="mt-2 text-cream/60">Aponte o QR do celular para a câmera. Esqueceu o celular? Busque pelo nome.</p>
          </div>
          <Leitor ativo={tela.fase === 'lendo' && !painel} aoLer={(token) => conferir({ tipo: 'qr', token })} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button type="button" className="f-btn f-btn-creme f-btn-grande" onClick={() => setPainel('buscar')}>
              <Search size={18} aria-hidden="true" /> Buscar nome
            </button>
            <button type="button" className="f-btn f-btn-fantasma f-btn-grande" onClick={() => setPainel('convidados')}>
              <Users size={18} aria-hidden="true" /> Convidados
              {convidadosAbertos.length > 0 && <span className="rounded-full bg-amber px-2 text-xs leading-5 font-semibold text-ink">{convidadosAbertos.length}</span>}
            </button>
            <button type="button" className="f-btn f-btn-fantasma f-btn-grande col-span-2 sm:col-span-1" onClick={() => setPainel('codigo')}>
              <Keyboard size={18} aria-hidden="true" /> Digitar código
            </button>
          </div>
        </section>

        <section aria-labelledby="folha-viva" className="f-card flex flex-col gap-5 self-start">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="folha-viva" className="text-sm text-cream/55">
                Almoços de hoje
              </h2>
              <p className="f-numero mt-1 text-6xl text-ok-2" aria-live="polite">
                {hoje?.total ?? '–'}
              </p>
            </div>
            {hoje?.prato && <p className="max-w-[55%] text-right text-sm text-cream/55">Prato do dia: <span className="text-cream">{hoje.prato}</span></p>}
          </div>
          {empresasHoje.length === 0 ? (
            <p className="text-cream/50">Ninguém almoçou ainda. A panela tá no fogo!</p>
          ) : (
            <ul className="flex flex-col gap-5">
              {empresasHoje.map((e) => (
                <li key={e.id}>
                  <div className="flex items-baseline justify-between gap-3 border-b border-cream/10 pb-2">
                    <span className="font-semibold">{e.nome}</span>
                    <span className="text-sm text-cream/55">
                      <span className="f-numero text-2xl text-cream">{e.pessoas.length}</span>
                      {e.confirmados > 0 && ` de ${e.confirmados} confirmados`}
                    </span>
                  </div>
                  <ul className="mt-2 flex flex-col gap-1 text-[0.9375rem]">
                    {e.pessoas.slice(0, 6).map((p) => (
                      <li key={p.id} className="flex justify-between gap-3 text-cream/75">
                        <span className="truncate">{p.nome}</span>
                        <span className="shrink-0 font-mono text-xs text-cream/45">
                          {p.metodo === 'manual' ? 'manual · ' : ''}
                          {p.hora}
                        </span>
                      </li>
                    ))}
                    {e.pessoas.length > 6 && <li className="text-sm text-cream/40">e mais {e.pessoas.length - 6}</li>}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {painel === 'buscar' && <BuscaManual fechar={() => setPainel(null)} escolher={(a) => conferir({ tipo: 'manual', funcionarioId: a.id }, a)} />}
      {painel === 'codigo' && <DigitarCodigo fechar={() => setPainel(null)} enviar={(token) => conferir({ tipo: 'qr', token })} />}
      {painel === 'convidados' && (
        <Folhinha titulo="Convidados de hoje" fechar={() => setPainel(null)}>
          {hoje?.convidados.length ? (
            <ul className="flex flex-col gap-2">
              {hoje.convidados.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={c.almocou}
                    onClick={() => conferir({ tipo: 'convidado', convidadoId: c.id }, { nome: c.nome, empresa: c.empresa, fotoId: null, setor: 'Convidado' })}
                    className="flex w-full items-center justify-between gap-4 rounded-[14px] bg-cream/5 p-4 text-left transition-colors hover:bg-cream/10 disabled:opacity-50"
                  >
                    <span>
                      <span className="block font-medium">{c.nome}</span>
                      <span className="text-sm text-cream/55">
                        {c.empresa}
                        {c.observacao ? ` · ${c.observacao}` : ''}
                      </span>
                    </span>
                    {c.almocou ? <span className="f-chip f-chip-ok">Já almoçou</span> : <span className="f-chip">Registrar</span>}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-cream/55">Nenhum convidado autorizado para hoje.</p>
          )}
        </Folhinha>
      )}
      {painel === 'pendencias' && (
        <Folhinha titulo="Fila e pendências" fechar={() => setPainel(null)}>
          {naFila > 0 && (
            <div className="mb-6 flex items-center justify-between gap-4 rounded-[14px] bg-amber/10 p-4">
              <p className="text-[0.9375rem]">
                {naFila} {naFila === 1 ? 'almoço anotado' : 'almoços anotados'} sem internet, esperando para conferir.
              </p>
              <button type="button" className="f-btn f-btn-creme f-btn-pequeno" onClick={rodarSincronia}>
                Enviar agora
              </button>
            </div>
          )}
          {pendencias.length === 0 ? (
            <p className="text-cream/55">Nenhuma pendência.</p>
          ) : (
            <>
              <p className="mb-4 text-sm text-cream/55">Anotados sem internet que o sistema não aceitou depois. Confira com a pessoa ou fale com o gerente.</p>
              <ul className="flex flex-col gap-2">
                {pendencias.map((p) => (
                  <li key={p.chave} className="flex items-center justify-between gap-4 rounded-[14px] bg-cream/5 p-4">
                    <span>
                      <span className="block font-medium">{p.nome ?? 'QR lido sem internet'}</span>
                      <span className="text-sm text-cream/60">{p.motivo}</span>
                      <span className="block font-mono text-xs text-cream/40">{new Date(p.capturadaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                    </span>
                    <button type="button" className="f-btn f-btn-fantasma f-btn-pequeno" onClick={async () => { await dispensarPendencia(p.chave); atualizarFila(); }}>
                      Dispensar
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Folhinha>
      )}

      <Resultado tela={tela} assinatura={assinatura} podeConfirmar={podeConfirmar} setPodeConfirmar={setPodeConfirmar} confirmar={confirmar} cancelar={() => setTela({ fase: 'lendo' })} />
    </div>
  );
}

/* ------------------------------------------------------------- resultado */

function Resultado({
  tela,
  assinatura,
  podeConfirmar,
  setPodeConfirmar,
  confirmar,
  cancelar,
}: {
  tela: Tela;
  assinatura: React.RefObject<AssinaturaRef | null>;
  podeConfirmar: boolean;
  setPodeConfirmar: (v: boolean) => void;
  confirmar: () => void;
  cancelar: () => void;
}) {
  if (tela.fase === 'lendo') return null;
  if (tela.fase === 'conferindo' || tela.fase === 'registrando') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/80 backdrop-blur-sm" role="status">
        <p className="f-titulo animate-pulse text-4xl">{tela.fase === 'conferindo' ? 'Conferindo…' : 'Registrando…'}</p>
      </div>
    );
  }

  if (tela.fase === 'bloqueado') {
    return (
      <Cheia cor="bg-brand" aoTocar={cancelar} rotulo="Não liberado">
        <X size={72} strokeWidth={2.5} aria-hidden="true" className="mx-auto" />
        {tela.pessoa && <Rosto pessoa={tela.pessoa} />}
        <p className="f-titulo text-6xl sm:text-7xl">Não liberado</p>
        <p className="mx-auto max-w-2xl text-2xl leading-snug sm:text-3xl">{tela.mensagem}</p>
        <p className="text-base opacity-70">Toque para voltar</p>
      </Cheia>
    );
  }

  if (tela.fase === 'pronto') {
    return (
      <Cheia cor={tela.semRede ? 'bg-amber text-ink' : 'bg-ok'} aoTocar={cancelar} rotulo="Registrado">
        {tela.semRede ? <CloudOff size={72} aria-hidden="true" className="mx-auto" /> : <Check size={80} strokeWidth={3} aria-hidden="true" className="mx-auto" />}
        <p className="f-titulo text-6xl sm:text-7xl">
          {tela.semRede ? 'Anotado!' : `Bom almoço${tela.pessoa ? `, ${primeiro(tela.pessoa.nome)}` : ''}!`}
        </p>
        <p className="text-2xl">
          {tela.semRede ? 'Sem internet agora. Confiro quando ela voltar.' : `Registrado às ${tela.hora}.`}
        </p>
      </Cheia>
    );
  }

  // assinar
  const verde = !tela.semRede;
  return (
    <div className={`fixed inset-0 z-40 overflow-y-auto ${verde ? 'bg-ok' : 'bg-amber text-ink'} f-aparecer`} role="dialog" aria-modal="true" aria-label="Assinatura">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-6 p-6 text-center">
        {verde ? (
          <>
            {tela.pessoa && <Rosto pessoa={tela.pessoa} grande />}
            <p className="f-titulo text-6xl sm:text-7xl">Liberado!</p>
            <p className="text-3xl font-semibold">{tela.pessoa?.nome}</p>
            <p className="text-xl opacity-85">
              {tela.pessoa?.empresa}
              {tela.pessoa?.setor ? ` · ${tela.pessoa.setor}` : ''}
            </p>
          </>
        ) : (
          <>
            <TriangleAlert size={56} className="mx-auto" aria-hidden="true" />
            <p className="f-titulo text-5xl">Sem internet</p>
            <p className="text-xl">
              {tela.pessoa ? <strong>{tela.pessoa.nome}</strong> : 'QR lido.'} Colhe a assinatura que o sistema confere quando a internet voltar.
            </p>
          </>
        )}
        <div className={`rounded-[28px] p-4 text-left ${verde ? 'bg-ok-deep/60' : 'bg-ink/85 text-cream'}`}>
          <Assinatura ref={assinatura} aoMudar={setPodeConfirmar} />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="f-btn f-btn-fantasma f-btn-grande" onClick={cancelar}>
              Cancelar
            </button>
            <button type="button" className="f-btn f-btn-fantasma f-btn-grande" onClick={() => assinatura.current?.limpar()}>
              Limpar
            </button>
            <button type="button" className="f-btn f-btn-creme f-btn-grande ml-auto min-w-48" disabled={!podeConfirmar} onClick={confirmar}>
              <Check size={20} aria-hidden="true" /> Confirmar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Cheia({ cor, children, aoTocar, rotulo }: { cor: string; children: ReactNode; aoTocar: () => void; rotulo: string }) {
  return (
    <button type="button" onClick={aoTocar} aria-label={rotulo} className={`f-aparecer fixed inset-0 z-40 flex w-full flex-col items-center justify-center gap-6 p-8 text-center ${cor}`}>
      <span role="alert" className="flex flex-col items-center gap-6">
        {children}
      </span>
    </button>
  );
}

function Rosto({ pessoa, grande = false }: { pessoa: Pessoa; grande?: boolean }) {
  const lado = grande ? 176 : 112;
  return pessoa.fotoId ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto privada, rota com sessão
    <img src={`/firma/api/arquivos/${pessoa.fotoId}`} alt={`Foto de ${pessoa.nome}`} width={lado} height={lado} className="mx-auto rounded-full object-cover ring-4 ring-cream/80" style={{ width: lado, height: lado }} />
  ) : (
    <span className="mx-auto flex items-center justify-center rounded-full bg-ink/25 ring-4 ring-cream/60" style={{ width: lado, height: lado }} aria-hidden="true">
      <UserRound size={lado * 0.5} />
    </span>
  );
}

/* ---------------------------------------------------------- painéis laterais */

function Folhinha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="f-dialogo sm:max-w-xl" aria-label={titulo} onClose={fechar} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="f-sheet f-vidro max-h-[85dvh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{titulo}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="-m-2 rounded-full p-2 text-cream/60 hover:text-cream">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function BuscaManual({ fechar, escolher }: { fechar: () => void; escolher: (a: Achado) => void }) {
  const [termo, setTermo] = useState('');
  const [achados, setAchados] = useState<Achado[] | null>(null);
  useEffect(() => {
    if (termo.trim().length < 3) return setAchados(null);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/firma/api/balcao/buscar?q=${encodeURIComponent(termo)}`);
        if (r.ok) setAchados(await r.json());
      } catch {
        setAchados([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [termo]);

  return (
    <Folhinha titulo="Buscar por nome ou CPF" fechar={fechar}>
      <input
        autoFocus
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Nome ou CPF completo"
        aria-label="Nome ou CPF"
        className="f-input text-lg"
      />
      <p className="mt-2 text-sm text-cream/50">Confira a foto antes de registrar. Fica marcado como manual.</p>
      <ul className="mt-4 flex flex-col gap-2">
        {achados?.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => escolher(a)}
              className="flex w-full items-center gap-4 rounded-[14px] bg-cream/5 p-3 text-left transition-colors hover:bg-cream/10"
            >
              {a.fotoId ? (
                // eslint-disable-next-line @next/next/no-img-element -- foto privada
                <img src={`/firma/api/arquivos/${a.fotoId}`} alt="" className="h-16 w-16 rounded-full object-cover" />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink-4" aria-hidden="true">
                  <UserRound size={28} className="text-cream/60" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{a.nome}</span>
                <span className="block text-sm text-cream/55">
                  {a.empresa}
                  {a.setor ? ` · ${a.setor}` : ''}
                </span>
                {a.cpf && <span className="font-mono text-xs text-cream/40">CPF {a.cpf}</span>}
              </span>
            </button>
          </li>
        ))}
        {achados?.length === 0 && <li className="p-3 text-cream/55">Ninguém com esse nome. Confere a grafia ou tenta pelo CPF.</li>}
      </ul>
    </Folhinha>
  );
}

/** Para leitor USB (que "digita" o código e dá Enter) ou para digitar na mão. */
function DigitarCodigo({ fechar, enviar }: { fechar: () => void; enviar: (t: string) => void }) {
  const [codigo, setCodigo] = useState('');
  return (
    <Folhinha titulo="Código do QR" fechar={fechar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (codigo.trim()) enviar(codigo.trim());
        }}
        className="flex flex-col gap-4"
      >
        <input autoFocus value={codigo} onChange={(e) => setCodigo(e.target.value)} aria-label="Código do QR" placeholder="SP1.…" className="f-input font-mono" />
        <p className="text-sm text-cream/50">Com leitor USB, é só apontar: ele digita e confirma sozinho.</p>
        <button className="f-btn f-btn-creme f-btn-grande">Conferir</button>
      </form>
    </Folhinha>
  );
}
