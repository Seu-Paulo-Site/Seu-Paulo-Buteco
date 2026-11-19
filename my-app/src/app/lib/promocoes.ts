type Promocao = {
  titulo: string;
  oferta: string;
  imagem: string;
  alt: string;
  ilustrativa?: boolean;
};

export const promocoesDoDia: Partial<Record<number, Promocao>> = {
  3: {
    titulo: "Chope gelado",
    oferta: "R$ 7,50",
    imagem: "/landing/promocoes/chope.webp",
    alt: "Caneca de chope dourado com espuma",
  },
  4: {
    titulo: "Quinta de Amstel",
    oferta: "Compre 3 e ganhe a 4ª",
    imagem: "/landing/promocoes/amstel.webp",
    alt: "Garrafa de Amstel e copo de cerveja na mesa",
  },
  5: {
    titulo: "Caipirinha em dobro",
    oferta: "2 por R$ 30",
    imagem: "/landing/promocoes/duas-caipirinhas.webp",
    alt: "Caipirinhas com gelo e limão no balcão",
    ilustrativa: true,
  },
};
