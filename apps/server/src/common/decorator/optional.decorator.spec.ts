import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { IsOptionalCustom } from './optional.decorator'
import { IsString, Length, Matches } from 'class-validator'

class SampleDto {
  @IsOptionalCustom()
  @IsString()
  @Length(1, 11, { message: '联系电话长度须在 1~11 之间' })
  phone: string

  @IsOptionalCustom()
  @Matches(/^[01]$/, { message: '状态取值仅限 0 或 1' })
  status: string
}

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload(payload: Record<string, unknown>) {
  const instance = plainToInstance(SampleDto, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('IsOptionalCustom', () => {
  it('空串应归一为 undefined 并通过全部校验', async () => {
    const { instance, errors } = await validatePayload({ phone: '', status: '' })
    expect(errors).toHaveLength(0)
    expect(instance.phone).toBeUndefined()
    expect(instance.status).toBeUndefined()
  })

  it('不传字段时应跳过校验', async () => {
    const { errors } = await validatePayload({})
    expect(errors).toHaveLength(0)
  })

  it('传 null 时应跳过校验', async () => {
    const { instance, errors } = await validatePayload({ phone: null })
    expect(errors).toHaveLength(0)
    expect(instance.phone).toBeNull()
  })

  it('有值时仍按原规则校验', async () => {
    const { instance, errors } = await validatePayload({ phone: '13800138000', status: '1' })
    expect(errors).toHaveLength(0)
    expect(instance.phone).toBe('13800138000')
  })

  it('有值但不合法时仍应报错', async () => {
    const { errors } = await validatePayload({ phone: '138001380001', status: '9' })
    const properties = errors.map((item) => item.property)
    expect(properties).toContain('phone')
    expect(properties).toContain('status')
  })
})
