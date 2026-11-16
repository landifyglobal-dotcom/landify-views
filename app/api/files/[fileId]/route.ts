import { serverApiFetch } from '@/lib/api-client';
import { NextResponse } from 'next/server';

interface Params {
  params: { fileId: string };
}

export async function GET(_: Request, { params }: Params) {
  const response = await serverApiFetch(`/files/${params.fileId}`);
  const data = await response.json();
  return NextResponse.json(data);
}

export async function DELETE(_: Request, { params }: Params) {
  await serverApiFetch(`/files/${params.fileId}`, { method: 'DELETE' });
  return NextResponse.json({ ok: true });
}
