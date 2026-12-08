import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CATEGORY_LABEL, PRODUCTS, rankPicks, shelf } from '../src/ipad/content/products.ts'
import type { ProductData } from '../src/ipad/content/products.ts'

const d = JSON.parse(readFileSync(new URL('./fixtures/ipad-products.json', import.meta.url), 'utf8')) as ProductData
const ids = (p: { id: string }[]) => p.map((x) => x.id)

test('category labels', () => {
  assert.deepEqual(Object.values(CATEGORY_LABEL), ['세정', '컨디셔너·트리트먼트', '리브인', '스타일러', '오일·버터'])
})

test('no stamps: pool order, own reasons', () => {
  const p = rankPicks(d, 'C22', 'style', {})
  assert.deepEqual(ids(p), ['a', 'b', 'c'])
  assert.equal(p[0].why, 'why a')
  assert.equal(p[0].name, 'A')
  assert.deepEqual(p[0].tags, { hold: 'high' })
})

test('a stamp that ties keeps pool order', () => {
  assert.deepEqual(ids(rankPicks(d, 'C22', 'style', { BAL: 'P' })), ['a', 'b', 'c'])
})

test('stamps lift a product and give the feature reason', () => {
  const p = rankPicks(d, 'C22', 'style', { BAL: 'P', HP: 'O' })
  assert.deepEqual(ids(p), ['d', 'a', 'b'])
  assert.equal(p[0].why, d.feature_why.protein)
  assert.equal(p[0].flag, 'caution')
  assert.equal(p[1].why, 'why a')
})

test('a small stamp term falls back to the candidate reason', () => {
  const p = rankPicks(d, 'C23', 'leavein', { BAL: 'P' })
  assert.equal(p[0].why, 'why e')
})

test('every bundled flag is the Korean visitor note', (t) => {
  if (!PRODUCTS) return t.skip('products.json missing')
  for (const [id, p] of Object.entries(PRODUCTS.products)) if (p.flag !== undefined) assert.equal(p.flag, '비슷한 제품 연구로 추정했어요', id)
})

test('a dropped category gives no picks; shelf lists categories in step order', () => {
  assert.deepEqual(rankPicks(d, 'C22', 'oil', {}), [])
  assert.deepEqual(rankPicks(d, 'ZZZ', 'wash', {}), [])
  assert.deepEqual(shelf(d, 'C22', {}).map((s) => [s.cat, s.label]), [['wash', '세정'], ['style', '스타일러']])
})

test('the bundled data covers all 45 codes', (t) => {
  if (!PRODUCTS) return t.skip('products.json missing')
  for (const c of 'WCSQN') for (const th of [1, 2, 3]) for (const de of [1, 2, 3]) assert.ok(PRODUCTS.types[`${c}${th}${de}`], `${c}${th}${de}`)
})

// ---- photo pipeline (scripts/ipad/photos.py + products.ts) ----
const repo = fileURLToPath(new URL('..', import.meta.url))
const fixRoot = join(repo, 'tests', 'fixtures', 'ipad-photos')
const nameOf = (id: string) => createHash('sha1').update(id.normalize('NFC')).digest('hex').slice(0, 12) + '.webp'

test('every bundled photo exists under src/ipad/public', (t) => {
  if (!PRODUCTS) return t.skip('products.json missing')
  for (const [id, p] of Object.entries(PRODUCTS.products)) {
    const photo = (p as { photo?: string }).photo
    if (photo) assert.ok(existsSync(join(repo, 'src', 'ipad', 'public', photo)), `${id}: ${photo}`)
  }
})

