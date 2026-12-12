import type { ConfigService } from '@nestjs/config'
import type { DataSource, Repository } from 'typeorm'
import type { RedisService } from '@/shared/redis.service'
import { describe, expect, it } from 'vitest'
import { BusinessException, CommonConstant, MenuEntity, MenuType } from '@/common'
import { MenuService } from './menu.service'

/** 私有方法在运行时可用，通过窄接口断言访问，避免使用 any */
interface MenuServiceInternals {
  cleanFields: (entity: MenuEntity, menuType: string) => void
  checkPathByMenuType: (menuType: string, path?: string | null) => void
  checkLayoutByMenuType: (menuType: string, isLayout: string | undefined, path?: string | null, component?: string | null) => void
}

/** 两个待测方法均为纯内存校验，不触达构造依赖，传空桩即可 */
function createService(): MenuServiceInternals {
  return new MenuService({} as RedisService, {} as ConfigService, {} as Repository<MenuEntity>, {} as DataSource) as unknown as MenuServiceInternals
}

/** 构造字段齐全的菜单实体：默认是一条「站内菜单、当前页、缓存」的记录，用例按需覆盖 */
function createMenuEntity(overrides: Partial<MenuEntity> = {}): MenuEntity {
  return Object.assign(new MenuEntity(), {
    path: 'system/user',
    component: 'system/user/index',
    icon: 'User',
    permission: 'system:user:query',
    isCache: CommonConstant.STATUS_NORMAL,
    target: '1',
    isLayout: CommonConstant.STATUS_NORMAL,
    ...overrides,
  })
}

describe('MenuService.cleanFields', () => {
  it('目录：清空组件路径与权限字符，打开方式固定本页', () => {
    const entity = createMenuEntity({ target: '2' })
    createService().cleanFields(entity, MenuType.DIRECTORY)

    expect(entity.component).toBeNull()
    expect(entity.permission).toBeNull()
    expect(entity.target).toBe('1')
  })

  it('目录：路由地址为外部链接时打开方式同样回落本页', () => {
    const entity = createMenuEntity({ path: 'https://example.com', target: '2' })
    createService().cleanFields(entity, MenuType.DIRECTORY)

    expect(entity.target).toBe('1')
    expect(entity.component).toBeNull()
  })

  it('按钮：清空图标、路由地址、组件路径，固定本页且不缓存', () => {
    const entity = createMenuEntity({ target: '2', isCache: CommonConstant.STATUS_NORMAL })
    createService().cleanFields(entity, MenuType.BUTTON)

    expect(entity.icon).toBeNull()
    expect(entity.path).toBeNull()
    expect(entity.component).toBeNull()
    expect(entity.target).toBe('1')
    expect(entity.isCache).toBe(CommonConstant.STATUS_DISABLE)
  })

  it('站内菜单 + 新标签页：保留打开方式与缓存配置，仅清空权限字符', () => {
    const entity = createMenuEntity({ target: '2', isCache: CommonConstant.STATUS_NORMAL })
    createService().cleanFields(entity, MenuType.MENU)

    expect(entity.target).toBe('2')
    expect(entity.isCache).toBe(CommonConstant.STATUS_NORMAL)
    expect(entity.component).toBe('system/user/index')
    expect(entity.permission).toBeNull()
  })

  it('外部链接 + 新标签页：清空组件路径并关闭缓存', () => {
    const entity = createMenuEntity({ path: 'https://example.com', target: '2', isCache: CommonConstant.STATUS_NORMAL })
    createService().cleanFields(entity, MenuType.MENU)

    expect(entity.component).toBeNull()
    expect(entity.target).toBe('2')
    expect(entity.isCache).toBe(CommonConstant.STATUS_DISABLE)
  })

  it('外部链接 + 当前页：清空组件路径，保留缓存供 iframe 页签命中 KeepAlive', () => {
    const entity = createMenuEntity({ path: ' https://example.com ', target: '1', isCache: CommonConstant.STATUS_NORMAL })
    createService().cleanFields(entity, MenuType.MENU)

    expect(entity.component).toBeNull()
    expect(entity.target).toBe('1')
    expect(entity.isCache).toBe(CommonConstant.STATUS_NORMAL)
  })
})

