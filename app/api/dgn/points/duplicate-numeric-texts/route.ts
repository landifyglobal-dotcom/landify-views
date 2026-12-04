import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';

const DGN_POINTS_DUPLICATE_NUMERIC_TEXTS_URL =
  process.env.DGN_POINTS_DUPLICATE_NUMERIC_TEXTS_URL ??
  'http://127.0.0.1:8000/api/dgn/points/duplicate-numeric-texts';

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const idtobandoRaw = incoming.searchParams.get('idtobando')?.trim() ?? '';
  const minCountRaw = incoming.searchParams.get('min_count')?.trim() ?? '10';
  const idtobando = Number(idtobandoRaw);
  const minCount = Number(minCountRaw);
  if (!Number.isFinite(idtobando) || idtobando < 1) {
    return NextResponse.json({ message: 'Missing/invalid idtobando (>=1)' }, { status: 400 });
  }
  if (!Number.isFinite(minCount) || minCount < 1) {
    return NextResponse.json({ message: 'Missing/invalid min_count (>=1)' }, { status: 400 });
  }

  const upstream = new URL(DGN_POINTS_DUPLICATE_NUMERIC_TEXTS_URL);
  upstream.searchParams.set('idtobando', String(idtobando));
  upstream.searchParams.set('min_count', String(Math.floor(minCount)));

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
      { message: err instanceof Error ? err.message : 'Duplicate numeric texts proxy error' },
      { status: 500 },
    );
  }
}
