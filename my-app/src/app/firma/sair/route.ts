import { NextResponse } from 'next/server';
import { encerrarSessao } from '@/firma/lib/auth';

export async function POST(req: Request) {
  await encerrarSessao();
  return NextResponse.redirect(new URL('/firma/entrar', req.url), 303);
}
