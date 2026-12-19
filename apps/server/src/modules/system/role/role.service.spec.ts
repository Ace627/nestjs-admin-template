import type { ConfigService } from '@nestjs/config'
import type { DataSource, FindOperator, Repository } from 'typeorm'
import type { MenuService } from '../menu/menu.service'
import type { RedisService } from '@/shared/redis.service'
import { describe, expect, it, vi } from 'vitest'
import { BusinessException, CommonConstant, DataScopeType, RedisConstant, RoleDeptEntity, RoleEntity } from '@/common'
import { RoleService } from './role.service'

/** JWT 过期时间，角色级缓存 TTL 与用户级缓存同源，用例按此值断言 */
const TOKEN_TTL_SECONDS = 1800

/** 内存 Redis 桩：保留键值与 TTL，便于断言写入后能否读回、过期时间是否为 JWT 生命周期 */
interface StoredEntry {
  value: string
  ttlSeconds?: number
}

interface RedisMock {
  store: Map<string, StoredEntry>
  service: RedisService
}

/** 取出 SET key value [EX seconds] 尾部的过期秒数 */
function extractTtlSeconds(restArguments: unknown[]): number | undefined {
  const lastArgument = restArguments[restArguments.length - 1]
  return typeof lastArgument === 'number' ? lastArgument : undefined
}

function createRedisMock(): RedisMock {
  const store = new Map<string, StoredEntry>()
  const write = (key: string, value: string, ttlSeconds?: number): Promise<'OK'> => {
    store.set(key, { value, ttlSeconds })
    return Promise.resolve('OK')
  }
  const service = {
    get: vi.fn((key: string) => Promise.resolve(store.get(key)?.value ?? null)),
    set: vi.fn((key: string, value: string, ...restArguments: unknown[]) => write(key, value, extractTtlSeconds(restArguments))),
    setex: vi.fn((key: string, ttlSeconds: number, value: string) => write(key, value, ttlSeconds)),
    del: vi.fn((...keys: string[]) => {
      let removedCount = 0
      for (const key of keys) if (store.delete(key)) removedCount += 1
      return Promise.resolve(removedCount)
    }),
  }
  return { store, service: service as unknown as RedisService }
}

/** assertRoleUnassigned 使用的聚合查询链，仅需 getRawMany 可控即可 */
interface UserRoleCountQueryBuilder {
  select: (selection: string, alias: string) => UserRoleCountQueryBuilder
  addSelect: (selection: string, alias: string) => UserRoleCountQueryBuilder
  from: (entity: string, alias: string) => UserRoleCountQueryBuilder
  where: (condition: string, parameters: Record<string, unknown>) => UserRoleCountQueryBuilder
  groupBy: (column: string) => UserRoleCountQueryBuilder
  getRawMany: <T>() => Promise<T[]>
}

function createUserRoleCountQueryBuilder(rows: { roleId: string; userCount: string }[]): UserRoleCountQueryBuilder {
  const builder: UserRoleCountQueryBuilder = {
    select: () => builder,
    addSelect: () => builder,
    from: () => builder,
    where: () => builder,
    groupBy: () => builder,
    getRawMany: <T>() => Promise.resolve(rows as unknown as T[]),
  }
  return builder
}

/** 事务内 manager 的删除语句链，from 被调用时记录表名（验证中间表是否被清理） */
interface DeleteQueryBuilder {
  delete: () => DeleteQueryBuilder
  from: (table: string) => DeleteQueryBuilder
  where: (condition: string, parameters: Record<string, unknown>) => DeleteQueryBuilder
  execute: () => Promise<{ affected: number }>
}

interface TransactionManagerStub {
  delete: (entity: unknown, criteria: unknown) => Promise<{ affected: number }>
  update: (entity: unknown, id: string, partial: Record<string, unknown>) => Promise<{ affected: number }>
  createQueryBuilder: () => DeleteQueryBuilder
}

interface FixtureOptions {
  roles: RoleEntity[]
  roleDeptRows?: RoleDeptEntity[]
  userRoleCounts?: { roleId: string; userCount: string }[]
}

