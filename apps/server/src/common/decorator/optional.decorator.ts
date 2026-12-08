import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { ValidateIf, ValidationOptions } from 'class-validator'

/** 空字符串归一为 undefined，等价于「前端没传该字段」 */
export const emptyStringToUndefined = ({ value }: { value: unknown }): unknown => (value === '' ? undefined : value)

/**
 * 可选字段校验：null / undefined / 空字符串一律视为「未提供」，跳过该字段后续全部校验器
 * @description 原生 @IsOptional 的条件写死为 value !== null && value !== undefined，空串仍会命中
 * @Length(1, n)、@Matches 等规则；这里在原生条件上补一层空串判断，并把空串归一为 undefined，
 * 使插入走列默认值、更新时不覆盖库中原值
 */
export function IsOptionalCustom(validationOptions?: ValidationOptions): PropertyDecorator {
  return applyDecorators(
    Transform(emptyStringToUndefined),
    ValidateIf((object, value) => value !== null && value !== undefined && value !== '', validationOptions),
  )
}
