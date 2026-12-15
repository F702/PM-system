import { UserRole } from '@prisma/client'
import argon2 from 'argon2'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { AuthService } from './auth.service'
import { openRememberedCredential } from './remembered-credential'
import { REMEMBERED_SESSION_TTL_MS } from './session'

const password = 'Correct#Password!23'
let user: any

beforeAll(async () => {
  user = {
    id: '11111111-1111-1111-1111-111111111111',
    username: 'alice',
    role: UserRole.USER,
    passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    disabledAt: null,
    lockedUntil: null,
    failedAttempts: 0
  }
})

function prismaMock() {
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue(user),
      update: vi.fn().mockResolvedValue({})
    },
    session: {
      create: vi.fn().mockResolvedValue({}),
      deleteMany: vi.fn().mockResolvedValue({})
    },
    auditEvent: { create: vi.fn().mockResolvedValue({}) }
  }
}

function responseMock() {
  return { cookie: vi.fn(), clearCookie: vi.fn() } as any
}

describe('remembered login lifecycle', () => {
  it('stores the encrypted credential for seven days when remember is checked', async () => {
    const prisma = prismaMock()
    const service = new AuthService(prisma as any, { get: async () => ({ nickname: 'alice', avatar: null }) } as any)
    const res = responseMock()
    await service.login('alice', password, { ip: '127.0.0.1' } as any, res, true)
    const rememberedCall = res.cookie.mock.calls.find(([name]: [string]) => name === 'pm_remembered_login')
    expect(rememberedCall).toBeTruthy()
    expect(rememberedCall?.[2]).toMatchObject({ httpOnly: true, sameSite: 'strict', path: '/api/v1/auth', maxAge: REMEMBERED_SESSION_TTL_MS })
    const credential = openRememberedCredential(rememberedCall[1])
    expect(credential?.username).toBe('alice')
    expect(credential?.password).toBe(password)
  })

  it('clears the remembered credential when remember is unchecked', async () => {
    const prisma = prismaMock()
    const service = new AuthService(prisma as any, { get: async () => ({ nickname: 'alice', avatar: null }) } as any)
    const res = responseMock()
    await service.login('alice', password, { ip: '127.0.0.1' } as any, res, false)
    expect(res.clearCookie).toHaveBeenCalledWith('pm_remembered_login', expect.objectContaining({ path: '/api/v1/auth' }))
  })

  it('keeps the remembered credential on logout so the next login can be filled', async () => {
    const prisma = prismaMock()
    const service = new AuthService(prisma as any, {} as any)
    const res = responseMock()
    await service.logout({ cookies: { pm_session: 'x'.repeat(40) } } as any, res)
    const cleared = res.clearCookie.mock.calls.map(([name]: [string]) => name)
    expect(cleared).toEqual(['pm_session'])
  })

  it('clears the remembered credential when the password changes', async () => {
    const prisma = {
      ...prismaMock(),
      $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations))
    }
    const service = new AuthService(prisma as any, {} as any)
    const res = responseMock()
    await service.changePassword(user as any, 'New#Password!456', { ip: '127.0.0.1' } as any, res)
    expect(res.clearCookie).toHaveBeenCalledWith('pm_remembered_login', expect.objectContaining({ path: '/api/v1/auth' }))
  })
})
