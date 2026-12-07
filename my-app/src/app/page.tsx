import Image from "next/image";
import Link from "next/link";
import { BAR, CARDAPIOS, UNIDADES } from "./lib/bar";
import CanOpening from "./components/CanOpening";
import { LinkReserva, ReservasLanding } from "./components/ReservasLanding";
import OpeningHours from "./components/OpeningHours";
import WeeklyLunch from "./components/WeeklyLunch";
import "./landing.css";
import "./weekly-agenda.css";

export default function Home() {
  return (
    <ReservasLanding><div className="landing">
      <a href="#cardapio" className="skip-link">
        Pular a abertura e ver o cardápio
      </a>
      <main id="conteudo">
        <CanOpening />
        <div className="menu-sheet">
          <section
            id="cardapio"
            className="menu-section section-pad"
            aria-labelledby="menu-title"
          >
            <div className="wrap">
              <div className="section-heading">
                <div>
                  <p className="overline red">Da cozinha para a sua mesa</p>
                  <h2 id="menu-title">O que vai ser hoje?</h2>
                </div>
                <p>
                  Pra beliscar, dividir
                  <br />e pedir mais uma rodada.
                </p>
              </div>
              <div className="food-grid">
                <a
                  className="food-item"
                  href={CARDAPIOS[0].arquivo}
                  target="_blank"
                  rel="noopener"
                >
                  <div className="food-photo">
                    <Image
                      src="/landing/bolinhos.webp"
                      width={1536}
                      height={1024}
                      loading="lazy"
                      alt="Imagem ilustrativa de bolinhos de costela com limão e molho"
                    />
                    <span className="photo-link" aria-hidden="true">
                      ↗
                    </span>
                  </div>
                  <div className="food-copy">
                    <h3>Pra dividir</h3>
                    <p>Bolinhos, pastéis e porções que pedem uma mesa cheia.</p>
                    <span className="food-link">
                      Conheça os petiscos <span aria-hidden="true">↗</span>
                    </span>
                  </div>
                  <span className="sr-only">
                    Abre o cardápio em PDF, em nova aba.
                  </span>
                </a>
                <a className="food-item" href="#agenda">
                  <div className="food-photo lunch">
                    <Image
                      src="/landing/almoco.webp"
                      width={1122}
                      height={1402}
                      loading="lazy"
                      alt="Imagem ilustrativa de almoço com arroz, feijão, bife acebolado e couve"
                    />
                    <span className="photo-link" aria-hidden="true">
                      ↗
                    </span>
                  </div>
                  <div className="food-copy">
                    <h3>Com gosto de casa</h3>
                    <p>
                      Arroz, feijão e o especial do dia. Seu almoço tem
                      endereço.
                    </p>
                    <span className="food-link">
                      Veja o almoço <span aria-hidden="true">↗</span>
                    </span>
                  </div>
                </a>
                <a
                  className="food-item"
                  href={CARDAPIOS[0].arquivo}
                  target="_blank"
                  rel="noopener"
                >
                  <div className="food-photo">
                    <Image
                      src="/landing/caipirinha.webp"
                      width={1536}
                      height={1024}
                      loading="lazy"
                      alt="Imagem ilustrativa de caipirinha de limão com gelo"
                    />
                    <span className="photo-link" aria-hidden="true">
                      ↗
                    </span>
                  </div>
                  <div className="food-copy">
                    <h3>Um brinde à prosa</h3>
                    <p>Frutas, gelo e as combinações de caipirinhas da casa.</p>
                    <span className="food-link">
                      Escolha a sua caipirinha{" "}
                      <span aria-hidden="true">↗</span>
                    </span>
                  </div>
                  <span className="sr-only">
                    Abre o cardápio de caipirinhas em PDF, em nova aba.
                  </span>
                </a>
              </div>
              <div className="menu-bottom">
                <p>A próxima escolha é sua.</p>
                <a
                  className="button"
                  href={CARDAPIOS[0].arquivo}
                  target="_blank"
                  rel="noopener"
                >
                  Ver cardápio completo <span aria-hidden="true">↗</span>
                  <span className="sr-only">PDF, nova aba</span>
                </a>
              </div>
            </div>
          </section>
          <aside className="welcome-strip" aria-label="Conheça o buteco">
            <div className="wrap welcome-grid">
              <div>
                <strong>Cozinha de buteco</strong>
                <p>Feita pra dividir.</p>
              </div>
              <div>
                <strong>Angola, Betim</strong>
                <p>{BAR.endereco}</p>
              </div>
              <div>
                <strong>De terça a domingo</strong>
                <a href="#horarios">
                  Veja os horários <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </aside>
          <WeeklyLunch />
          <section
            id="destaques"
            className="drinks-section section-pad"
            aria-labelledby="drinks-title"
          >
            <div className="wrap drinks-grid">
              <div className="drinks-photo">
                <Image
                  src="/hero.jpg"
                  width={2400}
                  height={1350}
                  alt="Chope no copo original do Seu Paulo Buteco"
                  loading="lazy"
                />
              </div>
              <div className="drinks-copy">
                <p className="overline">Do balcão, com carinho</p>
                <h2 id="drinks-title">Tem conversa que pede outra rodada.</h2>
                <p className="drinks-description">
                  Da cerveja bem gelada às caipirinhas da casa, escolha o seu
                  jeito de brindar.
                </p>
                <div className="drink-links">
                  <a href={CARDAPIOS[0].arquivo} target="_blank" rel="noopener">
                    Cervejas e chope <span aria-hidden="true">↗</span>
                  </a>
                  <a href={CARDAPIOS[0].arquivo} target="_blank" rel="noopener">
                    Caipirinhas <span aria-hidden="true">↗</span>
                  </a>
                  <a href={CARDAPIOS[0].arquivo} target="_blank" rel="noopener">
                    Drinks da casa <span aria-hidden="true">↗</span>
                  </a>
                </div>
                <a
                  className="button cream"
                  href={CARDAPIOS[0].arquivo}
                  target="_blank"
                  rel="noopener"
                >
                  Conheça as bebidas <span aria-hidden="true">↗</span>
                </a>
                <Image
                  className="drinks-mark"
                  src="/mugs-light.png"
                  width={264}
                  height={240}
                  alt=""
                  loading="lazy"
                />
              </div>
            </div>
          </section>
          <section
            id="casa"
            className="visit-section section-pad"
            aria-labelledby="visit-title"
          >
            <div className="wrap">
              <div className="visit-grid">
                <div className="house-photo">
                  <Image
                    src="/bar-fachada.jpg"
                    width={1448}
                    height={1086}
                    loading="lazy"
                    alt="Fachada real do Seu Paulo Buteco, na Angola, com mesas na calçada"
                  />
                  <a
                    href={BAR.instagram}
                    target="_blank"
                    rel="noopener"
                    className="photo-instagram"
                  >
                    Um pouco da nossa casa <span aria-hidden="true">↗</span>
                  </a>
                </div>
                <div id="historia" className="visit-copy">
                  <p className="overline red">
                    Minas e São Paulo, na mesma mesa
                  </p>
                  <h2 id="visit-title">
                    Pode chegar.
                    <br />A casa é sua.
                  </h2>
                  <p className="story">
                    Um mineiro, dois paulistas e um buteco em Betim. A nossa
                    mistura tem comida feita pra dividir e conversa sem pressa.
                  </p>
                  <div className="visit-details" id="visite">
                    {UNIDADES.map((unidade) => (
                      <div key={unidade.nome}>
                        <h3>{unidade.nome}</h3>
                        <address>
                          {unidade.endereco}
                          <br />
                          {unidade.bairro}
                          {unidade.cep && <> · CEP {unidade.cep}</>}
                        </address>
                        <a
                          className="text-link"
                          href={unidade.maps}
                          target="_blank"
                          rel="noopener"
                          aria-label={`Como chegar ao ${unidade.nome}`}
                        >
                          Como chegar <span aria-hidden="true">↗</span>
                        </a>
                      </div>
                    ))}
                  </div>
                  <div id="contato" className="visit-actions">
                    <LinkReserva className="button" />
                    <a
                      className="text-link"
                      href={BAR.whatsapp}
                      target="_blank"
                      rel="noopener"
                    >
                      Falar com a casa
                    </a>
                    <a className="text-link" href={`tel:${BAR.telefoneLink}`}>
                      {BAR.telefoneExibicao}
                    </a>
                  </div>
                </div>
              </div>
              <OpeningHours />
            </div>
          </section>
        </div>
      </main>
      <footer className="footer">
        <div className="wrap">
          <div className="footer-main">
            <a
              className="logo"
              href="#inicio"
              aria-label="Seu Paulo Buteco, voltar ao início"
            >
              <Image
                src="/logo-light.png"
                alt="Seu Paulo Buteco"
                width={1100}
                height={516}
                loading="lazy"
              />
            </a>
            <nav aria-label="Navegação do rodapé">
              <a href="#casa">A casa</a>
              <a href="#cardapio">Cardápio</a>
              <a href="#visite">Como chegar</a>
              <LinkReserva />
            </nav>
            <a
              className="instagram"
              href={BAR.instagram}
              target="_blank"
              rel="noopener"
            >
              {BAR.instagramHandle} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="footer-bottom">
            <p>Seu Paulo Buteco. Betim, Minas Gerais.</p>
            <Link href="/firma">
              Seu Paulo Empresas <span aria-hidden="true">↗</span>
            </Link>
            <p>Imagens gastronômicas ilustrativas.</p>
          </div>
        </div>
      </footer>
    </div></ReservasLanding>
  );
}
