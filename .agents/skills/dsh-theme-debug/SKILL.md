---

name: dsh-theme-debug
description: 调试 DSH 主题插件（dsh-gy-theme）时使用：改了 client.js 页面没变化、要查某个弹层 / 菜单 / 面板的 DOM 与样式、要给宿主组件写覆盖选择器、怀疑 HMR 坏了、要用 computer-use 或 DevTools 控制台验证效果。包含 DPR 坐标换算、DevTools 控制台的操作方式、「改了没生效」的排查顺序与选择器原则。
---

# 调试 DSH 主题插件（dsh-gy-theme）

这个插件的 `client.js` 同时包含 JS 和一大段 CSS 字符串，通过 `window.__ModuleLoader__.load` 注入到 DSH 的 webview。调试时看不见 DOM、不能直接 F12（要开 DevTools 窗口）、截图坐标和页面坐标不一致，下面是踩过坑之后总结的正确做法。

## 一、「改了没生效」先证明代码有没有加载，不要先怀疑 HMR

HMR 基本是可靠的。曾连续十几轮以为 HMR 挂了、重启 DSH、反复改选择器，最后发现每一轮都是选择器本身写错，而代码从头到尾都是最新的。

**第一步永远是**：在 DevTools 控制台（见第二节）跑

```js
const s = document.querySelector('style[data-plugin="dsh-gy-theme"]');
s.textContent.includes('<你刚加的某个特征字符串>')   // true = 新代码已加载
```

- 返回 `true` → 代码是新的，问题在你的选择器 / 规则，继续查 DOM。
- 返回 `false` → 才是加载问题；此时托盘退出 DSH（不是关窗口，Electron 关窗不退出进程）再开。

**不要用「在 JS 里加诊断代码写 localStorage / 改 title / 画探针条」来验证加载**——这些手段本身依赖 HMR 把 JS 推进去，一旦你怀疑 HMR，它们就不可信；而且 DSH 的窗口标题是宿主设的，`document.title` 不会显示。

## 二、用 DevTools 控制台查 DOM：坐标必须除以 DPR

`Ctrl+Shift+I` 打开的是独立 DevTools 窗口。**截图坐标是物理像素，`elementFromPoint` 用的是 CSS 像素**，本机 DPR = 1.25（截图 1603 宽 ↔ 视口 1282 宽），不换算就是点在页面外，返回空数组却看起来像「元素不存在」。

```js
// 先拿 DPR 和视口，再换算
JSON.stringify({ vp: [innerWidth, innerHeight], dpr: devicePixelRatio })
// 截图坐标 (sx, sy) → 页面坐标 (sx / dpr, sy / dpr)
document.elementsFromPoint(sx / devicePixelRatio, sy / devicePixelRatio)
  .slice(0, 8)
  .map(e => e.tagName.toLowerCase()
    + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ').filter(Boolean).slice(0, 2).join('.') : '')
    + (e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label').slice(0, 10) + ']' : '')
    + (e.dataset && Object.keys(e.dataset).length ? '[d:' + Object.keys(e.dataset).join(',') + ']' : '')
    + '{bg=' + getComputedStyle(e).backgroundColor + ',pos=' + getComputedStyle(e).position + '}')
```

用 `elementsFromPoint`（复数）取整条层级栈，不要用 `elementFromPoint`——后者只给最上面一个，而**画底色的往往不是最上层**（文字层透明，底色在父级）。找「第一个 bg 不是 `rgba(0, 0, 0, 0)` 的元素」就是真正画面的那一层。

**操作控制台的坑**：

- DevTools 窗口要有焦点才能键入。`typeText` 逐键输入在 DevTools 里经常丢字，改用 **`paste`**（走剪贴板，不依赖逐键）。
- 弹层 / 菜单类 UI **失焦即关**：切到 DevTools 的那一刻它就没了。不要「开面板 → 切窗口 → 查」，改成**在控制台先布置轮询，再去主窗口开面板**：

