import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findKey } from '../src/ipad/camera/findKey.ts'

test("today's placeholder URL", () => assert.equal(findKey('https://curlown.example/r/C22-L'), 'C22-L'))

test('short uppercase URLs and bare codes', () => {
  assert.equal(findKey('HTTPS://CURLOWN.KR/S13-S'), 'S13-S')
  assert.equal(findKey('HTTPS://CURLOWN.KR/W31L'), 'W31-L')
  assert.equal(findKey('q22-s'), 'Q22-S')
  assert.equal(findKey('N11'), 'N11-L')
})

test('a code followed by a query or fragment still counts', () => {
  assert.equal(findKey('https://curlown.example/r/C22-S?utm=1'), 'C22-S')
  assert.equal(findKey('https://curlown.example/r/C22#x'), 'C22-L')
})

test('not a label', () => {
  for (const t of ['https://curlown.example/r/X15-L', 'HTTPS://CURLOWN.KR/X17L', 'C44-L', 'C22-X', 'ABC22-L', '', 'hello'])
    assert.equal(findKey(t), null, t)
})

// Spec 5.7: the code may sit anywhere a later address puts it, not only as a whole path segment.
test('later addresses: a query, a file name, a fragment, a bare code', () => {
  assert.equal(findKey('https://curlown.kr/r?k=C22-L'), 'C22-L')
  assert.equal(findKey('?k=C22-L'), 'C22-L')
  assert.equal(findKey('https://curlown.kr/C22-L.html'), 'C22-L')
  assert.equal(findKey('/C22-L.html'), 'C22-L')
  assert.equal(findKey('https://curlown.kr/labels/C22-L.png'), 'C22-L')
  assert.equal(findKey('/labels/C22-L.png'), 'C22-L')
  assert.equal(findKey('C22'), 'C22-L')
  assert.equal(findKey('#S13-S'), 'S13-S')
  assert.equal(findKey('https://curlown.kr/#S13-S'), 'S13-S')
  assert.equal(findKey('https://curlown.kr/?type=W31_S'), 'W31-L') // "_" ends the code; it is not -S
  assert.equal(findKey('https://curlown.kr/r?k=N12-S&x=1'), 'N12-S')
})

test('glued to letters or digits, or followed by something other than -L / -S, is not a code', () => {
  for (const t of ['xW12', 'W123', 'W12-X', 'AW12', 'https://x.kr/?k=AW12', 'W12-LX', 'W12L5', 'C22-L2', '1C22'])
    assert.equal(findKey(t), null, t)
})

test('outside a whole path segment, only uppercase codes count', () => {
  for (const t of ['?k=w12', 'https://x.kr/labels/w12-l.png', '#s13-s', 'https://x.kr/w12.html', 'a.w12'])
    assert.equal(findKey(t), null, t)
  // a whole path segment (or the whole text) is still read in any case, as before: see 'short uppercase URLs and bare codes'
  assert.equal(findKey('https://x.kr/w12'), 'W12-L')
})

test('the first code in the text wins', () => {
  assert.equal(findKey('https://x.kr/?a=S13-S&b=C22-L'), 'S13-S')
  assert.equal(findKey('https://x.kr/c22-s?k=W11'), 'C22-S')
})
