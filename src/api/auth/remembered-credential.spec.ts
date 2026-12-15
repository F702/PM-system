import { afterEach, describe, expect, it } from 'vitest'
import { openRememberedCredential, sealRememberedCredential } from './remembered-credential'

const previousSecret = process.env.SESSION_SECRET

afterEach(() => {
  if (previousSecret === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = previousSecret
})

describe('remembered login credential', () => {
  it('round-trips the username and password', () => {
    process.env.SESSION_SECRET = 'test-secret-one'
    const credential = { username: 'alice', password: 'Correct#Password!23', expiresAt: 2_000_000_000_000 }
    const sealed = sealRememberedCredential(credential)
    expect(sealed).not.toContain(credential.password)
    expect(sealed).not.toContain(credential.username)
    expect(openRememberedCredential(sealed, 1_000_000_000_000)).toEqual(credential)
  })

  it('rejects tampered, malformed and expired values', () => {
    process.env.SESSION_SECRET = 'test-secret-one'
    const sealed = sealRememberedCredential({ username: 'alice', password: 'Correct#Password!23', expiresAt: 2_000_000_000_000 })
    expect(openRememberedCredential(`${sealed}x`, 1_000_000_000_000)).toBeNull()
    expect(openRememberedCredential('not-a-cookie', 1_000_000_000_000)).toBeNull()
    expect(openRememberedCredential(sealed, 2_000_000_000_001)).toBeNull()
  })

  it('rejects values encrypted with another server secret', () => {
    process.env.SESSION_SECRET = 'test-secret-one'
    const sealed = sealRememberedCredential({ username: 'alice', password: 'Correct#Password!23', expiresAt: 2_000_000_000_000 })
    process.env.SESSION_SECRET = 'test-secret-two'
    expect(openRememberedCredential(sealed, 1_000_000_000_000)).toBeNull()
  })
})
