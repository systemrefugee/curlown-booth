// Publish dist-ipad/ to a public GitHub Pages repo (built files only).
//   npm run ipad:deploy -- --dry-run     print the steps and the file list, touch nothing
//   npm run ipad:deploy -- --create      also create the repo if it is missing
// Repo: IPAD_PAGES_REPO ("owner/curlown"), default "<gh api user .login>/curlown". The name must be curlown (the build's
// base is /curlown/); anything else exits 2. Commits use the gh account's no-reply address, never the local git identity.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { commitIdentity, repoProblem } from './deployIdentity.ts'

const argv0 = process.argv.slice(2)
const unknown = argv0.filter((a) => a !== '--dry-run' && a !== '--create')
if (unknown.length) {
  console.error(`Unknown argument: ${unknown.join(' ')}\nUsage: ipad:deploy [--dry-run] [--create]`)
  process.exit(2)
}
const args = new Set(argv0)
const dry = args.has('--dry-run')
const create = args.has('--create')
const root = path.resolve(import.meta.dirname, '../..')
const dist = path.join(root, 'dist-ipad')

const run = (cmd: string, argv: string[], cwd = root, env?: NodeJS.ProcessEnv) =>
  execFileSync(cmd, argv, { cwd, stdio: 'inherit', ...(env ? { env: { ...process.env, ...env } } : {}) })
const out = (cmd: string, argv: string[], cwd = root) =>
  execFileSync(cmd, argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const tryOut = (cmd: string, argv: string[], cwd = root) => {
  try {
    return out(cmd, argv, cwd)
  } catch {
    return null
  }
}
const step = (n: number, text: string) => console.log(`\n[${n}/5] ${text}`)

function listFiles(dir: string, base = dir): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    if (e.name.startsWith('.')) return []
    return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join('/')]
  })
}

// The gh account: its login names the default repo, and its id and login make the commit identity (its no-reply
// address). The local git identity (user.name / user.email) is never read, printed or used.
const ghUser = (dry ? tryOut : out)('gh', ['api', 'user', '--jq', '.id, .login'])?.split('\n') ?? null
const who = ghUser && ghUser.length === 2 ? commitIdentity(ghUser[0], ghUser[1]) : null
if (!dry && !who) throw new Error('gh api user did not return an id and a login. Run gh auth login.')

const envRepo = process.env.IPAD_PAGES_REPO
const repo = envRepo ?? `${who?.name ?? '<gh login>'}/curlown`
const problem = repoProblem(repo)
if (problem) {
  console.error(problem)
  process.exit(2)
}
const [owner, name] = repo.split('/')
const url = `https://${owner}.github.io/${name}/`

step(1, 'npm run ipad:build')
if (dry) console.log('  (dry run: not building)')
else run('npm', ['run', 'ipad:build'])

step(2, `shallow-clone ${repo} into a temp dir${create ? ' (create it with gh if missing)' : ''}`)
const tmp = dry ? '<temp dir>' : fs.mkdtempSync(path.join(os.tmpdir(), 'curlown-pages-'))
if (!dry) {
  let missing = false
  try {
    out('gh', ['repo', 'view', repo, '--json', 'name'])
  } catch (e) {
    const msg = String((e as { stderr?: unknown }).stderr ?? e)
    if (!/could not resolve to a repository|not found|404/i.test(msg)) throw new Error(`gh repo view failed: ${msg}`)
    missing = true
  }
  if (missing) {
    if (!create) throw new Error(`${repo} does not exist. Re-run with --create.`)
    run('gh', ['repo', 'create', repo, '--public'])
  }
  const empty = tryOut('git', ['ls-remote', '--heads', `https://github.com/${repo}.git`, 'main']) === ''
  if (empty) run('git', ['init', '-b', 'main', tmp]), run('git', ['remote', 'add', 'origin', `https://github.com/${repo}.git`], tmp)
  else run('gh', ['repo', 'clone', repo, tmp, '--', '--depth', '1', '--branch', 'main'])
}

step(3, 'replace the tree with dist-ipad/ plus .nojekyll, commit, push')
const version = dry ? '<version>' : (fs.readFileSync(path.join(dist, 'sw.js'), 'utf8').match(/curlown-([a-z0-9]+)/)?.[1] ?? 'unknown')
const files = fs.existsSync(dist) ? [...listFiles(dist), '.nojekyll'].sort() : null
if (dry) {
  if (files) {
    console.log(`  dist-ipad/ has ${files.length - 1} files (+ .nojekyll):`)
    for (const f of files) console.log(`    ${f}`)
  } else console.log('  dist-ipad/ does not exist yet; the build in step 1 would create it.')
  console.log('  commit message: Deploy <version>')
  console.log(`  commit as: ${who ? `${who.name} <${who.email}>` : '<login> <<id>+<login>@users.noreply.github.com> (gh api user failed)'}`)
} else {
  for (const e of fs.readdirSync(tmp)) if (e !== '.git') fs.rmSync(path.join(tmp, e), { recursive: true, force: true })
  fs.cpSync(dist, tmp, { recursive: true, filter: (src) => !path.basename(src).startsWith('.') })
  fs.writeFileSync(path.join(tmp, '.nojekyll'), '')
  run('git', ['add', '-A'], tmp)
  if (tryOut('git', ['status', '--porcelain'], tmp) === '') console.log('  nothing changed; nothing to push.')
  else {
    // The no-reply identity, set both ways: -c for git's config and the env for anything (a GIT_AUTHOR_EMAIL) that would win over it.
    const id = who!
    console.log(`  commit as: ${id.name} <${id.email}>`)
    run('git', ['-c', `user.name=${id.name}`, '-c', `user.email=${id.email}`, 'commit', '-m', `Deploy ${version}`], tmp, {
      GIT_AUTHOR_NAME: id.name,
      GIT_AUTHOR_EMAIL: id.email,
      GIT_COMMITTER_NAME: id.name,
      GIT_COMMITTER_EMAIL: id.email,
    })
    // Push with gh's own login for this one command (an https remote would otherwise use whatever the keychain holds,
    // which may be a stale token). The empty helper clears inherited helpers; nothing global is changed.
    run('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', '-u', 'origin', 'main'], tmp)
  }
}

step(4, 'enable GitHub Pages from main / (if it is not on)')
if (!dry) {
  if (tryOut('gh', ['api', `repos/${repo}/pages`]) === null) {
    run('gh', ['api', '-X', 'POST', `repos/${repo}/pages`, '-f', 'source[branch]=main', '-f', 'source[path]=/'])
  } else console.log('  already on.')
}

step(5, 'URL')
console.log(`  ${url}`)
if (dry) console.log('\n--dry-run: nothing was built, cloned, created or pushed.')
