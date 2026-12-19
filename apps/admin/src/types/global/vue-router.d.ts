import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    /** 是否固定在 tags-view */
    affix?: boolean
    /** 路由标题，用于显示在侧边栏和面包屑中 */
    title?: string
    /** 路由图标 */
    icon?: string
    /** 是否在侧边栏隐藏 */
    hidden?: boolean
    /** 高亮侧边栏菜单 */
    activeMenu?: string
    /** 是否缓存页面 */
    keepAlive?: boolean
    /** 是否始终显示为根路由 */
    alwaysShow?: boolean
    /** 站内 iframe 页面地址（外链菜单生成路由时写入） */
    link?: string
    /** 打开方式（1 当前页 / 2 新标签页） */
    target?: string
    /** 布局模式（blank 表示无布局页，注册为根级路由，不经过 Layout） */
    layout?: 'layout' | 'blank'
  }
}