describe('MenuService.cleanFields 布局模式', () => {
  it('无布局菜单：保留打开方式，强制关闭缓存', () => {
    const entity = createMenuEntity({ isLayout: '0', isCache: CommonConstant.STATUS_NORMAL })
    createService().cleanFields(entity, MenuType.MENU)

    expect(entity.isLayout).toBe('0')
    expect(entity.isCache).toBe(CommonConstant.STATUS_DISABLE)
  })

  it('目录与按钮固定带布局', () => {
    const directoryEntity = createMenuEntity({ isLayout: '0' })
    createService().cleanFields(directoryEntity, MenuType.DIRECTORY)
    expect(directoryEntity.isLayout).toBe(CommonConstant.STATUS_NORMAL)

    const buttonEntity = createMenuEntity({ isLayout: '0' })
    createService().cleanFields(buttonEntity, MenuType.BUTTON)
    expect(buttonEntity.isLayout).toBe(CommonConstant.STATUS_NORMAL)
  })
})

describe('MenuService.checkLayoutByMenuType', () => {
  it('带布局或未传布局模式时放行', () => {
    const service = createService()
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, '1', 'system/user', 'system/user/index')).not.toThrow()
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, undefined, undefined, undefined)).not.toThrow()
    expect(() => service.checkLayoutByMenuType(MenuType.DIRECTORY, '1', 'system', undefined)).not.toThrow()
  })

  it('非菜单类型配置无布局时拒绝', () => {
    const service = createService()
    expect(() => service.checkLayoutByMenuType(MenuType.DIRECTORY, '0', 'system', 'system/index')).toThrow('只有菜单类型可以配置无布局')
    expect(() => service.checkLayoutByMenuType(MenuType.BUTTON, '0', 'system:user:create', undefined)).toThrow('只有菜单类型可以配置无布局')
  })

  it('无布局页面填外部链接或空地址时拒绝', () => {
    const service = createService()
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, '0', 'https://example.com', 'system/user/index')).toThrow('无布局页面仅支持站内路由地址')
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, '0', '', 'system/user/index')).toThrow('无布局页面仅支持站内路由地址')
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, '0', 'system/user', 'system/user/index')).not.toThrow()
  })

  it('无布局页面缺组件路径时拒绝', () => {
    const service = createService()
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, '0', 'system/user', undefined)).toThrow('无布局页面必须填写组件路径')
    expect(() => service.checkLayoutByMenuType(MenuType.MENU, '0', 'system/user', null)).toThrow('无布局页面必须填写组件路径')
  })
})

describe('MenuService.checkPathByMenuType', () => {
  it('目录填外部链接地址时拒绝', () => {
    expect(() => createService().checkPathByMenuType(MenuType.DIRECTORY, 'https://example.com')).toThrow('目录的路由地址不能是外部链接')
  })

  it('目录填站内路由时放行', () => {
    expect(() => createService().checkPathByMenuType(MenuType.DIRECTORY, 'system/user')).not.toThrow()
  })

  it('菜单可填 http(s) 外部链接，也可填站内路由', () => {
    const service = createService()
    expect(() => service.checkPathByMenuType(MenuType.MENU, 'https://example.com')).not.toThrow()
    expect(() => service.checkPathByMenuType(MenuType.MENU, 'system/user')).not.toThrow()
  })

  it('菜单填非 http(s) 协议时拒绝', () => {
    expect(() => createService().checkPathByMenuType(MenuType.MENU, 'mailto:admin@example.com')).toThrow('路由地址仅支持 http(s) 开头的外部链接')
    expect(() => createService().checkPathByMenuType(MenuType.MENU, 'tel:10086')).toThrow(BusinessException)
  })

  it('按钮与空地址不做路由地址校验', () => {
    const service = createService()
    expect(() => service.checkPathByMenuType(MenuType.BUTTON, 'https://example.com')).not.toThrow()
    expect(() => service.checkPathByMenuType(MenuType.DIRECTORY, '')).not.toThrow()
    expect(() => service.checkPathByMenuType(MenuType.DIRECTORY, null)).not.toThrow()
    expect(() => service.checkPathByMenuType(MenuType.MENU, undefined)).not.toThrow()
  })
})
