import { rota } from '@/firma/lib/api';
import { exigirBalcaoApi } from '@/firma/lib/auth';
import { buscarFuncionarios } from '@/firma/servicos/balcao';

export const GET = rota(async (req: Request) => {
  await exigirBalcaoApi();
  const q = new URL(req.url).searchParams.get('q') ?? '';
  return Response.json(await buscarFuncionarios(q.slice(0, 80)));
});
