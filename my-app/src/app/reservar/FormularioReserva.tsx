'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Minus, Plus } from 'lucide-react';
import { dataCurta } from '@/firma/lib/tempo';
import { formatarHora, UNIDADES } from '../lib/bar';
import { CAPACIDADE_DIARIA, horariosPara, janelaDeReservas, MAX_PESSOAS } from './agenda';
import CalendarioReserva from './CalendarioReserva';
import { consultarLugaresLivres, solicitarReserva } from './solicitar';

const etapas = ['Pessoas', 'Data e hora', 'Contato'];
const titulos = ['Mesa para quantas pessoas?', 'Quando você vem?', 'Em nome de quem?', 'Pedido recebido!'];

export default function FormularioReserva({ janelaInicial }: { janelaInicial: ReturnType<typeof janelaDeReservas> }) {
  const [etapa, setEtapa] = useState(0);
  const [pessoas, setPessoas] = useState(2);
  const [unidade, setUnidade] = useState<string>(UNIDADES[0].nome);
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [janela, setJanela] = useState(janelaInicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [lugaresLivres, setLugaresLivres] = useState<Record<string, number>>({});
  const id = useRef('');
  const ocupado = useRef(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const anterior = useRef(0);
  const horarios = horariosPara(data, janela);
  const livresNoDia = lugaresLivres[data] ?? CAPACIDADE_DIARIA;
  const unidadeAtual = UNIDADES.find((u) => u.nome === unidade)!;

  useEffect(() => {
    if (anterior.current !== etapa) titulo.current?.focus();
    anterior.current = etapa;
  }, [etapa]);

  useEffect(() => {
    const timer = setInterval(() => setJanela(janelaDeReservas()), 60_000);
    return () => clearInterval(timer);
  }, []);

  function mudarEtapa(proxima: number) {
    setErro('');
    setEtapa(proxima);
  }

  async function enviar(event: FormEvent) {
    event.preventDefault();
    if (ocupado.current) return;
    if (etapa === 0) {
      ocupado.current = true;
      setEnviando(true);
      try {
        const livres = await consultarLugaresLivres();
        setLugaresLivres(livres);
        if ((livres[data] ?? CAPACIDADE_DIARIA) < pessoas) { setData(''); setHora(''); }
        mudarEtapa(1);
      } catch {
        setErro('Não foi possível consultar as datas. Tente novamente.');
      } finally {
        ocupado.current = false;
        setEnviando(false);
      }
      return;
    }
    const atual = janelaDeReservas();
    if (!hora || !horariosPara(data, atual).includes(Number(hora))) {
      setJanela(atual);
      setHora('');
      setEtapa(1);
      setErro('Escolha um dia e um horário disponível para solicitar a mesa.');
      return;
    }
    if (etapa === 1) return mudarEtapa(2);
    ocupado.current = true;
    setEnviando(true);
    setErro('');
    try {
      id.current ||= crypto.randomUUID();
      const resposta = await solicitarReserva({ id: id.current, pessoas, unidade, data, horario: Number(hora), nome, telefone });
      if (resposta.erro) {
        const livres = resposta.livres;
        if (livres !== undefined) {
          setLugaresLivres((dias) => ({ ...dias, [data]: livres }));
          setData('');
          setHora('');
          setEtapa(1);
        }
        setErro(resposta.erro);
      } else mudarEtapa(3);
    } catch {
      setErro('A conexão falhou. Tente enviar novamente.');
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  const resumo = <p className="res-summary">{unidade} · {pessoas} {pessoas === 1 ? 'pessoa' : 'pessoas'}<br />{dataCurta(data)} às {formatarHora(Number(hora))}</p>;
  return (
    <>
      <ol className="res-steps" aria-label="Etapas da reserva">
        {etapas.map((nome, i) => <li key={nome} aria-current={etapa === i ? 'step' : undefined} data-active={etapa >= i}>
          {nome}<span aria-hidden="true">{etapa > i && <Check size={11} />}</span>
        </li>)}
      </ol>
      <h2 className="res-title" tabIndex={-1} ref={titulo}>{titulos[etapa]}</h2>
      {etapa === 3 ? <div className="res-receipt">
        {resumo}
        <p>A equipe vai falar com você pelo telefone informado para confirmar a disponibilidade da mesa.</p>
        <p>Seu código <strong>{id.current.slice(0, 8).toUpperCase()}</strong></p>
      </div> : (
        <form onSubmit={enviar} className="res-form">
          {etapa === 0 && <>
            <p className="res-note text-center">Até {MAX_PESSOAS} pessoas por reserva.</p>
            <div role="group" aria-label="Número de pessoas" className="res-counter">
            <button type="button" aria-label="Diminuir número de pessoas" disabled={pessoas <= 1} onClick={() => setPessoas(pessoas - 1)}><Minus /></button>
            <output aria-live="polite">{pessoas}</output>
            <button type="button" aria-label="Aumentar número de pessoas" disabled={pessoas >= MAX_PESSOAS} onClick={() => setPessoas(pessoas + 1)}><Plus /></button>
            </div>
          </>}
          {etapa === 1 && <>
            <label>Unidade<select value={unidade} onChange={(e) => setUnidade(e.target.value)}>
              {UNIDADES.map((u) => <option key={u.nome}>{u.nome}</option>)}
            </select><small>{unidadeAtual.endereco}</small></label>
            <CalendarioReserva data={data} janela={janela} pessoas={pessoas} lugaresLivres={lugaresLivres} escolher={(dia) => { setData(dia); setHora(''); setErro(''); }} />
            {data && <label>Horário<select required value={horarios.includes(Number(hora)) ? hora : ''} onChange={(e) => setHora(e.target.value)}>
              <option value="">Escolha um horário</option>
              {horarios.map((h) => <option key={h} value={h}>{formatarHora(h)}</option>)}
            </select><small>{livresNoDia === 1 ? '1 lugar livre' : `${livresNoDia} lugares livres`} para esse dia.</small></label>}
          </>}
          {etapa === 2 && <>
            {resumo}
            <label>Nome da reserva<input required autoComplete="name" minLength={2} maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
            <label>Telefone com DDD<input required type="tel" autoComplete="tel" placeholder="(31) 99999-9999" maxLength={24} value={telefone} onChange={(e) => setTelefone(e.target.value)} /></label>
            <p className="res-note">A casa vai entrar em contato para confirmar sua mesa.</p>
          </>}
          {erro && <p role="alert" className="res-error">{erro}</p>}
          <button className="button res-submit" disabled={enviando || (etapa === 1 && (!hora || !horarios.includes(Number(hora))))}>
            {enviando ? (etapa === 0 ? 'Consultando datas…' : 'Enviando…') : etapa === 2 ? 'Solicitar reserva' : 'Continuar'} <ArrowRight size={19} />
          </button>
          {etapa > 0 && <button type="button" className="res-back" disabled={enviando} onClick={() => mudarEtapa(etapa - 1)}><ArrowLeft size={15} /> Voltar</button>}
        </form>
      )}
    </>
  );
}
