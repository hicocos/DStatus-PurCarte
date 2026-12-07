# DStatus PurCarte Plus

将 YoungYannick 的 PurCarte Plus 磨砂玻璃主题移植到 DStatus 原生访客前台。保留上游 React 界面、卡片、紧凑列表、表格、背景和明暗配色，节点、图表与访问权限来自当前 DStatus 面板。

## 安装

1. 下载 [purcarte-plus-1.3.0.zip](downloads/purcarte-plus-1.3.0.zip)。
2. 使用支持主题 SDK 0.4 的 DStatus 主控（Web 2.26.10 或以上）。在后台「插件」里选择「上传自制主题」，上传 ZIP。
3. 点击「预览」，检查首页、节点详情和网络质量，再按需「启用」。浏览器访问 `?ds_theme=off` 可以查看原前台。

## v1.3.0 更新

- 首页按 DStatus 分组 ID 筛选，多组节点可在各自的组中找到。同名分组显示稳定编号。开机累计和实时网速按当前筛选内的在线节点汇总，各自保留零值与缺数状态。
- 网络质量总览和节点延迟图会保留断档和孤立采样点。全丢包与没有采样分别提示；同名目标可用不同颜色区分。「连接断点」跟随访客偏好。
- 负载、带宽、磁盘、延迟图使用面板业务时区。切换时间范围会保留已选的流量视图。流量明细补上入站、出站、剩余额度和主控给出的精度说明。
- 地区地图跟随主控的二维或三维设置，打开时才加载。缺少 WebGL 时显示二维地图，地图轮廓加载失败仍可查看地区统计。三维地球的日景、夜景和星空贴图随安装包提供。

## v1.2.0 更新

- 手机点节点卡片的 ⓘ，详情从底部展开。面板使用实色底，关闭键固定，详情可以独立滚动。宽屏保留居中弹窗。手机显示设置也使用独立面板。
- 节点预览按需读取该节点的访客详情。开机累计与本期流量分开展示，网速跟随主控单位。零值、未采样、离线、未启用 SWAP 和不限流量分别显示。
- 完整节点页新增「流量明细」。可以查看主控提供的月度或账期视图、今日用量和下次重置，展开历史可按小时、日、月查看上下行。时段按主控给出的边界和时区显示。
- 延迟图沿用 SDK 的采样时间、缺口和可选范围。同名探测目标可以单独选择。磁盘历史优先用公开挂载 ID 关联分区，同名挂载也能分别切换。
- 已安装旧版的站点需要在 DStatus 后台上传并启用新版 ZIP。GitHub 主分支更新后，主控仍会继续提供当前启用的主题版本。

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
npm test
npm run lint
npm run pack
DSTATUS_TARGET=http://127.0.0.1:5555 npm run dev
```

`downloads/` 中的 ZIP 根目录包含 `manifest.json` 和 `dist/`。SDK 由宿主注入，直接双击 HTML 无法加载面板数据。可选浏览器回归见 [scripts/test-node-preview.py](scripts/test-node-preview.py)，脚本开头列出依赖和运行命令。

## 来源与许可

UI 源自 [YoungYannick/komari-theme-purcarte-plus](https://github.com/YoungYannick/komari-theme-purcarte-plus/tree/fd9a13d1651a71a7b0bec9b48aac9211ef4a6a30)，基于 [Montia37/komari-theme-purcarte](https://github.com/Montia37/komari-theme-purcarte)。原作者的 [MIT 许可](LICENSE) 随源码及安装包提供。DStatus SDK 类型来自官方 `dstatus` 开发模板。DStatus 公开数据说明见[官方文档](https://docs.vps.mom/public-api)。

三维地球贴图来自 Solar System Scope，银河全景来自 ESO / S. Brunier，均按 CC BY 4.0 授权。缩小并转换为 WebP 后随主题分发。[素材来源与许可](public/licenses/globe.txt)
