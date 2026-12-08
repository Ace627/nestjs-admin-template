import { PickType } from '@nestjs/mapped-types'
import { IsNotEmpty, IsString } from 'class-validator'
import { IsOptionalCustom, PaginationDto } from '@/common'

export class CreateJobDto {
  @IsNotEmpty({ message: '任务名称不能为空' })
  jobName: string

  @IsNotEmpty({ message: '调用目标不能为空' })
  invokeTarget: string

  @IsNotEmpty({ message: '执行表达式不能为空' })
  cronExpression: string

  @IsOptionalCustom()
  @IsString()
  jobGroup: string

  @IsOptionalCustom()
  @IsString()
  misfirePolicy: string

  @IsOptionalCustom()
  @IsString()
  concurrent: string

  @IsOptionalCustom()
  @IsString()
  status: string

  @IsOptionalCustom()
  @IsString()
  remark: string
}

export class UpdateJobDto extends PickType(CreateJobDto, ['jobName', 'invokeTarget', 'cronExpression', 'jobGroup', 'misfirePolicy', 'concurrent', 'status', 'remark']) {
  @IsNotEmpty({ message: '任务编号不能为空' })
  id: string
}

export class ChangeJobStatusDto extends PickType(UpdateJobDto, ['id']) {
  @IsNotEmpty({ message: '任务状态不能为空' })
  status: string
}

export class RunJobDto {
  @IsNotEmpty({ message: '任务编号不能为空' })
  jobId: string

  @IsNotEmpty({ message: '任务组名不能为空' })
  jobGroup: string
}

export class QueryJobDto extends PaginationDto {
  @IsOptionalCustom()
  @IsString()
  jobName: string

  @IsOptionalCustom()
  @IsString()
  jobGroup: string

  @IsOptionalCustom()
  @IsString()
  status: string
}

export class AnalysisInvokeTargetDto {
  @IsString()
  invokeTarget: string
}

export class QueryJobLogDto extends PaginationDto {
  @IsOptionalCustom()
  @IsString()
  jobName: string

  @IsOptionalCustom()
  @IsString()
  jobGroup: string

  @IsOptionalCustom()
  @IsString()
  status: string
}
