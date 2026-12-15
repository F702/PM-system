export const SESSION_TTL_MS = 1000 * 60 * 60 * 12
export const REMEMBERED_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7

export function sessionTtlMs(remember: boolean) {
  return remember ? REMEMBERED_SESSION_TTL_MS : SESSION_TTL_MS
}
