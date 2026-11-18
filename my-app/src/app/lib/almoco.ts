type Foto = {
  arquivo: string;
  alt: string;
  largura: number;
  altura: number;
  recorte?: { x: number; y: number; largura: number };
};

type Prato = {
  titulo: string;
  texto: string;
  foto: Foto;
};

function fotoDaArte(arquivo: string, alt: string, y: number): Foto {
  return {
    arquivo: `/landing/agenda/${arquivo}.webp`,
    alt,
    largura: 720,
    altura: 1280,
    recorte: { x: 0, y, largura: 720 },
  };
}

export const pratosDoAlmoco: Partial<Record<number, Prato>> = {
  2: {
    titulo: "Virado à paulista",
    texto:
      "Bisteca suína, linguiça, tutu de feijão, arroz branco, banana frita, couve refogada e ovo frito.",
    foto: fotoDaArte(
      "virado-terca",
      "Virado à paulista com couve, bisteca, banana e linguiça na panelinha",
      686,
    ),
  },
  3: {
    titulo: "Picanha com fritas",
    texto:
      "Acompanha arroz de alho, feijão vermelho, farofa da casa, fritas e ovo frito.",
    foto: fotoDaArte(
      "picanha",
      "Picanha com fritas, arroz, feijão e farofa na panelinha",
      641,
    ),
  },
  4: {
    titulo: "Fraldinha ao molho madeira",
    texto:
      "Acompanha arroz, feijão carioca, farofa da casa, ovo frito e purê de batata.",
    foto: fotoDaArte(
      "fraldinha",
      "Fraldinha ao molho madeira com purê, arroz, feijão e farofa",
      697,
    ),
  },
  5: {
    titulo: "Feijoada",
    texto:
      "Acompanha arroz, farofa da casa, couve na manteiga, laranja, torresmo e ovo frito.",
    foto: fotoDaArte(
      "feijoada",
      "Feijoada com laranja, couve e farofa na panelinha",
      690,
    ),
  },
  6: {
    titulo: "Virado à paulista",
    texto:
      "Acompanha arroz de alho, tutu de feijão, bisteca, linguiça, ovo, farofa de cebola e couve.",
    foto: {
      arquivo: "/landing/agenda/virado.webp",
      alt: "Virado à paulista servido em uma panelinha do Seu Paulo",
      largura: 1080,
      altura: 1350,
      recorte: { x: 331, y: 537, largura: 422 },
    },
  },
  0: {
    titulo: "Strogonoff bovino",
    texto:
      "Acompanha arroz, batata palha, batatonese, pastelzinho de queijo e salada de folhas.",
    foto: {
      arquivo: "/landing/agenda/strogonoff.webp",
      alt: "Strogonoff bovino com arroz e batata palha",
      largura: 1080,
      altura: 1350,
      recorte: { x: 329, y: 588, largura: 422 },
    },
  },
};

export const almocoFechado: Prato = {
  titulo: "Bar fechado",
  texto: "Confira o horário da casa e escolha outro dia para o almoço.",
  foto: {
    arquivo: "/bar-fachada.jpg",
    alt: "Fachada do Seu Paulo Buteco na Angola",
    largura: 1448,
    altura: 1086,
  },
};

export const opcoesFixas = [
  "Bife de boi a cavalo ou acebolado",
  "Almôndegas ao molho",
  "Filé de frango grelhado",
  "Grão-de-bico ou soja",
];
