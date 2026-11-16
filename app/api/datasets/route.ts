import { serverApiFetch } from '@/lib/api-client';
import { NextResponse } from 'next/server';

export async function GET() {
  const response = await serverApiFetch('/datasets');
  return NextResponse.json(await response.json());
}
