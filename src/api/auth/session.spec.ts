import { describe, expect, it } from 'vitest'
import { REMEMBERED_SESSION_TTL_MS, SESSION_TTL_MS, sessionTtlMs } from './session'

describe('session lifetime', () => {
  it('uses the normal session lifetime when remember is off', () => {
    expect(sessionTtlMs(false)).toBe(SESSION_TTL_MS)
    expect(SESSION_TTL_MS).toBe(12 * 60 * 60 * 1000)
  })

  it('keeps a remembered login for seven days', () => {
    expect(sessionTtlMs(true)).toBe(REMEMBERED_SESSION_TTL_MS)
    expect(REMEMBERED_SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000)
  })
})
