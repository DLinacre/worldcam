import fs from 'node:fs';
import path from 'node:path';
import type { CameraProvider, CatalogPayload } from './types';

let cachedCatalog: CatalogPayload | null = null;
let cachedProviders: CameraProvider[] | null = null;

export function getServerCatalog(): CatalogPayload {
  if (!cachedCatalog) {
    const p = path.join(process.cwd(), 'public/data/catalog.json');
    cachedCatalog = JSON.parse(fs.readFileSync(p, 'utf8')) as CatalogPayload;
  }
  return cachedCatalog;
}

export function getServerProviders(): CameraProvider[] {
  if (!cachedProviders) {
    const p = path.join(process.cwd(), 'public/data/providers.json');
    cachedProviders = JSON.parse(fs.readFileSync(p, 'utf8')) as CameraProvider[];
  }
  return cachedProviders;
}
