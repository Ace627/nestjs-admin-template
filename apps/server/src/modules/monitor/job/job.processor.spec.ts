import type { Job } from 'bullmq'
import type { ModuleRef } from '@nestjs/core'
import type { JobLogEntity } from '@/common'
import type { JobService } from './job.service'
import { describe, expect, it, vi } from 'vitest'
import { JobProcessor } from './job.processor'

/** 构造被测处理器：服务发现与依赖获取全部打桩，被调方法按用例返回不同结果 */
function createProcessor(methodResult: unknown) {
  const jobLogs: JobLogEntity[] = []
  const taskInstance = { cleanExpiredLogs: vi.fn(() => Promise.resolve(methodResult)) }
  class LogService {}
  const jobService = {
    serviceMap: new Map([['LogService', LogService]]),
    analysisInvokeTarget: vi.fn(() => Promise.resolve({ serviceName: 'LogService', funName: 'cleanExpiredLogs', argumentsArray: [] })),
    createJobLog: vi.fn((jobLog: JobLogEntity) => {
      jobLogs.push(jobLog)
    }),
  }
  const moduleRef = { get: vi.fn(() => taskInstance) }
  const processor = new JobProcessor(moduleRef as unknown as ModuleRef, jobService as unknown as JobService)
  return { processor, jobLogs }
}

/** 构造 Bull 任务桩：concurrent '1' 允许并发、'0' 禁止并发，returnvalue 由 process 的返回值决定 */
function createJob(returnvalue: unknown, concurrent = '0') {
  return {
    data: { id: 'job-1', jobName: '日志清理', jobGroup: 'DEFAULT', invokeTarget: 'LogService.cleanExpiredLogs()', concurrent },
    token: 'token-1',
    returnvalue,
    moveToFailed: vi.fn(),
  } as unknown as Job<never>
}

describe('JobProcessor 调度日志信息', () => {
  it('禁止并发：process 返回任务方法的真实返回值', async () => {
    const { processor } = createProcessor('清理成功：操作日志 12 条、登录日志 3 条、调度日志 0 条')

    await expect(processor.process(createJob(undefined))).resolves.toBe('清理成功：操作日志 12 条、登录日志 3 条、调度日志 0 条')
  })

  it('允许并发：process 不返回结果，日志信息无法记录真实返回值', async () => {
    const { processor } = createProcessor('清理成功')

    await expect(processor.process(createJob(undefined, '1'))).resolves.toBeUndefined()
  })

  it('onCompleted：方法返回字符串时记入日志信息', async () => {
    const { processor, jobLogs } = createProcessor('清理成功：操作日志 12 条、登录日志 3 条、调度日志 0 条')

    await processor.onCompleted(createJob('清理成功：操作日志 12 条、登录日志 3 条、调度日志 0 条'))

    expect(jobLogs).toHaveLength(1)
    expect(jobLogs[0].jobMessage).toBe('清理成功：操作日志 12 条、登录日志 3 条、调度日志 0 条')
  })

  it('onCompleted：返回值为空时兜底「执行成功」', async () => {
    const { processor, jobLogs } = createProcessor(undefined)

    await processor.onCompleted(createJob(undefined))

    expect(jobLogs[0].jobMessage).toBe('执行成功')
  })

  it('onCompleted：返回非字符串（对象）时兜底「执行成功」', async () => {
    const { processor, jobLogs } = createProcessor({ total: 10 })

    await processor.onCompleted(createJob({ total: 10 }))

    expect(jobLogs[0].jobMessage).toBe('执行成功')
  })

  it('onCompleted：纯空白字符串视同无返回值，兜底「执行成功」', async () => {
    const { processor, jobLogs } = createProcessor('   ')

    await processor.onCompleted(createJob('   '))

    expect(jobLogs[0].jobMessage).toBe('执行成功')
  })

  it('onCompleted：超长返回值截断到 500 字符，避免超出日志字段长度', async () => {
    const { processor, jobLogs } = createProcessor('长'.repeat(600))

    await processor.onCompleted(createJob('长'.repeat(600)))

    expect(jobLogs[0].jobMessage).toHaveLength(500)
  })
})
