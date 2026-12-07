import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, BookOpen, MapPin, Phone } from 'lucide-react';
import { BAR, CARDAPIOS } from '../lib/bar';
import FormularioReserva from './FormularioReserva';
import { janelaDeReservas } from './agenda';
import { reservasAtivas } from './configuracao';
import '../landing.css';
import './reservar.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Reserve sua mesa',
  description: 'Escolha a unidade, o dia e o horário para pedir sua reserva no Seu Paulo Buteco, em Betim.',
  alternates: { canonical: '/reservar' },
  openGraph: { title: 'Reserve sua mesa · Seu Paulo Buteco', url: '/reservar', images: ['/bar-fachada.jpg'] },
};

export default async function Reservar() {
  const abertas = await reservasAtivas().catch(() => false);
  return (
    <div className="landing reserva">
      <header className="res-header">
        <Link href="/" aria-label="Seu Paulo Buteco, início"><Image src="/logo.png" alt="Seu Paulo Buteco" width={110} height={52} priority /></Link>
        <Link href="/"><ArrowLeft size={17} /> Voltar ao site</Link>
      </header>
      <main className="res-layout" id="conteudo">
        <div className="res-photo">
          <Image src="/bar-fachada.jpg" alt="Mesas na calçada do Seu Paulo Buteco em Betim" fill priority sizes="(max-width: 740px) 100vw, 48vw" />
          <div><h1>Reserve sua mesa</h1><p><MapPin size={16} /> Angola, Betim · MG</p></div>
        </div>
        <section className="res-panel" aria-label="Pedido de reserva">
          <div className="res-inner">
            {abertas ? <FormularioReserva janelaInicial={janelaDeReservas()} /> : <>
              <h2 className="res-title">Reservas fechadas no momento</h2>
              <p className="res-note text-center">Consulte os horários de funcionamento ou fale com a casa.</p>
            </>}
            <nav className="res-links" aria-label="Informações da casa">
              <a href={CARDAPIOS[0].arquivo} target="_blank" rel="noopener"><BookOpen /> Cardápio</a>
              <Link href="/#visite"><MapPin /> Endereços</Link>
              <a href={BAR.whatsapp} target="_blank" rel="noopener"><Phone /> Contato</a>
            </nav>
          </div>
        </section>
      </main>
    </div>
  );
}
