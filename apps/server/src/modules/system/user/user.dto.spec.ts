import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { CreateUserDto, UpdateProfileDto } from './user.dto'

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload<T extends object>(target: new () => T, payload: Record<string, unknown>) {
  const instance = plainToInstance(target, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('CreateUserDto 空字符串处理', () => {
  it('可选字段清空后传空串应视为未传并通过校验', async () => {
    const payload = { username: 'testuser', password: '123456', roleIds: ['role-1'], deptId: 'dept-1', nickname: '', realname: '', status: '', email: '', phone: '', gender: '', remark: '' }
    const { instance, errors } = await validatePayload(CreateUserDto, payload)
    expect(errors).toHaveLength(0)
    expect(instance.nickname).toBeUndefined()
    expect(instance.phone).toBeUndefined()
    expect(instance.remark).toBeUndefined()
  })
})

describe('UpdateProfileDto 空字符串处理', () => {
  it('清空头像等可选字段不应报格式错误', async () => {
    const { instance, errors } = await validatePayload(UpdateProfileDto, { nickname: '', phone: '', email: '', gender: '', avatar: '' })
    expect(errors).toHaveLength(0)
    expect(instance.avatar).toBeUndefined()
  })

  it('头像传非法值仍应报错', async () => {
    const { errors } = await validatePayload(UpdateProfileDto, { avatar: 'http://example.com/a.png' })
    expect(errors.some((item) => item.property === 'avatar')).toBe(true)
  })
})
