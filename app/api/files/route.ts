import { serverApiFetch } from '@/lib/api-client';
import { NextResponse } from 'next/server';

export async function GET() {
  const response = await serverApiFetch('/files');
  const data = await response.json();
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const body = await request.json();
  const response = await serverApiFetch('/files/upload-url', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await response.json();
  return NextResponse.json(data);
}