```js
// 控制台里布置：按几何特征轮询，抓到就 console.log（日志留在控制台，不怕面板关闭）
(() => {
  const t = setInterval(() => {
    for (const e of document.querySelectorAll('*')) {
      const cs = getComputedStyle(e), c = cs.backgroundColor;
      if (!c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent') continue;
      const r = e.getBoundingClientRect();
      if (r.width < 250 || r.width > 520 || r.height < 120 || r.height > 400) continue; // 按目标尺寸收窄
      clearInterval(t);
      console.log('FOUND', JSON.stringify({ tag: e.tagName, cls: String(e.className).slice(0, 50), bgRaw: c,
        blur: cs.backdropFilter, rect: [r.x, r.y, r.width, r.height].map(Math.round),
        chain: [e.parentElement, e.parentElement.parentElement, e.parentElement.parentElement.parentElement]
          .map(x => x.tagName + '.' + String(x.className).slice(0, 30) + '[' + Array.from(x.attributes).map(a => a.name).join(',') + ']') }));
      return;
    }
  }, 40);
  setTimeout(() => clearInterval(t), 90000);
  return 'armed';
})()
```

  然后到主窗口用 computer-use（或让用户手动）打开面板。轮询条件别绑死颜色字符串（`oklch(... / 0.5)`、`color(srgb … / .5)` 格式很多），用**几何 + 非透明**最稳。

- 用 computer-use 点主窗口前先 `getScreenshot`（新窗口要先截一张才允许坐标点击）；点了主窗口再切 DevTools，面板会关。

## 三、选择器：用稳定属性，不用哈希类名，更不要猜容器

宿主的 CSS Modules 类名是构建哈希（`KrldvW_surface`、`_2ImnHa_panel`），DSH 一升级就变。主题里约定用 **`class*='_surface'` 这种后缀匹配**，或者更好的——**`data-*` / `aria-*` 属性**：

```css
/* 好：宿主稳定属性 */
body[data-gy-material="glass"] aside[data-session-panel] { … }
[data-slot="sidebar.workspaces"] [role="treeitem"][aria-selected="true"] { … }
button[class*='_panelRow'][aria-current="page"] { … }

/* 不好：猜容器 */
[data-documentPortal] section[aria-label] > [class*='_layer'] > [class*='_surface']   /* 这个面板根本不在 documentPortal 里 */
```

写之前先在控制台用 `el.matches('你的选择器')` 验证一次，再用 `el.closest(...)` 看它真正挂在哪。

**一个弹层 ≠ 一个组件**：顶栏「≡」的会话面板、左上角的预览卡、右栏，三者尺寸相近、都在右上象限，第一次 `elementFromPoint` 抓到的很可能是叠在下面的另一个。抓到结果后要核对 `aria-label` / 尺寸 / 位置和截图是否吻合。

## 四、验证样式：注入测试，不要改文件等 HMR

选定选择器后，先在控制台注入一条同样的规则，立刻读 `getComputedStyle`：

```js
(() => {
  const st = document.createElement('style');
  st.textContent = 'body[data-gy-material=glass] aside[data-session-panel]{background-color:color-mix(in srgb,var(--gy-solid-layer-2) 50%,transparent)!important;backdrop-filter:blur(5px)}';
  document.head.appendChild(st);
  const a = document.querySelector('aside[data-session-panel]'), cs = getComputedStyle(a);
  return JSON.stringify({ matched: a.matches('body[data-gy-material=glass] aside[data-session-panel]'), bg: cs.backgroundColor, blur: cs.backdropFilter });
})()
```

`matched: true` 且 `bg` 含 `/ 0.5)`、`blur` 有值，就说明选择器和规则都对，再写进 `client.js`。验证完把注入的 style 删掉（或刷新）。

## 五、量颜色判断「是不是半透明」

对同一块面板取内部两三个点，再取面板外、同一 x 的上下各一点：

- 面板内部各点**完全一致**、外部上下亮度不同 → **实色**（半透明会把上下的差异透进来）。
- 面板内部随位置变化 → 已经是半透明，只是没模糊 / 没内容可透，看起来像实色。

用 PIL 读像素即可，不要凭截图目测。

## 六、排查顺序（照这个顺序，别跳）

1. 控制台确认 `style[data-plugin]` 含新特征 → 排除加载问题。
2. 控制台拿 `devicePixelRatio`，换算坐标，`elementsFromPoint` 取真实层级。
3. 核对抓到的元素 `aria-label` / 尺寸和截图吻合（防张冠李戴）。
4. 用稳定属性写选择器，`el.matches` 验证。
5. 控制台注入规则，读 `getComputedStyle`。
6. 写进 `client.js`，`node --check`，截图 / 量像素复核。
7. 发版前确认 `client.js` 里没有残留的 `TEMP-DIAG` / `PROBE`。
