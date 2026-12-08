import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { CreateConfigDto } from './config.dto'

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload(payload: Record<string, unknown>) {
  const instance = plainToInstance(CreateConfigDto, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('CreateConfigDto 空字符串处理', () => {
  it('可选字段清空后传空串应视为未传并通过校验', async () => {
    const { instance, errors } = await validatePayload({ configName: '测试参数', configKey: 'test.key', configValue: '1', configType: '', remark: '' })
    expect(errors).toHaveLength(0)
    expect(instance.configType).toBeUndefined()
    expect(instance.remark).toBeUndefined()
  })

  it('有值时仍按原规则校验', async () => {
    const { errors } = await validatePayload({ configName: '测试参数', configKey: 'test.key', configValue: '1', configType: 'X' })
    expect(errors.some((item) => item.property === 'configType')).toBe(true)
  })
})
