import { getAccessToken } from '@/lib/cookies';

export interface Session {
  accessToken: string;
}

export async function getServerSession(): Promise<Session | null> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    return null;
  }
  return { accessToken };
}
