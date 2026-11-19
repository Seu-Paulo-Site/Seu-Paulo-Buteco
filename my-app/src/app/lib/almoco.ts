import type { StaticImageData } from "next/image";
import barFachada from "../../../public/bar-fachada.jpg";
import barMesa from "../../../public/bar-mesa.jpg";
import feijoada from "../../../public/landing/almoco/feijoada.webp";
import fraldinha from "../../../public/landing/almoco/fraldinha.webp";
import picanha from "../../../public/landing/almoco/picanha.webp";
import virado from "../../../public/landing/almoco/virado.webp";

type Foto = {
  arquivo: StaticImageData;
  alt: string;
  ilustrativa?: boolean;
};

type Prato = {
  titulo: string;
  texto: string;
  foto: Foto;
};

function fotoIlustrativa(arquivo: StaticImageData, alt: string): Foto {
  return { arquivo, alt, ilustrativa: true };
}

export const pratosDoAlmoco: Partial<Record<number, Prato>> = {
  2: {
    titulo: "Virado à paulista",
    texto:
      "Bisteca suína, linguiça, tutu de feijão, arroz branco, banana frita, couve refogada e ovo frito.",
    foto: fotoIlustrativa(
      virado,
      "Virado à paulista com couve, bisteca, banana e linguiça na panelinha",
    ),
  },
  3: {
    titulo: "Picanha com fritas",
    texto:
      "Acompanha arroz de alho, feijão vermelho, farofa da casa, fritas e ovo frito.",
    foto: fotoIlustrativa(
      picanha,
      "Picanha com fritas, arroz, feijão e farofa na panelinha",
    ),
  },
  4: {
    titulo: "Fraldinha ao molho madeira",
    texto:
      "Acompanha arroz, feijão carioca, farofa da casa, ovo frito e purê de batata.",
    foto: fotoIlustrativa(
      fraldinha,
      "Fraldinha ao molho madeira com purê, arroz, feijão e farofa",
    ),
  },
  5: {
    titulo: "Feijoada",
    texto:
      "Acompanha arroz, farofa da casa, couve na manteiga, laranja, torresmo e ovo frito.",
    foto: fotoIlustrativa(
      feijoada,
      "Feijoada com laranja, couve e farofa na panelinha",
    ),
  },
};

export const almocoFimDeSemana: Prato = {
  titulo: "Almoço de fim de semana",
  texto:
    "O cardápio de sábado e domingo pode variar. Confira no nosso Instagram o que será servido.",
  foto: {
    arquivo: barMesa,
    alt: "Mesas em frente ao Seu Paulo Buteco na Angola",
  },
};

export const almocoFechado: Prato = {
  titulo: "Bar fechado",
  texto: "Confira o horário da casa e escolha outro dia para o almoço.",
  foto: {
    arquivo: barFachada,
    alt: "Fachada do Seu Paulo Buteco na Angola",
  },
};

export const opcoesFixas = [
  "Bife de boi a cavalo ou acebolado",
  "Almôndegas ao molho",
  "Filé de frango grelhado",
  "Grão-de-bico ou soja",
];
