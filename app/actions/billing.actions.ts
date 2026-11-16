'use server';

export async function subscribe(planId: string) {
  if (!planId) {
    throw new Error('Missing planId');
  }

  return { ok: true, planId };
}

export async function cancel() {
  return { ok: true };
}
