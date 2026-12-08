import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { CreateFolderDto, RegisterFileDto } from './file.dto'

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload<T extends object>(target: new () => T, payload: Record<string, unknown>) {
  const instance = plainToInstance(target, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('CreateFolderDto 空字符串处理', () => {
  it('父目录传空串应视为未传并走根节点默认值', async () => {
    const { instance, errors } = await validatePayload(CreateFolderDto, { fileName: '新目录', parentId: '' })
    expect(errors).toHaveLength(0)
    expect(instance.parentId).toBeUndefined()
  })
})

describe('RegisterFileDto 空字符串处理', () => {
  it('父目录与 MIME 传空串应视为未传', async () => {
    const payload = { fileHash: 'a'.repeat(64), fileName: 'a.png', fileSize: 1024, parentId: '', mimeType: '' }
    const { instance, errors } = await validatePayload(RegisterFileDto, payload)
    expect(errors).toHaveLength(0)
    expect(instance.parentId).toBeUndefined()
    expect(instance.mimeType).toBeUndefined()
  })

  it('文件哈希长度不足仍应报错', async () => {
    const { errors } = await validatePayload(RegisterFileDto, { fileHash: 'abc', fileName: 'a.png', fileSize: 1024 })
    expect(errors.some((item) => item.property === 'fileHash')).toBe(true)
  })
})
