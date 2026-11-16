import { promises as fs } from 'fs';
import path from 'path';
import type { UserListing } from '@/lib/user-listings';

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'user-listings.json');

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    await fs.writeFile(STORE_PATH, '[]\n', 'utf8');
  }
}

export async function readAllUserListings(): Promise<UserListing[]> {
  await ensureStore();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as UserListing[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeAllUserListings(items: UserListing[]) {
  await ensureStore();
  await fs.writeFile(STORE_PATH, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
}

export async function listUserListingsByOwner(ownerAccountId: number) {
  const all = await readAllUserListings();
  return all
    .filter((item) => item.ownerAccountId === ownerAccountId)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export async function getUserListingById(id: string) {
  const all = await readAllUserListings();
  return all.find((item) => item.id === id) ?? null;
}

export async function upsertUserListing(listing: UserListing) {
  const all = await readAllUserListings();
  const idx = all.findIndex((item) => item.id === listing.id);
  if (idx >= 0) {
    all[idx] = listing;
  } else {
    all.unshift(listing);
  }
  await writeAllUserListings(all);
  return listing;
}

export async function deleteUserListing(id: string, ownerAccountId: number) {
  const all = await readAllUserListings();
  const next = all.filter(
    (item) => !(item.id === id && item.ownerAccountId === ownerAccountId),
  );
  if (next.length === all.length) return false;
  await writeAllUserListings(next);
  return true;
}
