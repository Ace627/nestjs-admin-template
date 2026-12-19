import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { UpdateDictDataSortItemDto } from './dict.dto'

describe('UpdateDictDataSortItemDto 校验', () => {
  it('字符串数字应转换为整数', async () => {
    const instance = plainToInstance(UpdateDictDataSortItemDto, { id: 'dict-data-test', dictSort: '3' })
    const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
    expect(errors).toHaveLength(0)
    expect(instance.dictSort).toBe(3)
  })

  it('缺失 id 或非整数排序应报错', async () => {
    const instance = plainToInstance(UpdateDictDataSortItemDto, { id: '', dictSort: '1.5' })
    const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
    expect(errors.some((item) => item.property === 'id')).toBe(true)
    expect(errors.some((item) => item.property === 'dictSort')).toBe(true)
  })
})
