// Pure helpers for scripts/ipad/deploy.ts (kept apart so tests can import them without running a deploy).

/** The build is served from /curlown/ (vite.ipad.config.ts `base`), so the Pages repo must be named exactly this. */
export const PAGES_REPO_NAME = 'curlown'

/**
 * The identity deploy commits are made with: the GitHub account's no-reply address, never the local git identity
 * (which may be a personal address and the Pages repo is public). `id` and `login` come from `gh api user`.
 */
export function commitIdentity(id: number | string, login: string): { name: string; email: string } {
  const n = String(id).trim()
  const l = login.trim()
  if (!/^\d+$/.test(n)) throw new Error(`GitHub user id is not a number: ${JSON.stringify(id)}`)
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(l)) throw new Error(`not a GitHub login: ${JSON.stringify(login)}`)
  return { name: l, email: `${n}+${l}@users.noreply.github.com` }
}

/** Why `repo` ("owner/name") cannot take the build, or null when it can. */
export function repoProblem(repo: string): string | null {
  const parts = repo.split('/')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return `IPAD_PAGES_REPO must look like "owner/${PAGES_REPO_NAME}", got "${repo}".`
  if (parts[1] !== PAGES_REPO_NAME)
    return `The Pages repo must be named "${PAGES_REPO_NAME}" (the build's base is /${PAGES_REPO_NAME}/), got "${repo}". Anything else serves a blank app.`
  return null
}
