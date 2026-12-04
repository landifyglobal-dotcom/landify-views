import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';

const DGN_POLYGON_LAYERS_URL =
  process.env.DGN_POLYGON_LAYERS_URL ??
  'http://127.0.0.1:8000/api/dgn/polygon_layers';

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const idtobandoRaw = incoming.searchParams.get('idtobando')?.trim() ?? '';
  const idtobando = Number(idtobandoRaw);
  if (!Number.isFinite(idtobando) || idtobando < 1) {
    return NextResponse.json({ message: 'Missing/invalid idtobando (>=1)' }, { status: 400 });
  }

  const upstream = new URL(DGN_POLYGON_LAYERS_URL);
  upstream.searchParams.set('idtobando', String(idtobando));

  try {
    const response = await nestFetch(upstream.toString(), { cache: 'no-store' });
    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
    return NextResponse.json(parsed, { status: response.status });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Polygon layers proxy error' },
      { status: 500 },
    );
  }
}
