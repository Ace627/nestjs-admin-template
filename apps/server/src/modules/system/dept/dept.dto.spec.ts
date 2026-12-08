import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { CreateDeptDto, QueryDeptDto, UpdateDeptDto } from './dept.dto'

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload<T extends object>(target: new () => T, payload: Record<string, unknown>) {
  const instance = plainToInstance(target, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('CreateDeptDto 空字符串处理', () => {
  it('可选字段清空后传空串应视为未传并通过校验', async () => {
    const { instance, errors } = await validatePayload(CreateDeptDto, { deptName: '部门A', leader: '', phone: '', email: '', parentId: '' })
    expect(errors).toHaveLength(0)
    expect(instance.leader).toBeUndefined()
    expect(instance.phone).toBeUndefined()
    expect(instance.email).toBeUndefined()
    expect(instance.parentId).toBeUndefined()
  })

  it('正常手机号、邮箱与负责人应通过校验', async () => {
    const { errors } = await validatePayload(CreateDeptDto, { deptName: '部门A', phone: '13800138000', email: 'admin@example.com', leader: '高俊宏' })
    expect(errors).toHaveLength(0)
  })

  it('部门名称传空串仍应报错', async () => {
    const { errors } = await validatePayload(CreateDeptDto, { deptName: '' })
    expect(errors.some((item) => item.property === 'deptName')).toBe(true)
  })
})

describe('UpdateDeptDto 空字符串处理', () => {
  it('更新时清空可选字段不应报长度错误', async () => {
    const { instance, errors } = await validatePayload(UpdateDeptDto, { id: 'dept-1', phone: '', leader: '', email: '' })
    expect(errors).toHaveLength(0)
    expect(instance.phone).toBeUndefined()
  })
})

describe('QueryDeptDto 空字符串处理', () => {
  it('查询条件传空串应视为未传，不触发取值范围校验', async () => {
    const { instance, errors } = await validatePayload(QueryDeptDto, { pageNo: 1, pageSize: 10, status: '', deptName: '' })
    expect(errors).toHaveLength(0)
    expect(instance.status).toBeUndefined()
    expect(instance.deptName).toBeUndefined()
  })
})
