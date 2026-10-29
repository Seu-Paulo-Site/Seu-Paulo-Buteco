import 'server-only';
import { ZodError } from 'zod';
import { ErroHttp } from './auth';

/** Envolve um handler de API: erros conhecidos viram JSON com status, o resto vira 500 sem detalhe. */
export function rota<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ErroHttp) return Response.json({ erro: e.message }, { status: e.status });
      if (e instanceof ZodError) return Response.json({ erro: 'Dados inválidos.' }, { status: 400 });
      console.error('[firma:api]', e instanceof Error ? e.message : e);
      return Response.json({ erro: 'Deu ruim aqui do nosso lado. Tenta de novo.' }, { status: 500 });
    }
  };
}
