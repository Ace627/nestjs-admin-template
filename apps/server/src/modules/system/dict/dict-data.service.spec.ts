import type { DataSource, Repository } from 'typeorm'
import type { RedisService } from '@/shared/redis.service'
import { describe, expect, it, vi } from 'vitest'
import { DictDataEntity, DictTypeEntity } from '@/common'
import { DictDataService } from './dict-data.service'

interface TransactionManagerStub {
  update: (entity: unknown, id: string, partial: Record<string, unknown>) => Promise<{ affected: number }>
}

function createFixture(entities: DictDataEntity[]) {
  const updatedRecords: { entity: unknown; id: string; partial: Record<string, unknown> }[] = []
  const transactionManager: TransactionManagerStub = {
    update: vi.fn((entity: unknown, id: string, partial: Record<string, unknown>) => {
      updatedRecords.push({ entity, id, partial })
      return Promise.resolve({ affected: 1 })
    }),
  }
  const transaction = vi.fn((runInTransaction: (manager: TransactionManagerStub) => Promise<unknown>) => runInTransaction(transactionManager))
  const dictDataRepository = {
    findBy: vi.fn(() => Promise.resolve(entities)),
  }
  const service = new DictDataService({} as unknown as RedisService, dictDataRepository as unknown as Repository<DictDataEntity>, {} as unknown as Repository<DictTypeEntity>, { transaction } as unknown as DataSource)
  return { service, transaction, updatedRecords }
}

function createDataItem(overrides: Partial<DictDataEntity>): DictDataEntity {
  return {
    id: 'dict-data-id',
    dictLabel: '男',
    dictValue: '0',
    dictSort: 1,
    dictType: 'sys_user_sex',
    listClass: '',
    status: '1',
    remark: '',
    ...overrides,
  } as unknown as DictDataEntity
}

describe('DictDataService.updateSort 批量排序', () => {
  it('空数组直接拒绝，不开启事务', async () => {
    const fixture = createFixture([])

    await expect(fixture.service.updateSort([])).rejects.toThrow('未检测到排序修改')
    expect(fixture.transaction).not.toHaveBeenCalled()
  })

  it('存在不存在的字典数据时整体拒绝，不开启事务', async () => {
    const dataItem = createDataItem({ id: 'data-exists' })
    const fixture = createFixture([dataItem])

    await expect(
      fixture.service.updateSort([
        { id: dataItem.id, dictSort: 2 },
        { id: 'data-missing', dictSort: 3 },
      ]),
    ).rejects.toThrow('字典数据不存在')
    expect(fixture.transaction).not.toHaveBeenCalled()
  })

  it('事务内逐条更新，提交后按涉及类型重建字典缓存', async () => {
    const firstItem = createDataItem({ id: 'data-first', dictSort: 1, dictType: 'sys_user_sex' })
    const secondItem = createDataItem({ id: 'data-second', dictSort: 2, dictType: 'sys_user_sex' })
    const fixture = createFixture([firstItem, secondItem])
    const refreshSpy = vi.spyOn(fixture.service, 'refreshDictCache').mockResolvedValue()

    await expect(
      fixture.service.updateSort([
        { id: firstItem.id, dictSort: 5 },
        { id: secondItem.id, dictSort: 6 },
      ]),
    ).resolves.toBe('排序成功')
    expect(fixture.transaction).toHaveBeenCalledTimes(1)
    expect(fixture.updatedRecords).toEqual([
      { entity: DictDataEntity, id: firstItem.id, partial: { dictSort: 5 } },
      { entity: DictDataEntity, id: secondItem.id, partial: { dictSort: 6 } },
    ])
    expect(refreshSpy).toHaveBeenCalledTimes(1)
    expect(refreshSpy).toHaveBeenCalledWith('sys_user_sex')
  })

  it('排序数据跨多个字典类型时分别重建缓存且同类型不重复刷新', async () => {
    const firstItem = createDataItem({ id: 'data-first', dictType: 'sys_user_sex' })
    const secondItem = createDataItem({ id: 'data-second', dictType: 'sys_normal_disable' })
    const thirdItem = createDataItem({ id: 'data-third', dictType: 'sys_user_sex' })
    const fixture = createFixture([firstItem, secondItem, thirdItem])
    const refreshSpy = vi.spyOn(fixture.service, 'refreshDictCache').mockResolvedValue()

    await expect(
      fixture.service.updateSort([
        { id: firstItem.id, dictSort: 3 },
        { id: secondItem.id, dictSort: 4 },
        { id: thirdItem.id, dictSort: 5 },
      ]),
    ).resolves.toBe('排序成功')
    expect(refreshSpy).toHaveBeenCalledTimes(2)
    expect(refreshSpy).toHaveBeenCalledWith('sys_user_sex')
    expect(refreshSpy).toHaveBeenCalledWith('sys_normal_disable')
  })
})
