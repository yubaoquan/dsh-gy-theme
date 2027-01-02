# 更新日志

本文件记录每个发布版本中用户可感知的变化，格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [1.2.1] - 2027-01-02

### 修复
- 侧栏当前会话行的凹坑底色比周围浅：宿主给选中行铺的是 14% 强调色，叠在侧栏上会把这一行提亮，看起来像「带暗边的浅块」而不是凹坑；改回侧栏同色，深浅只由内阴影表达
- 新增 `screenshots.json` 声明 6 张预览图，插件市场不再因 README 抽取而只显示 3 张

## [1.2.0] - 2026-12-31

### 新增
- 设置 →「配色」卡新增开关，可隐藏顶栏右上角的预设切换器（默认显示）
- 新增本更新日志

## [1.1.2] - 2026-12-31

### 变更
- 插件描述重写：不再提及其他插件与具体色值，改为材质 / 配色 / 氛围光三条主线；关键词去掉 `lime`，加 `frosted-glass`、`material`

## [1.1.1] - 2026-12-31

### 文档
- 新增英文 README，两份 README 顶部互链

## [1.1.0] - 2026-12-31

### 新增
- 模糊半径「高级」开关：关闭时随各面透明度联动（越透明越清晰），打开后输入框 / 对话框 / 菜单可单独调
- 斜杠菜单深浅色截图；README「材质预设」表格精简

### 变更
- **默认菜单透明度 70% → 65%**
- **全局「模糊半径」滑块改为「高级」模式下才显示**；升级后若找不到原来的模糊滑块，打开「高级」即可
- 菜单面不再受 64% 不透明度上限约束，拉到底可完全实心

### 修复
- 磨砂模式下输入框内弹出的菜单（斜杠菜单 / 选择面板）模糊不生效、后面的文字清晰透出

## [1.0.1] - 2026-12-31

### 修复
- 配色显示与 OKLCH 转换、锁定态色块；合并磨砂设置卡片

[1.2.1]: https://github.com/yubaoquan/dsh-gy-theme/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/yubaoquan/dsh-gy-theme/compare/v1.1.2...v1.2.0
[1.1.2]: https://github.com/yubaoquan/dsh-gy-theme/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/yubaoquan/dsh-gy-theme/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/yubaoquan/dsh-gy-theme/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/yubaoquan/dsh-gy-theme/releases/tag/v1.0.1
