# 鸭力欧制造 · Duck Force

纯静态网页游戏，无需后端、无需构建，所有文件直接由 CDN 托管。

## 部署
Cloudflare Pages / GitHub Pages 均可：
- 构建命令：留空（无构建）
- 输出目录（构建产物目录）：留空或填 `.`（仓库根目录即站点根目录）
- 运行目录 / 发布目录：`/`

入口文件：`index.html`（首页）、`play.html`（游玩）、`editor.html`（造关）。

## 目录
- `index.html` / `play.html` / `editor.html` 三个页面入口
- `js/dist/bundle.js` 全部游戏代码（已打包，页面只引用这一个 js）
- `css/` 样式
- `assets/` 可选图片素材（页面不强制依赖）

## 说明
不含任何任天堂素材，鸭子零件全部自绘。存档使用浏览器 localStorage，不上传服务器。