function createFixture(options: FixtureOptions) {
  const { store, service: redisService } = createRedisMock()
  const roles = options.roles
  const deletedEntities: unknown[] = []
  const deletedTables: string[] = []
  const updatedRecords: { entity: unknown; id: string; partial: Record<string, unknown> }[] = []

  const createDeleteQueryBuilder = (): DeleteQueryBuilder => {
    const builder: DeleteQueryBuilder = {
      delete: () => builder,
      from: (table: string) => {
        deletedTables.push(table)
        return builder
      },
      where: () => builder,
      execute: () => Promise.resolve({ affected: 1 }),
    }
    return builder
  }

  const transactionManager: TransactionManagerStub = {
    delete: vi.fn((entity: unknown) => {
      deletedEntities.push(entity)
      return Promise.resolve({ affected: 1 })
    }),
    update: vi.fn((entity: unknown, id: string, partial: Record<string, unknown>) => {
      updatedRecords.push({ entity, id, partial })
      return Promise.resolve({ affected: 1 })
    }),
    createQueryBuilder: createDeleteQueryBuilder,
  }

  const transaction = vi.fn((runInTransaction: (manager: TransactionManagerStub) => Promise<unknown>) => runInTransaction(transactionManager))

  const dataSource = {
    createQueryBuilder: vi.fn(() => createUserRoleCountQueryBuilder(options.userRoleCounts ?? [])),
    transaction,
  }

  const roleRepository = {
    findBy: vi.fn(() => Promise.resolve(roles)),
    findOneBy: vi.fn((criteria: { id: FindOperator<string> }) => Promise.resolve(roles.find((role) => role.id === criteria.id.value) ?? null)),
    delete: vi.fn(() => Promise.resolve({ affected: roles.length })),
  }

  const roleDeptRepository = {
    findBy: vi.fn(() => Promise.resolve(options.roleDeptRows ?? [])),
  }

  const configService = { get: vi.fn(() => TOKEN_TTL_SECONDS) }

  const service = new RoleService(
    redisService,
    {} as unknown as MenuService,
    configService as unknown as ConfigService,
    roleRepository as unknown as Repository<RoleEntity>,
    roleDeptRepository as unknown as Repository<RoleDeptEntity>,
    dataSource as unknown as DataSource,
  )

  return { service, store, roles, roleRepository, transaction, deletedEntities, deletedTables, updatedRecords }
}

function createRole(overrides: Partial<RoleEntity>): RoleEntity {
  return {
    id: 'role-id',
    roleCode: 'role_common',
    roleName: '普通用户',
    roleSort: 1,
    dataScope: DataScopeType.DEPT_AND_BELOW,
    status: CommonConstant.STATUS_NORMAL,
    remark: '',
    ...overrides,
  } as unknown as RoleEntity
}

describe('RoleService.updateSort 批量排序', () => {
  it('空数组直接拒绝，不开启事务', async () => {
    const fixture = createFixture({ roles: [] })

    await expect(fixture.service.updateSort([])).rejects.toThrow('未检测到排序修改')
    expect(fixture.transaction).not.toHaveBeenCalled()
  })

  it('存在不存在的角色时整体拒绝，不开启事务', async () => {
    const role = createRole({ id: 'role-exists' })
    const fixture = createFixture({ roles: [role] })

    await expect(
      fixture.service.updateSort([
        { id: role.id, roleSort: 2 },
        { id: 'role-missing', roleSort: 3 },
      ]),
    ).rejects.toThrow('角色不存在')
    expect(fixture.transaction).not.toHaveBeenCalled()
  })

  it('同一事务内逐条更新角色排序', async () => {
    const firstRole = createRole({ id: 'role-first', roleSort: 1 })
    const secondRole = createRole({ id: 'role-second', roleSort: 2 })
    const fixture = createFixture({ roles: [firstRole, secondRole] })

    await expect(
      fixture.service.updateSort([
        { id: firstRole.id, roleSort: 5 },
        { id: secondRole.id, roleSort: 6 },
      ]),
    ).resolves.toBe('排序成功')
    expect(fixture.transaction).toHaveBeenCalledTimes(1)
    expect(fixture.updatedRecords).toEqual([
      { entity: RoleEntity, id: firstRole.id, partial: { roleSort: 5 } },
      { entity: RoleEntity, id: secondRole.id, partial: { roleSort: 6 } },
    ])
  })
})

