import { reservasAtivas } from '../configuracao';

export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    return Response.json({ ativas: await reservasAtivas() }, { headers });
  } catch {
    return Response.json({ ativas: false }, { status: 503, headers });
  }
}
