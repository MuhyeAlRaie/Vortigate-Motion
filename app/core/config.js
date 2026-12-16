/** Loads the JSON configuration files once. */
import { validatePlans } from './license.js';

const CFG = {};

async function getJson(url, { noStore = false } = {}) {
  const res = await fetch(url, noStore ? { cache: 'no-store' } : {});
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

export async function loadConfig() {
  const [product, plans, gestures, vision, categories] = await Promise.all([
    getJson('config/product.config.json'),
    getJson('config/plans.json', { noStore: true }),
    getJson('config/gestures.config.json'),
    getJson('config/vision.config.json'),
    getJson('config/categories.json'),
  ]);
  Object.assign(CFG, { product, plans: validatePlans(plans), gestures, vision, categories: categories.categories });
  return CFG;
}

export function config() { return CFG; }
export { getJson };
