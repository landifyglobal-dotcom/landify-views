import { promises as fs } from 'fs';
import path from 'path';
import {
  DEFAULT_AMENITY_CATALOG,
  normalizeAmenityCatalog,
  type AmenityCatalog,
} from '@/lib/amenity-catalog';

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'amenity-catalog.json');

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    const seed = {
      ...structuredClone(DEFAULT_AMENITY_CATALOG),
      updatedAt: new Date().toISOString(),
    };
    await fs.writeFile(STORE_PATH, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
  }
}

export async function readAmenityCatalog(): Promise<AmenityCatalog> {
  await ensureStore();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    return normalizeAmenityCatalog(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_AMENITY_CATALOG);
  }
}

export async function writeAmenityCatalog(catalog: AmenityCatalog): Promise<AmenityCatalog> {
  await ensureStore();
  const next: AmenityCatalog = {
    ...normalizeAmenityCatalog(catalog),
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(STORE_PATH, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return next;
}
