import { BadRequestException, Injectable } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export type ProfileView = { nickname: string; avatar: string | null }
export type ProfileUpdate = { nickname?: string; avatar?: string | null }
type StoredProfile = ProfileView & { updatedAt: string }

export const AVATAR_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
export const PRODUCTION_PROFILE_DIR = '/opt/project-manager/shared/profiles'
const AVATAR_MAX_LENGTH = 700_000

export function isValidAvatar(value: unknown): value is string {
  return typeof value === 'string' && value.length <= AVATAR_MAX_LENGTH && AVATAR_PATTERN.test(value)
}

function profileDirectory() {
  if (process.env.PROFILE_DATA_DIR) return resolve(process.env.PROFILE_DATA_DIR)
  return process.env.NODE_ENV === 'production'
    ? PRODUCTION_PROFILE_DIR
    : resolve(process.cwd(), 'data', 'profiles')
}

@Injectable()
export class ProfileService {
  private readonly directory = profileDirectory()

  private fileFor(userId: string) {
    if (!/^[a-f0-9-]{36}$/i.test(userId)) throw new BadRequestException('用户标识无效')
    return join(this.directory, `${userId}.json`)
  }

  private defaults(username: string): ProfileView {
    return { nickname: username, avatar: null }
  }

  async get(userId: string, username: string): Promise<ProfileView> {
    const file = this.fileFor(userId)
    try {
      const raw = await readFile(file, 'utf8')
      const stored = JSON.parse(raw) as Partial<StoredProfile>
      const nickname = typeof stored.nickname === 'string' && stored.nickname.trim() ? stored.nickname.trim() : username
      const avatar = isValidAvatar(stored.avatar) ? stored.avatar : null
      return { nickname, avatar }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return this.defaults(username)
      throw error
    }
  }

  async update(userId: string, username: string, input: ProfileUpdate): Promise<ProfileView> {
    const file = this.fileFor(userId)
    const current = await this.get(userId, username)
    const nickname = input.nickname === undefined ? current.nickname : input.nickname.trim()
    if (!nickname) throw new BadRequestException('昵称不能为空')
    if (nickname.length > 32) throw new BadRequestException('昵称不能超过 32 个字符')
    const avatar = input.avatar === undefined ? current.avatar : input.avatar
    if (avatar !== null && !isValidAvatar(avatar)) throw new BadRequestException('头像仅支持 PNG、JPG 或 WebP 图片')
    const stored: StoredProfile = { nickname, avatar, updatedAt: new Date().toISOString() }
    await mkdir(this.directory, { recursive: true, mode: 0o700 })
    const temporary = join(this.directory, `.${userId}-${randomUUID()}.tmp`)
    try {
      await writeFile(temporary, JSON.stringify(stored), { encoding: 'utf8', mode: 0o600 })
      await rename(temporary, file)
    } finally {
      await rm(temporary, { force: true })
    }
    return { nickname, avatar }
  }
}
