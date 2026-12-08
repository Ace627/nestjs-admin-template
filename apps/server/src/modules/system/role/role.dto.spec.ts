import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { CreateRoleDto } from './role.dto'

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload(payload: Record<string, unknown>) {
  const instance = plainToInstance(CreateRoleDto, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('CreateRoleDto 空字符串处理', () => {
  it('可选字段清空后传空串应视为未传并通过校验', async () => {
    const { instance, errors } = await validatePayload({ roleCode: 'role_test', roleName: '测试角色', status: '', remark: '' })
    expect(errors).toHaveLength(0)
    expect(instance.status).toBeUndefined()
    expect(instance.remark).toBeUndefined()
  })

  it('备注传空串不再触发长度下限校验', async () => {
    const { errors } = await validatePayload({ roleCode: 'role_test', roleName: '测试角色', remark: '' })
    expect(errors).toHaveLength(0)
  })

  it('有值时仍按原规则校验', async () => {
    const { errors } = await validatePayload({ roleCode: 'role_test', roleName: '测试角色', status: '9' })
    expect(errors.some((item) => item.property === 'status')).toBe(true)
  })
})
