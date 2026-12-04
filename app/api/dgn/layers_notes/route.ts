import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';

const DGN_LAYERS_NOTES_URL =
  process.env.DGN_LAYERS_NOTES_URL ??
  'http://127.0.0.1:8000/api/dgn/layers_notes';

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const idtobandoRaw = incoming.searchParams.get('idtobando')?.trim() ?? '';
  const idtobando = Number(idtobandoRaw);
  if (!Number.isFinite(idtobando) || idtobando < 1) {
    return NextResponse.json({ message: 'Missing/invalid idtobando (>=1)' }, { status: 400 });
  }

  const upstream = new URL(DGN_LAYERS_NOTES_URL);
  upstream.searchParams.set('idtobando', String(idtobando));
  const page = incoming.searchParams.get('page')?.trim();
  const pageSize = incoming.searchParams.get('page_size')?.trim();
  if (page) upstream.searchParams.set('page', page);
  if (pageSize) upstream.searchParams.set('page_size', pageSize);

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
      { message: err instanceof Error ? err.message : 'Layers notes proxy error' },
      { status: 500 },
    );
  }
}
