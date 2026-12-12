import { BusinessException, CommonConstant, ConfigConstant, MenuEntity, MenuType, RedisConstant } from '@/common'
import { RedisService } from '@/shared/redis.service'
import { hasProtocolPrefix, isHttpUrl, listToTree } from '@/utils'
import { DataSource, Equal, In } from 'typeorm'
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm'
import { ConfigService } from '@nestjs/config'
import { Injectable } from '@nestjs/common'
import { Repository } from 'typeorm'
import { CreateMenuDto, QueryMenuDto, UpdateMenuDto, UpdateMenuSortItemDto } from './menu.dto'

@Injectable()
export class MenuService {
  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
    @InjectRepository(MenuEntity) private readonly menuRepository: Repository<MenuEntity>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** JWT 过期时间（秒），角色级缓存 TTL 与用户级缓存保持同源同生命周期 */
  private get expiresIn(): number {
    return this.configService.get<number>(ConfigConstant.JWT_EXPIRES_IN, 1800)
  }

  /** 新增菜单 */
  public async create(createDto: CreateMenuDto): Promise<string> {
    const parentId = createDto.parentId || CommonConstant.DEFAULT_PARENT_ID
    await this.checkParentMenuType(parentId, createDto.menuType)
    this.checkPathByMenuType(createDto.menuType, createDto.path)
    this.checkLayoutByMenuType(createDto.menuType, createDto.isLayout, createDto.path, createDto.component)
    if (createDto.menuType === MenuType.BUTTON) await this.checkPermissionExists(createDto.permission)
    else await this.checkPathExists(createDto.path)

    const entity = new MenuEntity()
    Object.assign(entity, createDto, { parentId })
    this.cleanFields(entity, createDto.menuType)
    await this.menuRepository.save(entity)
    return '添加成功'
  }

  /** 编辑菜单 */
  public async update(updateDto: UpdateMenuDto): Promise<string> {
    const { id } = updateDto
    const entity = await this.menuRepository.findOneBy({ id: Equal(id) })
    if (!entity) throw new BusinessException('菜单不存在或已被删除')

    const targetParentId = updateDto.parentId || entity.parentId
    const targetType = updateDto.menuType || entity.menuType
    if (targetParentId === id) throw new BusinessException('上级菜单不能为自己')
    if ((await this.findDescendantIds([id])).includes(targetParentId)) throw new BusinessException('上级菜单不能为自己的下级菜单')
    await this.checkParentMenuType(targetParentId, targetType)
    // 显式区分「未传 path」与「传了 null/空串」：DTO 的 @Transform 会把空串转 null，后者应判为空地址而不是回退旧值
    const targetPath = updateDto.path === undefined ? entity.path : updateDto.path
    const targetLayout = updateDto.isLayout ?? entity.isLayout
    const targetComponent = updateDto.component === undefined ? entity.component : updateDto.component
    this.checkPathByMenuType(targetType, targetPath)
    this.checkLayoutByMenuType(targetType, targetLayout, targetPath, targetComponent)
    if (targetType === MenuType.BUTTON) await this.checkPermissionExists(updateDto.permission, id)
    else await this.checkPathExists(targetPath, id)
    // 类型语义变更时校验子级：菜单/外部链接无子路由出口（按钮也不能挂在外链下），按钮本身是叶子节点
    const needChildCheck =
      (targetType === MenuType.MENU && (entity.menuType !== MenuType.MENU || (!isHttpUrl(entity.path ?? '') && isHttpUrl(targetPath)))) || (targetType === MenuType.BUTTON && entity.menuType !== MenuType.BUTTON)
    if (needChildCheck && (await this.menuRepository.existsBy({ parentId: Equal(id) }))) {
      if (targetType === MenuType.BUTTON) throw new BusinessException('存在子菜单，无法改为按钮')
      throw new BusinessException(isHttpUrl(targetPath) ? '存在子菜单，无法改为外部链接' : '存在子菜单，无法改为菜单')
    }

    Object.assign(entity, updateDto, { parentId: targetParentId })
    this.cleanFields(entity, targetType)
    await this.menuRepository.save(entity)
    // 菜单（权限标识/状态）变更对角色权限缓存的影响延迟至缓存过期或重新登录生效（TTL 惰性重建）
    return '修改成功'
  }

