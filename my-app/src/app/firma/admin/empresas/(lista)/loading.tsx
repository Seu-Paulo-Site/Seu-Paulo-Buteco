import Carregando from '@/firma/ui/Carregando';

// Esqueleto na hora do clique. Fica só nas páginas sem detalhe ([id]) abaixo: num
// detalhe, a borda de carregamento faria o "não encontrado" sair com status 200.
export default function Loading() {
  return <Carregando cards={0} />;
}
