import { Job } from 'bullmq'
import { formatTime } from '@/utils'
import { Logger } from '@nestjs/common'
import { ModuleRef } from '@nestjs/core'
import { JobService } from './job.service'
import { Processor, OnWorkerEvent, WorkerHost } from '@nestjs/bullmq'
import { BullConstant, BusinessException, CommonConstant, JobEntity, JobLogEntity } from '@/common'

@Processor(BullConstant.QUEUE_NAME)
export class JobProcessor extends WorkerHost {
  private readonly logger = new Logger(JobProcessor.name)

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly jobService: JobService,
  ) {
    super()
  }

  /** 执行任务并把方法返回值作为执行信息（返回值由 BullMQ 存入 job.returnvalue），调度日志统一由 onCompleted/onFailed 记录 */
  public async process(job: Job<JobEntity>) {
    try {
      const task = job.data
      this.logger.log(`执行定时任务：${task.invokeTarget}`)
      const { serviceName, funName, argumentsArray } = await this.jobService.analysisInvokeTarget(task)
      const service = this.getServiceInstance(serviceName)
      if (task.concurrent === CommonConstant.STATUS_NORMAL) {
        // 允许并发：不等待执行完成，失败时主动标记任务失败，由 onFailed 统一记日志；
        // 完成事件先于实际执行结束触发，拿不到方法返回值，日志信息只能兜底「执行成功」
        service[funName](...argumentsArray).catch((error: unknown) => {
          const errorMessage = error instanceof Error ? error.message : '执行定时任务失败'
          this.logger.error(`执行定时任务 ${task.invokeTarget} 失败：${errorMessage}`)
          job.moveToFailed(new Error(errorMessage), job.token || '', true)
        })
      } else {
        // 禁止并发：等待执行完成并返回结果（交由 BullMQ 存 job.returnvalue），失败向上抛出，由 onFailed 统一记日志
        return await service[funName](...argumentsArray)
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : '执行定时任务失败'
      this.logger.error(`执行定时任务 ${job.data.invokeTarget} 失败：${errorMessage}`)
      throw new BusinessException(errorMessage || '执行定时任务失败')
    }
  }

  @OnWorkerEvent(BullConstant.JOB_COMPLETED)
  async onCompleted(job: Job<JobEntity>) {
    // 任务方法返回字符串时记录真实执行信息，返回值缺失或非字符串时兜底「执行成功」
    const result: unknown = job.returnvalue
    const resultMessage = typeof result === 'string' ? result.trim().slice(0, 500) : ''
    await this.createJobLog(job.data, CommonConstant.STATUS_NORMAL, resultMessage || '执行成功')
  }

  @OnWorkerEvent(BullConstant.JOB_FAILED)
  async onFailed(job: Job<JobEntity>, error: Error) {
    await this.createJobLog(job.data, CommonConstant.STATUS_DISABLE, error?.message || '执行定时任务失败')
  }

  /** 根据 Service 类名从服务发现注册表取实例（strict: false 跨模块获取） */
  private getServiceInstance(serviceName: string) {
    const serviceClass = this.jobService.serviceMap.get(serviceName)
    if (!serviceClass) throw new BusinessException('服务不存在')
    return this.moduleRef.get(serviceClass, { strict: false })
  }

  /**
   * 写入任务调度日志
   * - job_message 是 varchar(500)，失败时 error.message 可能带上整段命令 stderr，必须截断，否则 ER_DATA_TOO_LONG
   * - 写日志本身失败只在控制台告警：该方法在 BullMQ 事件回调里执行，抛出去会让整个进程退出，导致服务不可用
   */
  private async createJobLog(data: JobEntity, status: string, jobMessage: string = '执行成功') {
    try {
      const jobLog = new JobLogEntity()
      jobLog.jobId = data.id
      jobLog.jobName = data.jobName
      jobLog.jobGroup = data.jobGroup
      jobLog.invokeTarget = data.invokeTarget
      jobLog.jobMessage = jobMessage
      jobLog.status = status
      jobLog.createTime = formatTime()
      await this.jobService.createJobLog(jobLog)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      this.logger.error(`写入任务调度日志失败（${data.invokeTarget}）：${message}`)
    }
  }
}
