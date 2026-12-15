import { BadRequestException } from '@nestjs/common'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isValidAvatar, PRODUCTION_PROFILE_DIR, ProfileService } from './profile.service'

const userId = '11111111-1111-1111-1111-111111111111'
const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lSMnWQAAAABJRU5ErkJggg=='

describe('ProfileService', () => {
  let directory = ''
  const previous = process.env.PROFILE_DATA_DIR

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'pm-profile-'))
    process.env.PROFILE_DATA_DIR = directory
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
    if (previous === undefined) delete process.env.PROFILE_DATA_DIR
    else process.env.PROFILE_DATA_DIR = previous
  })

  it('falls back to the username and default avatar before a profile is saved', async () => {
    const service = new ProfileService()
    expect(await service.get(userId, 'alice')).toEqual({ nickname: 'alice', avatar: null })
  })

  it('persists nickname and avatar updates and supports partial updates', async () => {
    const service = new ProfileService()
    expect(await service.update(userId, 'alice', { nickname: '  爱丽丝  ', avatar })).toEqual({ nickname: '爱丽丝', avatar })
    expect(await service.get(userId, 'alice')).toEqual({ nickname: '爱丽丝', avatar })
    expect(await service.update(userId, 'alice', { nickname: 'Alice' })).toEqual({ nickname: 'Alice', avatar })
    expect(await service.update(userId, 'alice', { avatar: null })).toEqual({ nickname: 'Alice', avatar: null })
    const stored = JSON.parse(await readFile(join(directory, `${userId}.json`), 'utf8'))
    expect(stored).toMatchObject({ nickname: 'Alice', avatar: null })
  })

  it('keeps profiles isolated per user', async () => {
    const service = new ProfileService()
    const otherId = '22222222-2222-2222-2222-222222222222'
    await service.update(userId, 'alice', { nickname: 'Alice' })
    await service.update(otherId, 'bob', { nickname: 'Bob' })
    expect(await service.get(userId, 'alice')).toEqual({ nickname: 'Alice', avatar: null })
    expect(await service.get(otherId, 'bob')).toEqual({ nickname: 'Bob', avatar: null })
  })

  it('rejects empty nicknames and unsupported avatar data', async () => {
    const service = new ProfileService()
    await expect(service.update(userId, 'alice', { nickname: '   ' })).rejects.toBeInstanceOf(BadRequestException)
    await expect(service.update(userId, 'alice', { avatar: 'data:image/svg+xml;base64,PHN2Zz4=' })).rejects.toBeInstanceOf(BadRequestException)
    await expect(service.update(userId, 'alice', { avatar: 'javascript:alert(1)' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('accepts only supported inline image formats', () => {
    expect(isValidAvatar(avatar)).toBe(true)
    expect(isValidAvatar('data:image/jpeg;base64,/9j/4AAQ')).toBe(true)
    expect(isValidAvatar('data:image/gif;base64,R0lGODlhAQAB')).toBe(false)
    expect(isValidAvatar(null)).toBe(false)
  })

  it('points production profile files at the shared writable directory', () => {
    expect(PRODUCTION_PROFILE_DIR).toBe('/opt/project-manager/shared/profiles')
  })
})
