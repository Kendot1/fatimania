export function isSafeBrowserAuthConfig(
  url: string | undefined,
  key: string | undefined,
): boolean {
  if (!url || !key?.trim() || key.startsWith('sb_secret_')) return false
  try {
    const parsedUrl = new URL(url)
    if (
      parsedUrl.protocol !== 'https:' &&
      parsedUrl.hostname !== '127.0.0.1' &&
      parsedUrl.hostname !== 'localhost'
    )
      return false
    if (/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key)) return true
    if (key.startsWith('sb_') || key.split('.').length !== 3) return false
    const encodedClaims = key.split('.')[1]
    if (!encodedClaims) return false
    const normalized = encodedClaims.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
    const claims = JSON.parse(atob(padded)) as { role?: unknown }
    return claims.role === 'anon'
  } catch {
    return false
  }
}

const privilegedBrowserKey =
  /(?:SERVICE_ROLE|SECRET|PRIVATE|ACCESS_TOKEN|DATABASE_URL)/i

export function isSafeBrowserAuthConfigTemplate(source: string): boolean {
  for (const line of source.split(/\r?\n/)) {
    const entry = line.trim()
    if (!entry || entry.startsWith('#')) continue
    const match = /^VITE_[A-Z0-9_]+\s*=(.*)$/.exec(entry)
    if (!match) continue
    const value = match[1]?.trim()
    if (
      value &&
      (privilegedBrowserKey.test(entry.split('=')[0]) ||
        !/^<[^<>]+>$/.test(value))
    )
      return false
  }
  return true
}

export function containsPrivilegedBrowserEnv(source: string): boolean {
  return source.split(/\r?\n/).some((line) => {
    const entry = line.trim()
    return (
      !entry.startsWith('#') &&
      privilegedBrowserKey.test(entry.split('=')[0] ?? '') &&
      entry.includes('=') &&
      Boolean(entry.slice(entry.indexOf('=') + 1).trim())
    )
  })
}
