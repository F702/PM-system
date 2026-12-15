import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { FinanceDto, LoginDto, ProfileDto, ProjectDto, RegisterDto, ServiceDto } from './auth.dto'

describe('public input validation', () => {
  it('rejects weak registration credentials', async () => {
    const input = Object.assign(new RegisterDto(), { username: 'a', password: 'short' })
    expect(await validate(input)).not.toHaveLength(0)
  })
  it('accepts a complete project payload', async () => {
    const service = Object.assign(new ServiceDto(), { serviceType: 'BIDDING', stage: '准备', ownerId: '11111111-1111-1111-1111-111111111111' })
    const project = Object.assign(new ProjectDto(), { name: '项目', clientId: '22222222-2222-2222-2222-222222222222', ownerId: '11111111-1111-1111-1111-111111111111', status: 'ACTIVE', businessYear: 2026, services: [service] })
    expect(await validate(project)).toHaveLength(0)
  })
  it('accepts blank optional fields from the finance record form', async () => {
    const input = plainToInstance(FinanceDto, {
      projectId: '11111111-1111-1111-1111-111111111111',
      contractId: '',
      contractNo: 'HT-2026-001',
      invoiceNo: '',
      amount: '100.50',
      signedDate: '',
      expectedPaymentDate: '',
      invoiceDate: '',
      paymentDate: '',
      note: ''
    })
    expect(await validate(input)).toHaveLength(0)
    expect(input.contractId).toBeUndefined()
    expect(input.invoiceNo).toBeUndefined()
    expect(input.signedDate).toBeUndefined()
    expect(input.expectedPaymentDate).toBeUndefined()
    expect(input.invoiceDate).toBeUndefined()
    expect(input.paymentDate).toBeUndefined()
    expect(input.note).toBeUndefined()
  })
  it('accepts the remember flag on login and rejects non-boolean values', async () => {
    expect(await validate(Object.assign(new LoginDto(), { username: 'alice', password: 'correct-password', remember: true }))).toHaveLength(0)
    expect(await validate(Object.assign(new LoginDto(), { username: 'alice', password: 'correct-password' }))).toHaveLength(0)
    expect(await validate(Object.assign(new LoginDto(), { username: 'alice', password: 'correct-password', remember: 'true' }))).not.toHaveLength(0)
  })
  it('validates nickname and inline avatar updates', async () => {
    const valid = plainToInstance(ProfileDto, { nickname: '  爱丽丝  ', avatar: 'data:image/png;base64,iVBORw0KGgo=' })
    expect(await validate(valid)).toHaveLength(0)
    expect(valid.nickname).toBe('爱丽丝')
    expect(await validate(Object.assign(new ProfileDto(), { nickname: '' }))).not.toHaveLength(0)
    expect(await validate(Object.assign(new ProfileDto(), { avatar: 'data:image/svg+xml;base64,PHN2Zz4=' }))).not.toHaveLength(0)
    expect(await validate(Object.assign(new ProfileDto(), { avatar: null }))).toHaveLength(0)
  })
})
