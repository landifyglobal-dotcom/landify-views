import { serverApiFetch } from '@/lib/api-client';
import { NextResponse } from 'next/server';

interface Params {
  params: { fileId: string };
}

export async function POST(_: Request, { params }: Params) {
  const response = await serverApiFetch(`/files/${params.fileId}/convert`, { method: 'POST' });
  const data = await response.json();
  return NextResponse.json(data);
}