  /** 批量保存菜单排序（事务内逐条更新，任一失败整体回滚） */
  public async updateSort(items: UpdateMenuSortItemDto[]): Promise<string> {
    if (!items.length) throw new BusinessException('未检测到排序修改')
    const ids = items.map((item) => item.id)
    const targets = await this.menuRepository.findBy({ id: In(ids) })
    if (targets.length !== new Set(ids).size) throw new BusinessException('菜单不存在')
    await this.dataSource.transaction(async (manager) => {
      for (const { id, menuSort } of items) {
        await manager.update(MenuEntity, id, { menuSort })
      }
    })
    return '排序成功'
  }

  /** 批量删除菜单（存在子菜单时拦截） */
  public async delete(ids: string[]): Promise<string> {
    // 校验目标菜单全部存在
    const targets = await this.menuRepository.findBy({ id: In(ids) })
    if (targets.length !== new Set(ids).size) throw new BusinessException('菜单不存在')
    if (await this.menuRepository.existsBy({ parentId: In(ids) })) throw new BusinessException('存在子菜单，无法删除')
    // 先记录受影响角色，删除后清理其权限缓存，避免被删菜单的权限码在缓存 TTL 内继续放行
    const affectedRoles = await this.dataSource
      .createQueryBuilder()
      .select('role_menu.role_id', 'roleId')
      .from('sys_role_menu', 'role_menu')
      .where('role_menu.menu_id IN (:...ids)', { ids })
      .getRawMany<{ roleId: string }>()
    await this.menuRepository.delete(ids)
    // 清理角色-菜单中间表残留
    await this.dataSource.createQueryBuilder().delete().from('sys_role_menu').where('menu_id IN (:...ids)', { ids }).execute()
    await Promise.all(affectedRoles.map(({ roleId }) => this.redisService.del(`${RedisConstant.ROLE_PERMISSIONS}:${roleId}`)))
    return '删除成功'
  }

  /** 菜单树形列表（管理页用，含按钮与停用） */
  public async findList(queryParams: QueryMenuDto) {
    const { menuName, menuType, status } = queryParams
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    if (menuName) queryBuilder.andWhere('menu.menuName LIKE :menuName', { menuName: `%${menuName}%` })
    if (menuType) queryBuilder.andWhere('menu.menuType = :menuType', { menuType })
    if (status) queryBuilder.andWhere('menu.status = :status', { status })
    queryBuilder.orderBy('menu.menuSort', 'ASC')
    return listToTree<MenuEntity>(await queryBuilder.getMany())
  }

  /** 上级菜单下拉列表（排除按钮） */
  public async findParentList() {
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.where('menu.menuType != :menuType', { menuType: MenuType.BUTTON })
    queryBuilder.andWhere('menu.status = :status', { status: CommonConstant.STATUS_NORMAL })
    queryBuilder.orderBy('menu.menuSort', 'ASC')
    const records = await queryBuilder.getMany()
    return [{ parentId: CommonConstant.DEFAULT_PARENT_ID, id: CommonConstant.DEFAULT_PARENT_ID, menuName: '主类目', children: listToTree(records) }]
  }

  /** 菜单详情 */
  public async findOneById(id: string) {
    const menu = await this.menuRepository.findOneBy({ id: Equal(id) })
    if (!menu) throw new BusinessException('菜单不存在或已被删除')
    return menu
  }

  /** 根据菜单 ID 组查询正常状态的菜单（角色授权用） */
  public async findManyByIds(menuIds: string[]) {
    if (!menuIds?.length) return []
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.where('menu.id IN (:...menuIds)', { menuIds })
    queryBuilder.andWhere('menu.status = :status', { status: CommonConstant.STATUS_NORMAL })
    queryBuilder.orderBy('menu.menuSort', 'ASC')
    return queryBuilder.getMany()
  }

  /**
   * 根据角色 ID 组查询其可见的路由菜单（扁平列表，前端 generateRoutes 建树）
   * @param isAdmin 超管直接返回全部
   */
  public async findRoutesByRoleIds(roleIds: string[], isAdmin: boolean) {
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.where('menu.menuType != :menuType', { menuType: MenuType.BUTTON })
    queryBuilder.andWhere('menu.status = :status', { status: CommonConstant.STATUS_NORMAL })
    if (!isAdmin) {
      queryBuilder.innerJoin('menu.roles', 'role')
      queryBuilder.andWhere('role.id IN (:...roleIds)', { roleIds })
    }
    queryBuilder.distinct(true)
    queryBuilder.orderBy('menu.menuSort', 'ASC')
    return queryBuilder.getMany()
  }

