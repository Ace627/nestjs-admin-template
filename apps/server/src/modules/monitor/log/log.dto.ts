import { IsOptionalCustom, PaginationDto } from '@/common'
import { IsString } from 'class-validator'

export class QueryLoginlogDto extends PaginationDto {
  @IsOptionalCustom()
  @IsString()
  ip: string

  @IsOptionalCustom()
  @IsString()
  username: string

  @IsOptionalCustom()
  @IsString()
  location: string

  @IsOptionalCustom()
  @IsString()
  status: string
}

export class QueryOperlogDto extends PaginationDto {
  @IsOptionalCustom()
  @IsString()
  ip: string

  @IsOptionalCustom()
  @IsString()
  title: string

  @IsOptionalCustom()
  @IsString()
  username: string

  @IsOptionalCustom()
  @IsString()
  location: string

  @IsOptionalCustom()
  @IsString()
  businessType: string

  @IsOptionalCustom()
  @IsString()
  status: string
}
