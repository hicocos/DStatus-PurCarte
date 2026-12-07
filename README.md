# DStatus PurCarte Plus

将 YoungYannick 的 PurCarte Plus 磨砂玻璃主题移植到 DStatus 原生访客前台。保留上游 React 界面、卡片、紧凑列表、表格、背景和明暗配色，节点、图表与访问权限来自当前 DStatus 面板。

## 安装

1. 下载 [purcarte-plus-1.1.0.zip](downloads/purcarte-plus-1.1.0.zip)。
2. 使用支持主题 SDK 0.4 的 DStatus 主控（Web 2.26.10 或以上）。在后台「插件」里选择「上传自制主题」，上传 ZIP。
3. 点击「预览」，检查首页、节点详情和网络质量，再按需「启用」。浏览器访问 `?ds_theme=off` 可以查看原前台。

## v1.1.0 更新

- 移除高级搜索。点顶栏放大镜即可按名称、地区、分组、标签或系统搜索。多个关键词用空格隔开，例如 `东京 Debian`。列表显示匹配数量，支持一键清空。
- 顶栏可直接切换网格、紧凑与表格视图。手机上的节点预览可滚动，关闭后焦点回到原节点；长名称和 CPU 型号在详情页会自动换行。
- 节点详情的时间按钮按屏宽排列，支持单手点选。首页按屏宽下载默认壁纸，详情图表和其他语言按需加载。
- 主题 ID 仍为 `purcarte-plus`，升级时在 DStatus 后台上传新版 ZIP 即可预览。

## 功能

- 首页支持布局切换、搜索、分组和排序。实时状态与资源来自 DStatus 的访客数据，分享节点通过分享入口读取。
- 节点详情提供资源与带宽趋势、磁盘历史和分线路延迟。网络质量总览使用面板公开的探测目标和时间范围。缺失指标显示为空值。
- 站点名称、访客导航和访问资格由面板管理。主题内的显示偏好保存在访客浏览器中。首页、节点详情和网络质量使用此主题，其他页面由面板接管。
- 原 Komari 管理后台的主题设置、登录协议和 RPC 接口属于另一套服务。此版本通过 DStatus 注入的 SDK 访问数据，无需填写域名、密钥或安装额外的节点程序。

## 本地开发和打包

环境需 Node.js 22.12 或更新版本、Yarn 1.22 和 zip。开发预览需要一台支持主题 SDK 的 DStatus 面板。

```sh
corepack yarn install --frozen-lockfile
DSTATUS_TARGET=http://127.0.0.1:5555 npm run dev
npm run pack
```

`downloads/` 中的 ZIP 根目录包含 `manifest.json` 和 `dist/`。SDK 由宿主注入，直接双击 HTML 无法加载面板数据。

## 来源与许可

UI 源自 [YoungYannick/komari-theme-purcarte-plus](https://github.com/YoungYannick/komari-theme-purcarte-plus/tree/fd9a13d1651a71a7b0bec9b48aac9211ef4a6a30)，基于 [Montia37/komari-theme-purcarte](https://github.com/Montia37/komari-theme-purcarte)。原作者的 [MIT 许可](LICENSE) 随源码及安装包提供。DStatus SDK 类型来自官方 `dstatus` 开发模板。DStatus 公开数据说明见[官方文档](https://docs.vps.mom/public-api)。
