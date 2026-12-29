import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(__dirname, '..');

export const IS_VERCEL = Boolean(process.env.VERCEL);
export const STATIC_DATA_DIR = path.join(APP_ROOT, 'data');
export const WRITABLE_DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : IS_VERCEL
  ? path.join('/tmp', 'technoschool-data')
  : STATIC_DATA_DIR;

export const CATALOG_PATH = path.join(STATIC_DATA_DIR, 'catalog.json');
export const USERS_FILE = path.join(WRITABLE_DATA_DIR, 'users.json');
export const SCHOOLS_FILE = path.join(WRITABLE_DATA_DIR, 'schools.json');
export const EXAMS_STORE_DIR = path.join(WRITABLE_DATA_DIR, 'exams');
export const KEYS_FILE = path.join(WRITABLE_DATA_DIR, 'license-keys.json');
export const DIST_DIR = path.join(APP_ROOT, 'dist');
