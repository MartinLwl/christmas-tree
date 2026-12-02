# 星愿圣诞树

- `index.html`：优化版互动圣诞树
- `camera.html`：全屏相机手势版，轻触树顶星星切换圣诞树 / 远方星空；点击星空触发流星，附近星星闪烁后换色；张手散开、握拳聚拢、左右移动旋转、捏合换色。
- `assets/hands/`：随网站托管的 MediaPipe 识别资源，不依赖外部模型 CDN。

## GitHub Pages

仓库设置中打开 **Settings → Pages → Deploy from a branch → main → / (root)**。

相机版需要 HTTPS，并建议在系统 Safari 或 Chrome 中打开。

请连同 `assets` 目录一起部署。相机只在访问者本机运行；切换到后台会自动关闭。第三方资源版权见 `THIRD_PARTY_NOTICES.md`。

相机不显示预览画面，底部绿点和图标表示已识别手掌。使用独立的识别循环和按有效帧投票的触发逻辑，以适应较慢设备；没有识别结果时会明确提示，不会仅显示“相机已开启”。
