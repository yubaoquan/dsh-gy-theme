# dsh-gy-theme

一套给 [DeepSeek Harness](https://github.com/deepseek-ai)（DSH）换肤的插件：**青绿强调色 + 黛蓝底色**，配一套克制的轻拟物质感——激活处压成凹坑、主行动按钮凸起，深浅色自动跟随。

主要特点：

- **15 套预设配色**（绿豆 / 黛蓝 / 朱砂 … 取自莫兰迪色系，深浅两档前景都按对比度校准），顶栏一键切换，也可自定义任意 CSS 颜色
- **两种材质**：磨砂（默认，输入框 / 对话框 / 菜单变成可调透明度与模糊的玻璃，输入框里敲 `/` 弹出的指令菜单也是）与黏土（只有软拟物阴影）
- **氛围光**：画布角落一抹预设色微光向对角过渡，方向与强度可调
- **鲸鱼动效**：左上角 logo 可选摇摆或旋转
- 只改颜色与质感，不改字体、布局与宿主功能；关闭插件即全部恢复

## 截图

| 深色 | 浅色 |
| --- | --- |
| ![深色模式](assets/dark.png) | ![浅色模式](assets/light.png) |

| 斜杠菜单（深色） | 斜杠菜单（浅色） |
| --- | --- |
| ![斜杠菜单深色](assets/slash-menu-dark.png) | ![斜杠菜单浅色](assets/slash-menu-light.png) |

输入框里敲 `/` 弹出的指令菜单：浮在对话内容之上的面都是磨砂玻璃，后面的字糊成光带而不是清晰透出。

设置 → 外观与材质：材质 / 配色 / 透明度在第一屏，氛围光 / 模糊半径（「高级」打开后显示）/ 鲸鱼动效在下方。

| 设置（上半） | 设置（下半） |
| --- | --- |
| ![设置面板上半](assets/settings1.png) | ![设置面板下半](assets/settings2.png) |

## 材质预设

设置 → 外观与材质：

| 设置项 | 作用 |
| --- | --- |
| 材质 | 黏土 / 磨砂（默认）。磨砂把浮在内容之上的面——输入框、对话框、菜单——变成磨砂玻璃 |
| 阴影强度 | 0–200%，0 为扁平，100 为基准 |
| 配色 | 15 套预设或「自定义」；预设下颜色锁定，选「自定义」后可编辑前景色（强调色）与背景色（底色调），接受任意 CSS 颜色 |
| 透明度 | 仅磨砂：输入框 / 对话框 / 菜单各一个滑块，数值越高越透明，100% 为清玻璃。模糊默认随透明度联动（越透明越清晰），打开「高级」可单独调三个模糊半径 |
| 氛围光 | 仅磨砂：开关、光斑所在角（四个方向）、强度 |
| 鲸鱼动效 | 开关；摇摆（角度 / 速度）或旋转（方向 / 间隔 / 速度） |

所有设置存在浏览器本地，跨标签页自动同步。

## 安装

要求 DSH `0.4.1-alpha.1` 及以上 0.4.x（见 `engines.dsh`）。

方式一：在 DSH 会话里安装本地目录（推荐）：

```text
plugin_manager install_bundle target=<本目录的绝对路径>
```

方式二：命令行

```powershell
dsh plugin --profile desktop add <本目录的绝对路径>
```

方式三：图形界面「插件 → 添加插件」里填本目录路径。

装好后一般即时生效（客户端 HMR），未见变化时整页刷新；禁用 / 启用会重新挂载 token 覆盖层。

## 自定义

颜色集中在 `client.js` 的常量与 `TOKENS` 表，质感集中在 CSS ② 的变量里：

- 加一套预设：在 `COLOR_PRESETS` 里加一行（id / 中英文名 / accent / accentLight / bg），再在词典里加 `'preset.<id>'`，顶栏下拉与设置下拉都会自动出现；
- 换默认预设：改 `COLOR_DEFAULT`（当前为第一项「绿豆」）；`ACCENT` / `BG` 的派生关系在常量块顶部；
- 调底色深浅：改 `TOKENS` 表 ⑦ 里 `navy()` / `navyL()` 的亮度参数；
- 调凸起 / 凹坑的基准强弱（强度 100% 时的值）：改 CSS ② 里 `wa()` / `ba()` / `px()` 的参数，或 CSS ⑥ 的输入坑参数；所有值都随强度滑块缩放；
- 不想要某一处质感：删掉 CSS ③（新会话）/ ④（侧栏树）/ ⑤（面板行）/ ⑥（输入卡凹坑）/ ⑦（坑内圆键）对应那段；调层级投影强弱改 `--gy-elev-color`，不想要就删掉 CSS ⑨；
- 磨砂下输入卡的模糊写在 `[data-composer-card]::before` 上而不是卡片本身：卡片一旦自带 backdrop-filter 就成为 backdrop root，宿主挂在卡内、不 Portal 的斜杠菜单 / 弹出选择面板的模糊便采不到背后的内容，退化成「半透明 + 无模糊」。要调输入卡的磨砂只改 `::before` 那段，别挪回卡片；
- 关闭「高级」时模糊半径随透明度联动：各面模糊 = 不透明度 × 系数，系数在 `GLASS_BLUR_LINK`（输入框 .25 / 对话框 .1 / 菜单 .17；默认不透明度下约为 5 / 5 / 6px）；想让中间段更糊就调大对应项；
- 不想要警示色变成琥珀：删掉 `TOKENS` 表里的 ⑥；不想要滚动条变色：删掉 `TOKENS` 表里的 ⑤（scrollbar 四行）；
- 加一种材质：在 `client.js` 的 `MATERIAL_IDS` / `MATERIAL_DICTS` 里加 id 与中英文案，再在 CSS ⑩ 写一个 `body[data-gy-material="<id>"]` 规则块。
- 设置分区靠 `settings.section` slot 注册（id `gy-material`、order 15、label 是跟随语言的 thunk）；顶栏切换器靠 `conversation.session.header.utilities` list slot（id `gy-preset-switch`、order −5）。两者的 `inject` 都必须是「返回 props 的函数」——传普通对象会被 slots 层静默跳过（组件不渲染、不报错）。排版沿用宿主 GeneralSection 的 h2 + 分组卡片结构。

改完一般即时生效（客户端 HMR），未见变化时整页刷新；不需要重启 DSH。

## 致谢与许可

强调色 `#84c840` 取自 [SkyWingDN/dsh-fairy-zzz](https://github.com/SkyWingDN/dsh-fairy-zzz)，凹坑思路来自 [Lhy723/dsh-neu-theme](https://github.com/Lhy723/dsh-neu-theme)；除「绿豆」外的 14 套预设配色（黛蓝 / 朱砂 / 桃夭 …）均取自 [webkubor/dsh-bloom-theme](https://github.com/webkubor/dsh-bloom-theme) 的莫兰迪配色。均只参考颜色值与公式，未复用其代码与素材。

MIT
