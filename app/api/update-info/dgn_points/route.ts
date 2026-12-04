import { nestFetch } from '@/lib/server/nest-fetch';
import { NextResponse } from 'next/server';

const UPDATE_DGN_POINTS_URL =
  process.env.UPDATE_DGN_POINTS_URL ??
  'http://127.0.0.1:8000/api/update-info/dgn_points';

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | {
        idtobando?: unknown;
        id?: unknown;
      }
    | null;

  const idtobando = Number(body?.idtobando);
  const id = Number(body?.id);
  if (!Number.isFinite(idtobando) || idtobando < 1 || !Number.isFinite(id) || id < 1) {
    return NextResponse.json({ message: 'Missing/invalid idtobando or id' }, { status: 400 });
  }

  try {
    const response = await nestFetch(UPDATE_DGN_POINTS_URL, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ idtobando, id }),
      cache: 'no-store',
    });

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
      { message: err instanceof Error ? err.message : 'Update dgn_points proxy error' },
      { status: 500 },
    );
  }
}