  /**
   * 根据角色 ID 组查询其全部按钮权限标识（去重）
   * @param isAdmin 超管直接返回全部
   */
  public async findPermsByRoleIds(roleIds: string[], isAdmin: boolean): Promise<string[]> {
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.where('menu.menuType = :menuType', { menuType: MenuType.BUTTON })
    queryBuilder.andWhere('menu.status = :status', { status: CommonConstant.STATUS_NORMAL })
    queryBuilder.andWhere('menu.permission IS NOT NULL')
    if (!isAdmin) {
      queryBuilder.innerJoin('menu.roles', 'role')
      queryBuilder.andWhere('role.id IN (:...roleIds)', { roleIds })
    }
    queryBuilder.distinct(true)
    const menus = await queryBuilder.getMany()
    return [...new Set(menus.map((menu) => menu.permission).filter((perm): perm is string => Boolean(perm)))]
  }

  /** 查询全部菜单 ID（超管角色授权回显用） */
  public async findAllIds(): Promise<string[]> {
    const menus = await this.menuRepository.find({ select: { id: true } })
    return menus.map((menu) => menu.id)
  }

  /** 根据角色 ID 查询其已授权的菜单 ID 集合（角色授权回显用） */
  public async findIdsByRoleId(roleId: string, isAdmin: boolean): Promise<string[]> {
    if (isAdmin) return this.findAllIds()
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.select(['menu.id'])
    queryBuilder.innerJoin('menu.roles', 'role')
    queryBuilder.where('role.id = :roleId', { roleId })
    const menus = await queryBuilder.getMany()
    return menus.map((menu) => menu.id)
  }

  /**
   * 读取角色级权限标识缓存（守卫 / AuthService.getInfo 消费）
   * 缓存缺失时回源重建并写回（带 TTL，与用户级缓存同生命周期；getInfo 是缺失场景的自愈入口）
   * @param isAdmin 超管角色传 true，缓存内容为菜单表全部启用按钮权限串（键不变，守卫依赖此缓存做严格匹配）
   * @param force 跳过读缓存直接重算并覆盖写回（单写者场景：角色授权后的立即生效重建用）
   */
  public async getPermsCacheByRoleId(roleId: string, isAdmin = false, force = false): Promise<string[]> {
    const cacheKey = `${RedisConstant.ROLE_PERMISSIONS}:${roleId}`
    if (!force) {
      const jsonStr = await this.redisService.get(cacheKey)
      if (jsonStr) return JSON.parse(jsonStr) as string[]
    }
    const perms = await this.findPermsByRoleIds([roleId], isAdmin)
    await this.redisService.set(cacheKey, JSON.stringify(perms), 'EX', this.expiresIn)
    return perms
  }

  /* -------------------------------------------------------------------------- */
  /*                               Private Handler                              */
  /* -------------------------------------------------------------------------- */

  /** 按菜单类型清空无意义字段（显式置 null，类型安全） */
  private cleanFields(entity: MenuEntity, menuType: string): void {
    if (menuType === MenuType.BUTTON) {
      entity.icon = null
      entity.component = null
      entity.path = null
      entity.isCache = CommonConstant.STATUS_DISABLE
    }
    if (menuType === MenuType.DIRECTORY) {
      entity.component = null
      entity.permission = null
    }
    if (menuType === MenuType.MENU) {
      entity.permission = null
    }
    // 外部链接不存组件路径
    if (isHttpUrl(entity.path ?? '')) entity.component = null
    // 布局模式仅菜单类型可配置，目录/按钮固定带布局
    if (menuType !== MenuType.MENU) entity.isLayout = CommonConstant.STATUS_NORMAL
    // 无布局页面不经过 Layout，没有 AppMain 的 KeepAlive 容器，缓存不生效
    if (entity.isLayout === '0') entity.isCache = CommonConstant.STATUS_DISABLE
    // 打开方式仅菜单类型可配置，目录/按钮固定当前页
    if (menuType !== MenuType.MENU) entity.target = '1'
    // 外部链接的新标签页不产生应用内路由，缓存无意义
    if (isHttpUrl(entity.path ?? '') && entity.target === '2') entity.isCache = CommonConstant.STATUS_DISABLE
  }