test('photo pipeline: fixture root to webp files and photo fields', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'ipad-photos-'))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const out = join(tmp, 'products')
  const py = spawnSync('uv', ['run', '--with', 'pillow', 'python', '-I', join(repo, 'scripts', 'ipad', 'photos.py'), '--root', fixRoot, '--out', out], { encoding: 'utf8' })
  assert.equal(py.status, 0, py.stderr)

  // Only the three products with a usable photo get a file: ok cut-out, manual over cut-out, manual with no_source.
  assert.deepEqual(readdirSync(out).sort(), ['p-both', 'p-manual', 'p-ok'].map(nameOf).sort())

  const code = 'import sys;from PIL import Image\nfor f in sys.argv[1:]:\n im=Image.open(f).convert("RGBA");print(Image.open(f).format,Image.open(f).mode,im.width,im.height,im.getpixel((0,0))[3],im.getpixel((im.width//2,im.height//2)))'
  const probe = spawnSync('uv', ['run', '--with', 'pillow', 'python', '-I', '-c', code, join(out, nameOf('p-ok')), join(out, nameOf('p-both'))], { encoding: 'utf8' })
  assert.equal(probe.status, 0, probe.stderr)
  const [ok, both] = probe.stdout.trim().split('\n')
  // WebP is lossy, so colours are close, not exact.
  assert.match(ok, /^WEBP RGBA 480 300 0 \((19|20)\d, (2\d|3\d), (2\d|3\d), 255\)$/) // longest side 480, corner stays transparent, red
  assert.match(both, /^WEBP RGBA 240 480 0 \((2\d|3\d), (2\d|3\d), (19|20)\d, 255\)$/) // the manual (blue) photo won over the red cut-out

  const to = join(tmp, 'products.json')
  const ts = spawnSync('node', [join(repo, 'scripts', 'ipad', 'products.ts')], {
    encoding: 'utf8',
    env: { ...process.env, HP_ARCHIVE: fixRoot, IPAD_PRODUCTS_OUT: to, IPAD_PHOTOS_DIR: out },
  })
  assert.equal(ts.status, 0, ts.stderr)
  const got = JSON.parse(readFileSync(to, 'utf8')).products
  assert.equal(got['p-ok'].photo, 'products/' + nameOf('p-ok'))
  assert.equal(got['p-both'].photo, 'products/' + nameOf('p-both'))
  assert.equal(got['p-manual'].photo, 'products/' + nameOf('p-manual'))
  assert.equal(got['p-none'].photo, undefined)
  assert.equal(got['p-stray'].photo, undefined) // cut-out exists but status is failed
})

test('photo pipeline: NFD file names match NFC ids, unknown ids are skipped, EXIF rotation applied', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'ipad-photos-nfd-'))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const root = join(tmp, 'root')
  cpSync(fixRoot, root, { recursive: true })
  const types = join(root, 'data', 'curlown-types')
  const id = 'oys-패츌리-샴푸' // NFC, as in products.json
  const j = JSON.parse(readFileSync(join(types, 'curlown-types.json'), 'utf8'))
  j.products[id] = { ...j.products['p-ok'], name: 'Hangul' }
  writeFileSync(join(types, 'curlown-types.json'), JSON.stringify(j))
  const manual = join(types, 'photos', 'manual')
  copyFileSync(join(manual, 'p-manual.png'), join(manual, id.normalize('NFD') + '.png')) // macOS-style name
  copyFileSync(join(manual, 'p-manual.png'), join(manual, 'ghost.png')) // not a product
  // 300x600 PNG tagged "rotate 90": upright it is 600x300, so it ends 480x240
  const mk = 'import sys;from PIL import Image;im=Image.new("RGBA",(300,600),(9,9,9,255));ex=Image.Exif();ex[274]=6;im.save(sys.argv[1],exif=ex)'
  const w = spawnSync('uv', ['run', '--with', 'pillow==13.0.0', 'python', '-I', '-c', mk, join(manual, 'p-none.png')], { encoding: 'utf8' })
  assert.equal(w.status, 0, w.stderr)

  const out = join(tmp, 'products')
  const py = spawnSync('uv', ['run', '--with', 'pillow==13.0.0', 'python', '-I', join(repo, 'scripts', 'ipad', 'photos.py'), '--root', root, '--out', out], { encoding: 'utf8' })
  assert.equal(py.status, 0, py.stderr)
  assert.deepEqual(readdirSync(out).sort(), ['p-both', 'p-manual', 'p-ok', 'p-none', id].map(nameOf).sort())
  assert.match(py.stdout + py.stderr, /ghost/) // the owner sees the misnamed file

  const pr = 'import sys;from PIL import Image;im=Image.open(sys.argv[1]);print(im.width,im.height)'
  const probe = spawnSync('uv', ['run', '--with', 'pillow==13.0.0', 'python', '-I', '-c', pr, join(out, nameOf('p-none'))], { encoding: 'utf8' })
  assert.equal(probe.stdout.trim(), '480 240')

  const to = join(tmp, 'products.json')
  const ts = spawnSync('node', [join(repo, 'scripts', 'ipad', 'products.ts')], { encoding: 'utf8', env: { ...process.env, HP_ARCHIVE: root, IPAD_PRODUCTS_OUT: to, IPAD_PHOTOS_DIR: out } })
  assert.equal(ts.status, 0, ts.stderr)
  assert.equal(JSON.parse(readFileSync(to, 'utf8')).products[id].photo, 'products/' + nameOf(id))
})
