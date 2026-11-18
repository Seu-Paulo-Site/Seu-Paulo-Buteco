"use client";
import { useRef, useEffect } from "react";
import Image from "next/image";
import { enableCanScroll } from "./canScroll";

export default function CanOpening() {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (section.current) return enableCanScroll(section.current);
  }, []);
  return (
    <section
      ref={section}
      id="inicio"
      className="can-opening"
      aria-label="Seu Paulo Buteco"
    >
      <div id="home" className="can-stage">
        <header className="site-header wrap">
          <a
            className="logo"
            href="#inicio"
            aria-label="Seu Paulo Buteco, início"
          >
            <Image
              src="/logo-light.png"
              alt="Seu Paulo Buteco"
              width={1100}
              height={516}
            />
          </a>
          <nav aria-label="Navegação principal">
            <a href="#casa">A casa</a>
            <a href="#cardapio">Cardápio</a>
            <a href="#visite">Onde estamos</a>
          </nav>
        </header>
        <div className="can-art" aria-hidden="true">
          <canvas width={720} height={720} />
          <video
            hidden
            muted
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            preload="none"
          />
        </div>
        <div className="can-copy wrap">
          <div className="can-line first-line">
            <p className="can-location">Seu Paulo Buteco · Betim, MG</p>
            <h1>
              Vai uma
              <br />
              <em>gelada?</em>
            </h1>
            <a href="#cardapio" className="can-menu">
              Ver o cardápio <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="can-line second-line" aria-hidden="true">
            <p>
              Puxa uma
              <br />
              <em>cadeira.</em>
            </p>
          </div>
        </div>
        <div className="can-foot wrap">
          <a href="#cardapio">
            <span aria-hidden="true">↓</span>{" "}
            <span className="scroll-label">Conheça o cardápio</span>
          </a>
          <a href="#visite">Como chegar ↗</a>
        </div>
      </div>
    </section>
  );
}