describe('RoleService.delete 已分配用户校验', () => {
  it('角色已分配给用户时拒绝删除，提示角色名与用户数', async () => {
    const boundRole = createRole({ id: 'role-bound', roleName: '普通用户' })
    const { service } = createFixture({ roles: [boundRole], userRoleCounts: [{ roleId: boundRole.id, userCount: '2' }] })

    await expect(service.delete([boundRole.id])).rejects.toThrow(BusinessException)
    await expect(service.delete([boundRole.id])).rejects.toThrow('角色已分配用户，请先在用户管理中解除分配：普通用户（2 个用户）')
  })

  it('批量删除中含已分配角色时整体失败，未分配角色也不被删除', async () => {
    const boundRole = createRole({ id: 'role-bound', roleName: '已绑定角色' })
    const freeRole = createRole({ id: 'role-free', roleName: '未绑定角色' })
    const fixture = createFixture({ roles: [boundRole, freeRole], userRoleCounts: [{ roleId: boundRole.id, userCount: '1' }] })

    await expect(fixture.service.delete([boundRole.id, freeRole.id])).rejects.toThrow('已绑定角色（1 个用户）')
    expect(fixture.transaction).not.toHaveBeenCalled()
    expect(fixture.deletedEntities).toHaveLength(0)
    expect(fixture.store.size).toBe(0)
  })
})

describe('RoleService.delete 事务内清理关联表', () => {
  it('未分配用户时在同一事务内清理四张表，包括无外键约束的 sys_role_dept', async () => {
    const role = createRole({ id: 'role-custom', roleName: '自定义数据范围角色', dataScope: DataScopeType.CUSTOM })
    const fixture = createFixture({ roles: [role], roleDeptRows: [{ roleId: role.id, deptId: 'dept-1' }] })

    await expect(fixture.service.delete([role.id])).resolves.toBe('删除成功')

    expect(fixture.transaction).toHaveBeenCalledTimes(1)
    expect(fixture.deletedEntities).toContain(RoleDeptEntity)
    expect(fixture.deletedEntities).toContain(RoleEntity)
    expect(fixture.deletedTables).toEqual(['sys_user_role', 'sys_role_menu'])
    // 主表删除必须走事务 manager，不能再走仓储的独立连接
    expect(fixture.roleRepository.delete).not.toHaveBeenCalled()
  })
})

describe('RoleService 角色级缓存', () => {
  it('删除后权限缓存写空数组并带 TTL，数据范围缓存失效且回源为 null', async () => {
    const role = createRole({ id: 'role-cache', dataScope: DataScopeType.CUSTOM })
    const fixture = createFixture({ roles: [role], roleDeptRows: [{ roleId: role.id, deptId: 'dept-1' }] })
    const dataScopeKey = `${RedisConstant.ROLE_DATA_SCOPE}:${role.id}`
    const permissionsKey = `${RedisConstant.ROLE_PERMISSIONS}:${role.id}`

    await expect(fixture.service.getRoleScopeCache(role.id)).resolves.toEqual({ dataScope: DataScopeType.CUSTOM, deptIds: ['dept-1'] })
    expect(fixture.store.get(dataScopeKey)?.ttlSeconds).toBe(TOKEN_TTL_SECONDS)

    await fixture.service.delete([role.id])

    expect(fixture.store.get(permissionsKey)).toEqual({ value: '[]', ttlSeconds: TOKEN_TTL_SECONDS })
    expect(fixture.store.has(dataScopeKey)).toBe(false)

    // 模拟记录已物理删除：缓存缺失时回源查不到角色，拦截器据此 fail-closed
    fixture.roles.length = 0
    await expect(fixture.service.getRoleScopeCache(role.id)).resolves.toBeNull()
  })
})
