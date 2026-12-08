import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { CreateJobDto } from './job.dto'

/** 模拟全局 ValidationPipe（transform: true, whitelist: true, stopAtFirstError: true） */
async function validatePayload(payload: Record<string, unknown>) {
  const instance = plainToInstance(CreateJobDto, payload)
  const errors = await validate(instance, { whitelist: true, stopAtFirstError: true })
  return { instance, errors }
}

describe('CreateJobDto 空字符串处理', () => {
  it('可选字段清空后传空串应视为未传并通过校验', async () => {
    const payload = { jobName: '测试任务', invokeTarget: 'LogService.cleanExpiredLogs()', cronExpression: '0 0 0 * * *', jobGroup: '', misfirePolicy: '', concurrent: '', status: '', remark: '' }
    const { instance, errors } = await validatePayload(payload)
    expect(errors).toHaveLength(0)
    expect(instance.jobGroup).toBeUndefined()
    expect(instance.remark).toBeUndefined()
  })

  it('必填项为空串仍应报错', async () => {
    const { errors } = await validatePayload({ jobName: '', invokeTarget: 'LogService.cleanExpiredLogs()', cronExpression: '0 0 0 * * *' })
    expect(errors.some((item) => item.property === 'jobName')).toBe(true)
  })
})
