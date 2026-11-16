'use server';

import { revalidatePath } from 'next/cache';

export async function deleteFile(fileId: string) {
  if (!fileId) {
    throw new Error('Missing fileId');
  }

  revalidatePath('/dashboard/files');
  return { ok: true };
}

export async function renameFile(fileId: string, newName: string) {
  if (!fileId || !newName) {
    throw new Error('Missing payload');
  }

  revalidatePath(`/dashboard/files/${fileId}`);
  return { ok: true };
}
