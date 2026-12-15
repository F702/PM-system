import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

export type RememberedCredential = { username: string; password: string; expiresAt: number }

const FORMAT = 'v1'
const AAD = Buffer.from('pm-remembered-login:v1')

function credentialKey() {
  return createHash('sha256')
    .update(`pm-remembered-login:${process.env.SESSION_SECRET || 'development-only-session-secret'}`)
    .digest()
}

export function sealRememberedCredential(credential: RememberedCredential): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', credentialKey(), iv)
  cipher.setAAD(AAD)
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify({ username: credential.username, password: credential.password, expiresAt: credential.expiresAt }), 'utf8'),
    cipher.final()
  ])
  return [FORMAT, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.')
}

export function openRememberedCredential(value: string, now = Date.now()): RememberedCredential | null {
  try {
    const [format, ivText, tagText, dataText] = value.split('.')
    if (format !== FORMAT || !ivText || !tagText || !dataText) return null
    const decipher = createDecipheriv('aes-256-gcm', credentialKey(), Buffer.from(ivText, 'base64url'))
    decipher.setAAD(AAD)
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'))
    const plain = Buffer.concat([decipher.update(Buffer.from(dataText, 'base64url')), decipher.final()]).toString('utf8')
    const payload = JSON.parse(plain) as Partial<RememberedCredential>
    if (typeof payload.username !== 'string' || !payload.username || payload.username.length > 64) return null
    if (typeof payload.password !== 'string' || !payload.password || payload.password.length > 128) return null
    if (typeof payload.expiresAt !== 'number' || !Number.isFinite(payload.expiresAt) || payload.expiresAt <= now) return null
    return { username: payload.username, password: payload.password, expiresAt: payload.expiresAt }
  } catch {
    return null
  }
}
