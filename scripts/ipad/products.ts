// Copies the product sort into the app: reads the one data file from hp-archive and writes
// src/ipad/data/products.json with only the fields the kiosk needs (no url, price, how, source, labels).
// Reads nothing else in hp-archive. `photo` is set from the WebP files scripts/ipad/photos.py wrote
// (src/ipad/public/products/<sha1(id)[:12]>.webp); no file, no photo.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = process.env.HP_ARCHIVE ?? join(homedir(), 'workspace', 'hp-archive')
const from = join(root, 'data', 'curlown-types', 'curlown-types.json')
const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'ipad')
const to = process.env.IPAD_PRODUCTS_OUT ?? join(appRoot, 'data', 'products.json') // env overrides are for tests
const photosDir = process.env.IPAD_PHOTOS_DIR ?? join(appRoot, 'public', 'products')

const src = JSON.parse(readFileSync(from, 'utf8'))

const types: Record<string, unknown> = {}
for (const [code, t] of Object.entries<any>(src.types)) {
  types[code] = t.dropped ? { picks: t.picks, dropped: t.dropped } : { picks: t.picks }
}

const products: Record<string, unknown> = {}
for (const [id, p] of Object.entries<any>(src.products)) {
  const out: Record<string, unknown> = { name: p.name, brand: p.brand, texture: p.texture, cat: p.cat, tags: p.tags, f: p.f }
  if (p.flag) out.flag = '비슷한 제품 연구로 추정했어요' // visitor-facing note; the source flag is an English dev note
  const file = createHash('sha1').update(id.normalize('NFC')).digest('hex').slice(0, 12) + '.webp'
  if (existsSync(join(photosDir, file))) out.photo = `products/${file}`
  else if (p.photo) out.photo = p.photo
  products[id] = out
}

const data = { categories: src.categories, stamps: src.stamps, feature_why: src.feature_why, types, products }
mkdirSync(dirname(to), { recursive: true })
const text = JSON.stringify(data)
writeFileSync(to, text + '\n')

const pooled = Object.values<any>(types).reduce((n: number, t: any) => n + Object.values<any[]>(t.picks).reduce((m, a) => m + a.length, 0), 0)
console.log(`products.json: ${Object.keys(types).length} types, ${Object.keys(products).length} products, ${pooled} pool entries, ${(text.length / 1024).toFixed(0)} KB`)
