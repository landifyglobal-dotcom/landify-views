import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';

const DGN_POINTS_SEARCH_TEXT_URL =
  process.env.DGN_POINTS_SEARCH_TEXT_URL ??
  'http://127.0.0.1:8000/api/dgn/points/search-text';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | {
        idtobando?: unknown;
        text?: unknown;
        isMatch?: unknown;
      }
    | null;

  const idtobando = Number(body?.idtobando);
  const text = String(body?.text ?? '').trim();
  const isMatch = Boolean(body?.isMatch);
  if (!Number.isFinite(idtobando) || idtobando < 1) {
    return NextResponse.json({ message: 'Missing/invalid idtobando (>=1)' }, { status: 400 });
  }
  if (!text) {
    return NextResponse.json({ message: 'Missing text' }, { status: 400 });
  }

  try {
    const response = await nestFetch(DGN_POINTS_SEARCH_TEXT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ idtobando, text, isMatch }),
      cache: 'no-store',
    });
    const textBody = await response.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(textBody);
    } catch {
      parsed = { message: textBody };
    }
    return NextResponse.json(parsed, { status: response.status });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Points search text proxy error' },
      { status: 500 },
    );
  }
}