  /**
   * 校验菜单类型与路由地址的匹配关系（防止绕过前端直接调接口写入脏数据）
   * 目录只能是站内路由；外部链接靠「菜单（C）+ http(s) 地址」表达；mailto/tel 等协议会被前端当 iframe 渲染成空白页
   * @param menuType 目标菜单类型
   * @param path 目标路由地址
   */
  private checkPathByMenuType(menuType: string, path?: string | null): void {
    if (menuType === MenuType.BUTTON || !path) return
    const trimmedPath = path.trim()
    if (menuType === MenuType.DIRECTORY && isHttpUrl(trimmedPath)) throw new BusinessException('目录的路由地址不能是外部链接')
    if (hasProtocolPrefix(trimmedPath) && !isHttpUrl(trimmedPath)) throw new BusinessException('路由地址仅支持 http(s) 开头的外部链接')
  }

  /**
   * 校验布局模式与菜单类型、路由地址的匹配关系
   * 无布局页面（与登录页同形态）只能是站内组件页：外部链接已有独立的打开方式，不需要再用无布局承载
   * @param menuType 目标菜单类型
   * @param isLayout 布局模式（1 带布局 / 0 无布局）
   * @param path 目标路由地址
   * @param component 目标组件路径
   */
  private checkLayoutByMenuType(menuType: string, isLayout: string | undefined, path?: string | null, component?: string | null): void {
    if (isLayout !== '0') return
    if (menuType !== MenuType.MENU) throw new BusinessException('只有菜单类型可以配置无布局')
    if (!path || isHttpUrl(path)) throw new BusinessException('无布局页面仅支持站内路由地址')
    if (!component) throw new BusinessException('无布局页面必须填写组件路径')
  }

  /** 校验路由 path 唯一（排除指定 ID） */
  private async checkPathExists(path?: string | null, excludeId?: string): Promise<void> {
    if (!path) throw new BusinessException('路由地址不能为空')
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.andWhere('menu.path = :path', { path: path.trim() })
    if (excludeId) queryBuilder.andWhere('menu.id != :id', { id: excludeId })
    if (await queryBuilder.getExists()) throw new BusinessException(`路由 ${path} 已存在`)
  }

  /** 校验权限标识唯一（排除指定 ID） */
  private async checkPermissionExists(permission?: string | null, excludeId?: string): Promise<void> {
    if (!permission) throw new BusinessException('按钮权限标识不能为空')
    const queryBuilder = this.menuRepository.createQueryBuilder('menu')
    queryBuilder.andWhere('menu.permission = :permission', { permission: permission.trim() })
    if (excludeId) queryBuilder.andWhere('menu.id != :id', { id: excludeId })
    if (await queryBuilder.getExists()) throw new BusinessException(`按钮权限 ${permission} 已存在`)
  }

  /** 校验上级菜单类型（菜单 C 下不能挂子级；外部链接下不能挂子级；按钮必须挂目录或普通菜单下） */
  private async checkParentMenuType(parentId: string, menuType: string): Promise<void> {
    const isRoot = parentId === CommonConstant.DEFAULT_PARENT_ID
    // 按钮权限必须挂在具体目录/菜单下，不能挂在根节点或外部链接上
    if (menuType === MenuType.BUTTON) {
      if (isRoot) throw new BusinessException('按钮必须挂在目录或菜单下')
      const parent = await this.menuRepository.findOneBy({ id: Equal(parentId) })
      if (!parent) throw new BusinessException('上级菜单不存在')
      if (isHttpUrl(parent.path ?? '')) throw new BusinessException('外链菜单下不能挂载按钮')
      return
    }
    if (isRoot) return
    const parent = await this.menuRepository.findOneBy({ id: Equal(parentId) })
    if (!parent) throw new BusinessException('上级菜单不存在')
    if (parent.menuType === MenuType.MENU) throw new BusinessException('菜单（C）下不能挂载子菜单')
    if (isHttpUrl(parent.path ?? '')) throw new BusinessException('外链菜单下不能挂载子菜单')
  }

  /** 内存计算菜单子孙 ID 集合（含自身，防环校验用） */
  private async findDescendantIds(ids: string[]): Promise<string[]> {
    const all = await this.menuRepository.find()
    const result = new Set<string>()
    let frontier = [...ids]
    while (frontier.length) {
      const next = all.filter((menu) => frontier.includes(menu.parentId) && !result.has(menu.id)).map((menu) => menu.id)
      next.forEach((id) => result.add(id))
      frontier = next
    }
    return [...result]
  }
}
