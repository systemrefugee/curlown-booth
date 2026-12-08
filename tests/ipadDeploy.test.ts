import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commitIdentity, repoProblem } from '../scripts/ipad/deployIdentity.ts'

test('deploy commits use the GitHub no-reply address built from id and login', () => {
  assert.deepEqual(commitIdentity(1234567, 'someone'), { name: 'someone', email: '1234567+someone@users.noreply.github.com' })
  // gh api user --jq prints one value per line; stray whitespace is dropped
  assert.deepEqual(commitIdentity('42 ', ' a-b\n'), { name: 'a-b', email: '42+a-b@users.noreply.github.com' })
})

test('a broken id or login is refused instead of making a bad address', () => {
  assert.throws(() => commitIdentity('', 'someone'))
  assert.throws(() => commitIdentity('12x', 'someone'))
  assert.throws(() => commitIdentity(1, ''))
  assert.throws(() => commitIdentity(1, 'me@example.com'))
  assert.throws(() => commitIdentity(1, '-bad'))
})

test('the Pages repo must be named curlown, the build base', () => {
  assert.equal(repoProblem('someone/curlown'), null)
  assert.equal(repoProblem('<gh login>/curlown'), null)
  assert.match(repoProblem('someone/curlown-app') ?? '', /must be named "curlown"/)
  assert.match(repoProblem('someone/Curlown') ?? '', /must be named "curlown"/)
  assert.match(repoProblem('curlown') ?? '', /owner\/curlown/)
  assert.match(repoProblem('a/b/curlown') ?? '', /owner\/curlown/)
  assert.match(repoProblem('/curlown') ?? '', /owner\/curlown/)
})
