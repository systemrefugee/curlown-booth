import { test } from 'node:test'
import assert from 'node:assert/strict'
import { swSource } from '../scripts/ipad/swPlugin.ts'
import { shellUrls } from '../src/ipad/sw-client.ts'

test('the service worker precaches every listed file under a versioned cache', () => {
  const src = swSource(['assets/a.js', 'fonts/x.woff2'], 'v1')
  assert.ok(src.includes('assets/a.js'))
  assert.ok(src.includes('fonts/x.woff2'))
  assert.ok(src.includes("'./'"))
  assert.ok(src.includes('index.html'))
  assert.ok(src.includes('curlown-v1'))
  assert.doesNotThrow(() => new Function(src))
})

test('fetch is cache first, old caches are dropped, skipWaiting only on message', () => {
  const src = swSource(['a.js'], 'v2')
  assert.ok(src.includes('.match('))
  assert.ok(src.includes('caches.delete'))
  assert.ok(src.includes("'skip-waiting'"))
  assert.equal(src.split('skipWaiting()').length - 1, 1)
  assert.ok(src.indexOf('skipWaiting()') > src.indexOf("'skip-waiting'"))
})

test("lookups use this worker's own cache, and a failed install removes its half-cache", () => {
  const src = swSource(['a.js'], 'v4')
  assert.ok(src.includes('caches.open(CACHE)'))
  assert.ok(src.includes('c.match('))
  assert.ok(!src.includes('caches.match'))
  assert.ok(src.includes('caches.delete(CACHE)'))
})

test('file names are escaped safely', () => {
  const src = swSource(["a'b.js"], 'v3')
  assert.doesNotThrow(() => new Function(src))
})

test('the offline check looks for the page and its own scripts and styles in the cache', () => {
  const scope = 'https://me.github.io/curlown/'
  assert.deepEqual(
    shellUrls(scope, [
      'https://me.github.io/curlown/assets/index-a1.js',
      'https://me.github.io/curlown/assets/index-b2.css?v=1',
      'https://cdn.example.com/x.js', // another origin
      'https://me.github.io/other/y.js', // outside the scope
      'https://me.github.io/curlown/assets/index-a1.js', // twice
    ]),
    [
      'https://me.github.io/curlown/',
      'https://me.github.io/curlown/index.html',
      'https://me.github.io/curlown/assets/index-a1.js',
      'https://me.github.io/curlown/assets/index-b2.css',
    ],
  )
  assert.deepEqual(shellUrls(scope, []), [scope, `${scope}index.html`])
})
