# 岁寒三友 · DStatus Winter Trio

DStatus 访客主题，移植自 [52Lxcloud 的 Monitor Winter Trio](https://github.com/52Lxcloud/monitor-winter-trio)。保留宣纸、玄墨两套配色和竹、梅、松三种画卷。竹景看实时概况，梅景可按地图筛选地区，松景展示集群资源和线路情况。支持桌面卡片与列表、手机布局、分组搜索、节点详情、资源历史、磁盘历史和网络延迟。

![岁寒三友的竹景首页，使用示例节点](screenshots/home.webp)

## 安装到 DStatus

1. 下载 [winter-trio-1.0.0.zip](https://github.com/hicocos/DStatus-winter-trio/raw/refs/heads/main/downloads/winter-trio-1.0.0.zip)。
2. 登录 DStatus 后台，进入 **插件 → 上传自制主题**（`/admin/plugins`），上传这个 ZIP。
3. 点击 **预览** 查看本站数据。确认后点击 **启用**。需要对照官方界面时，在页面地址加上 `?ds_theme=off`。

主题包声明的最低 Web 版本为 `2.26.10`，面板需要提供 `/_theme-sdk/v0.js`。原生模式接管访客首页和节点详情。站点导航、权限、分享和品牌配置由宿主提供。独立网络质量页、服务状态页沿用面板界面，节点 IP 信息及路由追踪入口按面板配置打开官方详情。

## 数据展示

- 首页按面板顺序显示节点。节点 ID 保留原始字符串，多分组节点可以在所属的各个分组找到。
- 资源曲线使用 DStatus 上报的 CPU、内存、SWAP 百分比，以及上行和下行速率。磁盘历史按挂载点展示。图表只绘制接口返回的采样。
- 当天流量显示 DStatus 提供的合计。套餐流量、永久到期、流量不限、暂未上报等状态分别处理。价格取自公开购买参考价，显示金额时不会访问账单后台。
- 网络线路优先识别电信、联通和移动，按面板公开的目标与时间范围显示。站点设置、节点权限或套餐可能限制某些图表。
- 独立模式通过同源公开接口获取数据。节点列表通常每 5 秒刷新，切到后台会暂停。临时断线提示数据可能过期，遇到访问权限撤销会清除旧节点。

## 在 Debian 上开发

需要 Node.js 24、npm 和系统的 `zip` 命令。进入仓库后运行：

```bash
npm ci
DSTATUS_TARGET=https://你的面板域名 npm run dev:native
```

默认开发地址为 `http://localhost:5173`。原生预览从指定面板加载访客 SDK、配置和公开数据，开发代理以匿名身份读取。检验纯公开 API 适配时可运行：

```bash
DSTATUS_TARGET=https://你的面板域名 npm run dev
```

构建和打包：

```bash
npm run lint
npm test
npm run pack
unzip -t downloads/winter-trio-1.0.0.zip
```

`dist/` 是构建后的静态站点，`downloads/` 是 DStatus 可安装的 ZIP。需要独立部署时，将 `dist/` 放入静态目录，将同源的以下路径反向代理到 DStatus **面板源站或公开前端域名**。只读公开请求即可，向上游移除 Cookie 和 Authorization。独立模式的节点链接使用 URL 片段，支持子目录和刷新。面板后台上传 ZIP 无需配置这层代理。

| 独立模式的请求 | 用途 |
| --- | --- |
| `GET /api/site-config` | 站点名称、Logo 和页脚 |
| `GET /api/allnode_status` | 全部公开节点的状态、分组、用量 |
| `GET /api/stats/{sid}/bandwidth/history` | 单节点历史资源和带宽 |
| `GET /stats/{sid}/disk-history` | 单节点各挂载点的历史 |
| `GET /api/network-quality/nodes-overview` | 节点线路与延迟历史 |

`src/lib/config.ts` 定义主题默认画卷、题跋、配色和展示选项。访客可在页首切换画卷及配色。更多字段口径和访问限制见 [DStatus 公开 API](https://docs.vps.mom/public-api)。

## 许可

沿用原项目的 [MIT 许可证](LICENSE)。本移植基于上游提交 [1a947b0](https://github.com/52Lxcloud/monitor-winter-trio/commit/1a947b0d452aae5d4f7afe74a630df865b7447f9)，原作者及第三方素材的署名见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
