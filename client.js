/**
 * dsh-gy-theme 的客户端半边：把 DSH 的强调色换成青绿高亮，底色换成黛蓝。
 *
 * 做三件事，都通过 ctx.effect 登记释放，禁用 / 热重载后不会残留：
 *   1. ctx.theme.overrideTokens —— 在活动主题之上叠一层 token 覆盖：青绿强调色 + 黛蓝底色，深浅色各取一套值；
 *   2. 一段 <style> 补 token 覆盖不到的高亮：::selection 与 caret-color；
 *   3. 同一段 <style> 里的一套轻拟物质感：「新会话」青绿胶囊与输入坑内两个圆键凸起，
 *      当前会话 / 当前页与输入卡是凹坑；左右侧栏、顶栏与左栏的按钮区 / 账号栏是高出来的板块（边缘投影）；
 *      其余行与按钮保持宿主原样。
 *   4. 设置 → 通用 里的「材质预设」行：黏土 / 磨砂两种材质 + 阴影强度滑块（0 为扁平），磨砂另有三个透明度滑块；
 *      模糊半径默认随各面透明度联动，打开「高级」后三个面可单独调。
 *      值存 localStorage（宿主设置网关不对第三方开放），通过 <body data-gy-material> 与 --gy-strength / --gy-glass-* 变量生效。
 *
 * 不渲染 React 组件，不改字体与布局；几何改动只有「新会话」按钮的胶囊圆角。
 * 底色整套换成黛蓝（参考 webkubor/dsh-bloom-theme 的 mist 配色，色相 240）；文字、状态色、遮罩保持宿主原样。
 * 强调色取自 SkyWingDN/dsh-fairy-zzz；凸起 / 凹坑公式由 Lhy723/dsh-neu-theme 的凸起反转而来。
 */
window.__ModuleLoader__.load({
  id: 'dsh-gy-theme',
  factory(require) {
    const PKG = 'dsh-gy-theme';
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;

    /* ---------- 配色常量：全部从用户可选的两个变量派生（设置 → 外观与材质 → 配色） ----------
       --gy-accent 主前景色（强调色），默认青绿 #84c840；--gy-bg 主背景色，默认黛蓝（OKLCH 色相 240）。
       深色档直接用 accent；浅色档用 oklch(from …) 压暗到白底可读；底面色阶用 oklch 相对语法沿用 --gy-bg 的色相 / 彩度。 */
    const ACCENT = 'var(--gy-accent, #84c840)';                                    // accent：深色模式的强调色
    const ACCENT_LIGHT = 'var(--gy-accent-light, var(--gy-accent, #84c840))';       // 浅色模式强调色：预设给校准值，自定义回落到 accent
    // 相对 OKLCH 里亮度加减必须用 0–1 小数（calc(l + 0.06)）：Chromium 不接受 calc(l + 6%)，整条声明会被丢弃、
    // 悬停回落到宿主默认的灰白色。「添加插件」等按钮 hover 颜色不对就是这个原因。
    const ACCENT_HOVER = `oklch(from ${ACCENT} calc(l + 0.06) c h)`;      // 悬停：略亮
    const ACCENT_HOVER_LIGHT = `oklch(from ${ACCENT_LIGHT} calc(l - 0.08) c h)`; // 浅色下按钮悬停：略深
    const OLIVE = `oklch(from ${ACCENT_LIGHT} 40% 0.14 h)`;                  // accent-dim：浅色文字强调（白底可读）
    const OLIVE_DEEP = `oklch(from ${ACCENT} 22% 0.1 h)`;                // 更深一档：浅色下的思考态文字 / 角标底
    const INK = '#0a0b08';                                                        // ink-0：强调色填充上的文字与图标（始终近黑）
    const AMBER = '#ffde00';                                                      // amber：警示（只给语义，不当第二强调色）

    /* ---------- 底色：从主背景色 --gy-bg 派生（默认黛蓝 oklch(24% 0.02 240)） ---------- */
    const BG = 'var(--gy-bg, oklch(24% 0.02 240))';
    /** 深色底面：沿用 --gy-bg 的色相 / 彩度，只改亮度 L（%）；可选不透明度 A。 @param {number} L @param {number} _C 占位，彩度始终取自 --gy-bg @param {number} [A] */
    const navy = (L, _C, A = 1) => 'oklch(from ' + BG + ' ' + L + '% c h' + (A < 1 ? ' / ' + A : '') + ')';
    /** 浅色底面：同上，彩度压到原值一半（浅色底彩度要低，否则发紫）。 */
    const navyL = (L, _C, A = 1) => 'oklch(from ' + BG + ' ' + L + '% calc(c * 0.5) h' + (A < 1 ? ' / ' + A : '') + ')';
    /** 底色的低透明度版（深色描边 / 悬停 / 骨架）：从 --gy-bg 提亮后取 alpha。 @param {number} a */
    const mist = (a) => `oklch(from ${BG} 70% c h / ${a})`;
    /** 底色的低透明度版（浅色描边 / 悬停）：从 --gy-bg 压暗后取 alpha。 @param {number} a */
    const inkNavy = (a) => `oklch(from ${BG} 30% c h / ${a})`;

    /**
     * 半透明强调色：等价于 rgba(accent, alpha)，用 color-mix 从 --gy-accent 派生。
     * @param {number} alpha 不透明度 0–1。
     * @returns {string} 可直接写进 CSS 的颜色值。
     */
    const tint = (alpha) => `color-mix(in srgb, ${ACCENT} ${Math.round(alpha * 100)}%, transparent)`;

    /* ---------- 主题 token 覆盖层：每个键 = { light, dark } ---------- */
    const TOKENS = {
      /* ① 主强调：焦点环、引用链接、代码搜索匹配、composer 提示边、轨迹轮次高亮、toast 操作 */
      '--dsw-alias-state-business-primary': { light: OLIVE, dark: ACCENT },
      /* 选中底 / 标签底 / 悬停底，青绿 ≤ 22% */
      '--dsw-alias-state-business-tertiary': { light: tint(.22), dark: tint(.14) },
      /* 品牌强调：上传进度条、单选 / 复选框 accent-color、账户卡片勾选描边 */
      '--dsw-alias-brand-primary': { light: OLIVE, dark: ACCENT },
      '--dsw-alias-link': { light: OLIVE, dark: ACCENT },
      /* toast 在深浅两套配色里都是深底，操作色两套都用青绿 */
      '--dsw-alias-toast-action': { light: ACCENT, dark: ACCENT },
      '--dsw-alias-trajectory-accent': { light: OLIVE, dark: ACCENT },
      /* 「新品牌色」：拖放高亮、dock 插入光标、桌面更新提示边框、账户通知图标 */
      '--dsw-alias-brand-primary-new-colorprimary-new-color': { light: OLIVE, dark: ACCENT },
      /* CodeMirror 选区与文档预览选区 */
      '--dsw-alias-bg-document-selection': { light: tint(.4), dark: tint(.4) },

      /* ② 按钮：青绿填充 + 墨色文字（发送键 = button-info-fill + label-on-color） */
      '--dsw-alias-button-primary-fill': { light: ACCENT, dark: ACCENT },
      '--dsw-alias-button-primary-hover': { light: ACCENT_HOVER_LIGHT, dark: ACCENT_HOVER },
      '--dsw-alias-button-info-fill': { light: ACCENT, dark: ACCENT },
      '--dsw-alias-button-info-hover': { light: ACCENT_HOVER_LIGHT, dark: ACCENT_HOVER },
      '--dsw-alias-label-primary-foreground': { light: INK, dark: INK },
      '--dsw-alias-label-on-color': { light: INK, dark: INK },

      /* ③ 深度思考态文字与扫光（默认为蓝，改为青绿同系） */
      '--dsw-alias-label-deep-diving': {
        light: `color-mix(in srgb, ${OLIVE} 70%, ${OLIVE_DEEP})`,
        dark: `color-mix(in srgb, ${ACCENT} 55%, #9aa0a6)`,
      },
      '--dsw-alias-label-deep-diving-shimmer': {
        light: `color-mix(in srgb, ${OLIVE} 30%, ${OLIVE_DEEP})`,
        dark: `color-mix(in srgb, ${ACCENT_HOVER} 65%, ${ACCENT})`,
      },

      /* ④ 强调色上的文字 */
      '--dsw-alias-label-primary-bluish': { light: '#3d5c14', dark: '#eef4f8' },
      /* 「提问」编辑器角标的底：其文字色是 button-info-fill（青绿），浅色下必须用深青绿才可读 */
      '--dsw-specific-sidebar-nav-item-active-accent': { light: OLIVE_DEEP, dark: tint(.14) },

      /* ⑤ 滚动条：深色青绿、浅色墨色（白底上青绿对比不足） */
      '--dsw-alias-scrollbar-bg-l1': { light: 'rgba(16,17,16,0.25)', dark: tint(.35) },
      '--dsw-alias-scrollbar-bg-l2': { light: 'rgba(16,17,16,0.25)', dark: tint(.35) },
      '--dsw-alias-scrollbar-hover-l1': { light: 'rgba(16,17,16,0.45)', dark: tint(.7) },
      '--dsw-alias-scrollbar-hover-l2': { light: 'rgba(16,17,16,0.45)', dark: tint(.7) },

      /* ⑥ 警示：参考调色板里的琥珀，只给语义；成功 / 错误保留宿主绿红；不需要可删除 */
      '--dsw-alias-state-warn-primary': { light: '#8a5a00', dark: AMBER },

      /* ⑦ 黛蓝底色：把宿主整套中性灰底面按色相 240 重调。
         深色 = 彩度 0.02 的岩蓝阶梯（侧栏 22 → 画布 24 → 一级面 28 → 二级面 32 → 三级面 36），
         描边 / 悬停 / 骨架用雾蓝的低透明度；浅色 = 彩度 0.01 的冷白阶梯。
         tooltip / toast / 悬停卡 / 菜单分组头在宿主里两套都是深底，这里两套都给岩蓝；文字、状态色、遮罩不动。 */
      '--dsw-alias-bg-base': { light: navyL(96), dark: navy(24) },
      '--dsw-specific-sidebar-fill': { light: navyL(94.5), dark: navy(22) },
      '--dsw-alias-bg-layer-1': { light: navyL(97.5, 0.008), dark: navy(28) },
      '--dsw-alias-bg-layer-2': { light: navyL(94), dark: navy(32) },
      '--dsw-alias-bg-layer-3': { light: navyL(91, 0.012), dark: navy(36) },
      '--dsw-specific-input-major': { light: navyL(98, 0.006), dark: navy(32) },
      '--dsw-specific-login-input': { light: navyL(98, 0.006), dark: navy(28) },
      '--dsw-alias-bg-document-preview': { light: navyL(93), dark: navy(24) },
      '--dsw-alias-bg-module-platform': { light: navyL(95), dark: navy(34) },
      '--dsw-alias-bg-multi-select': { light: navyL(95), dark: navy(27) },
      '--dsw-alias-bg-overlay': { light: navyL(97, 0.006), dark: navy(36) },
      '--dsw-alias-bg-skeleton': { light: inkNavy(0.06), dark: mist(.10) },
      '--dsw-alias-card-fill': { light: navyL(96.5, 0.008), dark: navy(28) },
      '--dsw-alias-card-fill-hover': { light: navyL(94.5), dark: navy(32) },
      '--dsw-alias-markdown-code-block': { light: navyL(94.5, 0.012), dark: navy(20) },
      '--dsw-alias-markdown-code-block-banner': { light: navyL(96, 0.01), dark: navy(22) },
      '--dsw-alias-markdown-inline-code': { light: navyL(93.5, 0.012), dark: navy(30) },
      '--dsw-alias-markdown-code-segment-selected': { light: navyL(99, 0.004), dark: navy(28) },
      '--dsw-alias-markdown-code-segment-unselected': { light: navyL(95, 0.01), dark: navy(20) },
      '--dsw-alias-markdown-tag': { light: navyL(95, 0.01), dark: navy(27) },
      '--dsw-alias-markdown-placeholder': { light: navyL(95), dark: navy(30) },
      '--dsw-alias-markdown-citation': { light: navyL(93.5, 0.012), dark: navy(30) },
      /* 菜单面保持宿主同等的半透明（深 .64 / 浅 .7），只换色 */
      '--dsw-menu-surface-fill': { light: navyL(97, 0.006, 0.7), dark: navy(30, 0.02, 0.64) },
      '--dsw-alias-menu-group-header-fill': { light: navyL(97, 0.006, 0.94), dark: navy(30, 0.02, 0.94) },
      '--dsw-specific-selector': { light: navyL(95), dark: navy(32) },
      '--dsw-specific-tip': { light: navyL(95), dark: navy(32) },
      '--dsw-alias-tooltip-bg': { light: navy(30), dark: navy(30) },
      '--dsw-alias-toast-bg': { light: navy(30), dark: navy(30) },
      '--dsw-alias-hovercard-bg': { light: navy(32), dark: navy(32) },
      '--dsw-alias-button-elevated-fill': { light: navyL(98, 0.006), dark: navy(32) },
      '--dsw-alias-button-floating-fill': { light: navyL(99, 0.004), dark: navy(30) },
      '--dsw-alias-button-floating-hover': { light: navyL(96), dark: navy(34) },
      '--dsw-alias-button-ghost-active-fill': { light: navyL(94), dark: navy(30) },
      '--dsw-alias-button-ghost-active-hover': { light: navyL(92, 0.012), dark: navy(36) },
      '--dsw-alias-button-ghost-active-border': { light: navyL(60, 0.02), dark: mist(.55) },
      '--dsw-alias-button-primary-dimmed': { light: navyL(94), dark: navy(36) },
      '--dsw-alias-interactive-bg-hover': { light: inkNavy(0.06), dark: mist(.08) },
      '--dsw-alias-interactive-bg-hover-solid': { light: navyL(94), dark: navy(32) },
      '--dsw-alias-interactive-bg-active': { light: inkNavy(0.10), dark: mist(.14) },
      '--dsw-alias-interactive-bg-hover-accent': { light: inkNavy(0.14), dark: mist(.22) },
      '--dsw-alias-border-l1': { light: inkNavy(0.06), dark: mist(.10) },
      '--dsw-alias-border-l2': { light: inkNavy(0.12), dark: mist(.18) },
      '--dsw-alias-border-l2-darkmode-thin': { light: inkNavy(0.06), dark: mist(.10) },
      '--dsw-alias-border-l3': { light: inkNavy(0.16), dark: mist(.28) },
      '--dsw-alias-border-l4': { light: inkNavy(0.20), dark: mist(.40) },
      '--dsw-alias-border-inverted': { light: inkNavy(0.06), dark: mist(.08) },
      '--dsw-alias-border-inverted2': { light: inkNavy(0.08), dark: mist(.12) },
      '--dsw-alias-border-selected': { light: navyL(60, 0.02), dark: mist(.55) },
      '--dsw-specific-sidebar-nav-item-active': { light: navyL(93), dark: navy(28) },
      '--dsw-specific-bubble': { light: navyL(94, 0.012), dark: navy(28) },
      '--dsw-specific-bubble-highlight': { light: navyL(90, 0.016), dark: navy(32) },
    };
    /* ---------- 配色：预设方案（取自 dsh-bloom-theme 的 14 套莫兰迪配色）+ 自定义，存 localStorage，
       写成 <body> 上的 --gy-accent / --gy-accent-light / --gy-bg ---------- */
    const COLOR_KEY = 'dsh-gy-theme.colors';
    /** 预设：accent = 深色模式前景，accentLight = 浅色模式前景（bloom 按 WCAG AA 校准过），bg = 背景色（OKLCH）。 */
    const COLOR_PRESETS = [
      { id: 'mungbean',   zh: '绿豆', en: 'Mung Bean',  accent: '#84c840', accentLight: 'oklch(50% 0.13 132)', bg: 'oklch(24% 0.02 240)' }, // 默认；accentLight 沿用青柠色相 132°，压暗到浅色底可读（原先错用黛蓝的 240°）
      { id: 'mist',       zh: '黛蓝', en: 'Mist',        accent: 'oklch(72% 0.12 240)', accentLight: 'oklch(50% 0.08 240)', bg: 'oklch(28% 0.02 240)' }, // dsh-bloom-theme 原始值
      { id: 'cinnabar',   zh: '朱砂', en: 'Cinnabar',    accent: 'oklch(72% 0.12 25)',  accentLight: 'oklch(55% 0.18 25)',  bg: 'oklch(28% 0.02 25)' },
      { id: 'petal',      zh: '桃夭', en: 'Petal',       accent: 'oklch(75% 0.18 350)', accentLight: 'oklch(58% 0.22 350)', bg: 'oklch(28% 0.02 350)' },
      { id: 'ripple',     zh: '天青', en: 'Ripple',      accent: 'oklch(75% 0.12 195)', accentLight: 'oklch(51% 0.12 195)', bg: 'oklch(20% 0.02 195)' },
      { id: 'sage',       zh: '竹青', en: 'Sage',        accent: 'oklch(71.9% 0.12 115)', accentLight: 'oklch(54.1% 0.111 115)', bg: 'oklch(20% 0.019 113)' },
      { id: 'stone',      zh: '赭石', en: 'Stone',       accent: 'oklch(75% 0.12 30)',  accentLight: 'oklch(49.9% 0.06 29)', bg: 'oklch(20.1% 0.019 30)' },
      { id: 'lapis',      zh: '青金', en: 'Lapis',       accent: 'oklch(74% 0.1 255)',  accentLight: 'oklch(50% 0.13 258)', bg: 'oklch(23.1% 0.019 249)' },
      { id: 'amber',      zh: '琥珀', en: 'Amber',       accent: 'oklch(78% 0.11 70)',  accentLight: 'oklch(55.5% 0.12 70)', bg: 'oklch(26% 0.018 60)' },
      { id: 'lavender',   zh: '青莲', en: 'Lavender',    accent: 'oklch(75% 0.11 295)', accentLight: 'oklch(52% 0.11 295)', bg: 'oklch(26% 0.02 295)' },
      { id: 'mint',       zh: '草色', en: 'Mint',        accent: 'oklch(82% 0.12 160)', accentLight: 'oklch(51% 0.1 160)',  bg: 'oklch(24% 0.012 165)' },
      { id: 'tangerine',  zh: '橙黄', en: 'Tangerine',   accent: 'oklch(73% 0.17 50)',  accentLight: 'oklch(55% 0.16 47)',  bg: 'oklch(24% 0.01 50)' },
      { id: 'silverrose', zh: '银红', en: 'Silver Rose', accent: 'oklch(78% 0.1 320)',  accentLight: 'oklch(50% 0.1 320)',  bg: 'oklch(23% 0.01 320)' },
      { id: 'dawn',       zh: '粉霞', en: 'Dawn',        accent: 'oklch(78% 0.13 8)',   accentLight: 'oklch(51% 0.15 8)',   bg: 'oklch(24% 0.012 8)' },
      { id: 'osmanthus',  zh: '轻黄', en: 'Osmanthus',   accent: 'oklch(86% 0.14 98)',  accentLight: 'oklch(50% 0.12 98)',  bg: 'oklch(24% 0.008 95)' },
    ];
    const COLOR_DEFAULT = COLOR_PRESETS[0]; // 默认：绿豆
    const colorListeners = new Set();

    /** 按 id 找预设。 @param {string} id @returns {object|undefined} */
    const presetById = (id) => COLOR_PRESETS.find((p) => p.id === id);

    /** 取一个用于解析颜色的 2D 上下文（canvas 把任意 CSS 颜色规整为 #rrggbb / rgba()）。 @returns {CanvasRenderingContext2D | null} */
    function colorContext() {
      try { const c = document.createElement('canvas'); c.width = 1; c.height = 1; return c.getContext('2d', { willReadFrequently: true }); } catch { return null; }
    }

    /** 校验一个 CSS 颜色字符串是否可用（用 canvas 解析，无效返回 false）。 @param {string} v @returns {boolean} */
    function isColor(v) {
      if (typeof v !== 'string' || v.length === 0 || v.length > 64) return false;
      const ctx = colorContext();
      if (!ctx) return /^#[0-9a-f]{6}$/i.test(v);
      ctx.fillStyle = '#000'; ctx.fillStyle = v;
      return ctx.fillStyle !== '#000' || /^#000/i.test(v);
    }

    /** 把任意合法 CSS 颜色规整为 #rrggbb（无效返回 ''）。显示用；存储走 toOklch。 @param {string} v @returns {string} */
    function toHex(v) {
      if (typeof v !== 'string') return '';
      const s = v.trim();
      const m = /^#([0-9a-f]{6})$/i.exec(s);
      if (m) return '#' + m[1].toLowerCase();
      const ctx = colorContext();
      if (!ctx || !isColor(s)) return '';
      // 用一个不可能被用户输入的哨兵色做前置值：无效字符串不会改变 fillStyle，据此判定解析失败
      ctx.fillStyle = '#010203'; ctx.fillStyle = s;
      if (ctx.fillStyle === '#010203') return '';
      const m2 = /^#([0-9a-f]{6})$/i.exec(ctx.fillStyle);
      if (m2) return '#' + m2[1].toLowerCase();
      // canvas 对 oklch() / color() 等新语法只做校验、不规整为 hex，fillStyle 会原样返回。
      // 改为真画一个像素再读回 RGB——这是唯一可靠的「任意 CSS 颜色 → sRGB」转换。
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = s; ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
    }
    /** sRGB 十六进制 → OKLCH 字符串 oklch(L% C H)，三位小数。存储用：面层派生依赖 oklch(from var(--gy-bg) …) 相对语法。 @param {string} hex #rrggbb @returns {string} */
    function toOklch(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex);
      if (!m) return hex;
      const n = parseInt(m[1], 16);
      const srgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      const [r, g, b] = srgb;
      const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
      const mm = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
      const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
      const l3 = Math.cbrt(l), m3 = Math.cbrt(mm), s3 = Math.cbrt(s);
      const L = 0.2104542553 * l3 + 0.7936177850 * m3 - 0.0040720468 * s3;
      const A = 1.9779984951 * l3 - 2.4285922050 * m3 + 0.4505937099 * s3;
      const B = 0.0259040371 * l3 + 0.7827717662 * m3 - 0.8086757660 * s3;
      const C = Math.sqrt(A * A + B * B);
      let H = (Math.atan2(B, A) * 180) / Math.PI;
      if (H < 0) H += 360;
      const r3 = (x) => Math.round(x * 1000) / 1000;
      return `oklch(${r3(L * 100)}% ${r3(C)} ${r3(H)})`;
    }

    /**
     * 读取配色：{ preset, accent, accentLight, bg }。preset 为 'custom' 时三个颜色都可编辑；
     * 为预设 id 时颜色锁定为预设值。旧数据（无 preset 字段）按值匹配预设，匹配不上归 custom。
     * @returns {{preset: string, accent: string, accentLight: string, bg: string}}
     */
    function readColors() {
      const out = { preset: COLOR_DEFAULT.id, accent: COLOR_DEFAULT.accent, accentLight: COLOR_DEFAULT.accentLight, bg: COLOR_DEFAULT.bg };
      try {
        let raw = JSON.parse(localStorage.getItem(COLOR_KEY) || 'null');
        if (raw && typeof raw === 'object') {
          // 迁移：旧版「mist」曾是青绿 #84c840，拆分后改名为 mungbean；只有存的仍是旧青绿值时才改判，避免覆盖用户真的选了新黛蓝
          if (raw.preset === 'mist' && raw.accent === '#84c840') raw = { ...raw, preset: 'mungbean' };
          const p = typeof raw.preset === 'string' ? presetById(raw.preset) : undefined;
          if (p) return { preset: p.id, accent: p.accent, accentLight: p.accentLight, bg: p.bg };
          if (isColor(raw.accent) && isColor(raw.bg)) {
            out.preset = 'custom';
            out.accent = raw.accent;
            out.bg = raw.bg;
            if (isColor(raw.accentLight)) out.accentLight = raw.accentLight;
          }
        }
      } catch { /* 损坏的 JSON 回落默认 */ }
      return out;
    }

    /** 把配色写成 <body> 上的 CSS 变量并通知订阅者。 @param {{accent: string, accentLight: string, bg: string}} c */
    function applyColors(c) {
      const s = document.body.style;
      s.setProperty('--gy-glass-owner', OWNER);
      s.setProperty('--gy-accent', c.accent);
      s.setProperty('--gy-accent-light', c.accentLight);
      s.setProperty('--gy-bg', c.bg);
      for (const fn of colorListeners) fn(c);
    }

    /** 写入一份配色并持久化。 @param {{preset: string, accent: string, accentLight: string, bg: string}} next */
    function saveColors(next) {
      applyColors(next);
      try { localStorage.setItem(COLOR_KEY, JSON.stringify(next)); } catch { /* 不可写时仅本次会话生效 */ }
    }

    /** 切换预设：颜色锁定为预设值；切到自定义则保留当前颜色以便继续编辑。 @param {string} id */
    function setPreset(id) {
      const cur = readColors();
      if (id === 'custom') { saveColors({ ...cur, preset: 'custom' }); return; }
      const p = presetById(id);
      if (p) saveColors({ preset: p.id, accent: p.accent, accentLight: p.accentLight, bg: p.bg });
    }

    /** 自定义模式下改一个颜色（浅色档回落为自动派生）。 @param {'accent'|'bg'} key @param {string} v */
    function setCustomColor(key, v) {
      const cur = readColors();
      if (cur.preset !== 'custom') return;
      const next = { ...cur, [key]: v };
      if (key === 'accent') next.accentLight = 'oklch(from ' + v + ' 40% 0.14 h)'; // 自定义：浅色档自动派生
      saveColors(next);
    }

    /**
     * 一行颜色选择：标签 + 原生取色器 + 文本框（接受 #rgb / #rrggbb / rgb() / oklch() 等任意 CSS 颜色）。
     * @param {string} label 文案。
     * @param {string} value 当前值。
     * @param {string} fallback 取色器无法解析非十六进制值时显示的替代色。
     * @param {(v: string) => void} onChange 提交回调。
     * @param {boolean} [disabled] 只读（预设模式下锁定）。
     */

    /**
     * 自绘下拉：触发按钮 + 挂到 body 上的列表（fixed 定位），不用原生 <select>——原生弹层由系统绘制，
     * 不吃页面配色（深色主题下白底浅字），参考插件（ide-git / bash-terminal / better-sidebar）也都是自绘。
     * 键盘：↑ ↓ 移动、Enter / 空格选中、Esc 关闭并还焦点；点击外部关闭。配色全走 --dsw-* token，磨砂下跟菜单材质。
     * @param {{
     *   value: string, options: { id: string, label: string, swatch?: string }[], onChange: (id: string) => void,
     *   ariaLabel: string, className?: string, align?: 'start' | 'end', leading?: unknown,
     * }} props
     */
    function GySelect({ value, options, onChange, ariaLabel, className = '', align = 'start', leading = null }) {
      const [open, setOpen] = React.useState(false);
      const [anchor, setAnchor] = React.useState(null);
      const [active, setActive] = React.useState(-1);
      const [flipped, setFlipped] = React.useState(false);
      const trigger = React.useRef(null);
      const listRef = React.useRef(null);
      const current = options.find((o) => o.id === value) || options[0];
      const openList = () => {
        const r = trigger.current && trigger.current.getBoundingClientRect();
        if (!r) return;
        setAnchor({ x: align === 'end' ? r.right : r.left, y: r.bottom + 4, triggerTop: r.top });
        setActive(Math.max(0, options.findIndex((o) => o.id === value)));
        setFlipped(false);
        setOpen(true);
      };
      const close = (restoreFocus) => { setOpen(false); if (restoreFocus && trigger.current) trigger.current.focus(); };
      React.useEffect(() => {
        if (!open) return;
        const onDocDown = (e) => {
          if (listRef.current && !listRef.current.contains(e.target) && trigger.current && !trigger.current.contains(e.target)) close(false);
        };
        const onKey = (e) => {
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const n = options.length;
            setActive((i) => (n ? (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n : -1));
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (active >= 0 && options[active]) { onChange(options[active].id); close(true); }
          } else if (e.key === 'Tab') { close(false); }
        };
        document.addEventListener('pointerdown', onDocDown, true);
        document.addEventListener('keydown', onKey, true);
        return () => { document.removeEventListener('pointerdown', onDocDown, true); document.removeEventListener('keydown', onKey, true); };
      }, [open, active, options]);
      // 列表放不下就翻到触发器上方（挂载后按实际高度量一次）
      React.useLayoutEffect(() => {
        if (!open || !listRef.current || !anchor) return;
        const h = listRef.current.offsetHeight;
        setFlipped(window.innerHeight - anchor.y < h + 8 && anchor.triggerTop - 4 - h > 8);
      }, [open, anchor]);
      React.useEffect(() => {
        if (!open || !listRef.current) return;
        const el = listRef.current.querySelector('[data-active="true"]');
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
      }, [open, active]);
      // 定位只在打开后才有 anchor；不能在渲染顶层无条件读 anchor.y（首次渲染 anchor 为 null 会直接抛错）
      const listStyle = anchor ? (flipped
        ? { position: 'fixed', bottom: Math.max(8, window.innerHeight - (anchor.triggerTop - 4)) }
        : { position: 'fixed', top: anchor.y }) : undefined;
      if (anchor) { if (align === 'end') listStyle.right = Math.max(8, window.innerWidth - anchor.x); else listStyle.left = anchor.x; }
      return h('div', { className: 'gy-select ' + className },
        h('button', {
          ref: trigger, type: 'button', className: 'gy-select-trigger', 'aria-label': ariaLabel, 'aria-haspopup': 'listbox',
          'aria-expanded': open, onClick: () => (open ? close(false) : openList()),
          onKeyDown: (e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openList(); } },
        },
          leading,
          h('span', { className: 'gy-select-value' }, current ? current.label : ''),
          h('svg', { className: 'gy-select-chevron', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true },
            h('path', { d: 'M3 4.5L6 7.5L9 4.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))),
        // 列表 portal 到 body：设置面板是带 backdrop-filter / overflow:hidden 的对话框，挂在其内部时 position:fixed 会退化为相对对话框定位（表现为严重偏移并被裁掉）
        open && anchor ? ReactDOM.createPortal(h('div', {
          ref: listRef, role: 'listbox', 'aria-label': ariaLabel, className: 'gy-select-list', style: listStyle,
        },
          options.map((o, i) => h('div', {
            key: o.id, role: 'option', 'aria-selected': o.id === value, 'data-active': i === active,
            className: 'gy-select-option' + (o.id === value ? ' gy-select-selected' : ''),
            onPointerEnter: () => setActive(i),
            onClick: () => { onChange(o.id); close(true); },
          },
            o.swatch ? h('span', { className: 'gy-select-swatch', style: { backgroundColor: o.swatch } }) : null,
            h('span', { className: 'gy-select-option-label' }, o.label),
            o.id === value ? h('svg', { className: 'gy-select-check', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true },
              h('path', { d: 'M2.5 6.5L5 9L9.5 3.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })) : null))), document.body) : null);
    }

    /**
     * 顶栏预设切换器：当前预设的色点 + 名称，点开是 GySelect 列表（只列 15 套预设；自定义颜色去设置里编辑）。
     * 处于自定义模式时按钮显示「自定义」，选任一预设即退出自定义。颜色在 设置 → 外观与材质 里编辑。
     * @param {{ t: (key: string) => string }} props 注册项 inject 传入的翻译函数。
     */
    function PresetSwitcher({ t }) {
      const [colors, setColorsState] = React.useState(readColors);
      React.useEffect(() => {
        const onColors = (c) => setColorsState({ ...c });
        colorListeners.add(onColors);
        return () => { colorListeners.delete(onColors); };
      }, []);
      const opts = COLOR_PRESETS.map((p) => ({ id: p.id, label: t('preset.' + p.id), swatch: p.accent }));
      const isCustom = colors.preset === 'custom';
      // 自定义不在可选项里，但当前是自定义时按钮要显示「自定义」：临时并入当前值，不响应它的 onChange
      const value = isCustom ? '__custom__' : colors.preset;
      const list = isCustom ? [{ id: '__custom__', label: t('color.custom'), swatch: colors.accent }, ...opts] : opts;
      return h(GySelect, {
        className: 'gy-switch', align: 'end', ariaLabel: t('color.preset'), value, options: list,
        leading: h('span', { className: 'gy-switch-dot', style: { backgroundColor: colors.accent } }),
        onChange: (id) => { if (id !== '__custom__') setPreset(id); },
      });
    }
    /**
     * 一行颜色选择：标签 + 原生取色器 + 文本框。文本框统一显示 #rrggbb（预设里的 OKLCH 也会转成等价 hex），
     * 输入接受任意 CSS 颜色，提交时规整为 OKLCH 存储（面层派生依赖 oklch(from …) 相对语法）。
     * @param {string} label 文案。
     * @param {string} value 当前值（任意格式）。
     * @param {string} fallback 无法解析时的替代色。
     * @param {(v: string) => void} onChange 提交回调（收到 OKLCH）。
     * @param {boolean} [disabled] 只读（预设模式下锁定）。
     */
    function ColorField({ label, value, fallback, onChange, disabled }) {
      const shown = toHex(value) || fallback; // 文本框 / 取色器显示的 hex
      const [draft, setDraft] = React.useState(shown);
      React.useEffect(() => { setDraft(shown); }, [shown]);
      const commit = () => {
        const v = draft.trim();
        const hex = toHex(v);
        if (!hex) { setDraft(shown); return; }
        if (hex === shown) return;
        onChange(toOklch(hex));
      };
      return h('label', { className: 'gy-color-field' + (disabled ? ' gy-color-locked' : '') },
        h('span', { className: 'gy-color-label' }, label),
        h('span', { className: 'gy-color-swatch', style: { backgroundColor: shown } },
          h('input', { type: 'color', 'aria-label': label + ' (picker)', value: shown, disabled, onChange: (e) => onChange(toOklch(e.target.value)) })),
        h('input', { type: 'text', className: 'gy-color-hex', 'aria-label': label, value: draft, spellCheck: false, disabled, readOnly: disabled, onChange: (e) => setDraft(e.target.value), onBlur: commit, onKeyDown: (e) => { if (e.key === 'Enter') commit(); } }));
    }

    /* ---------- 阴影强度参数化：所有阴影的偏移 / 模糊乘 --gy-strength，不透明度乘 --gy-strength ---------- */
    const S = 'var(--gy-strength, 1)';
    /** 偏移 / 模糊长度随强度缩放。 @param {number} n 基准 px（可为负） @returns {string} */
    const px = (n) => `calc(${n}px * ${S})`;
    /** 白色高光，不透明度随强度缩放。 @param {number} p 基准百分比 @returns {string} */
    const wa = (p) => `rgb(255 255 255 / calc(${p}% * ${S}))`;
    /** 黑色阴影，不透明度随强度缩放。 @param {number} p 基准百分比 @returns {string} */
    const ba = (p) => `rgb(0 0 0 / calc(${p}% * ${S}))`;
    /** 输入坑底：强度 1 取 P% 的 input-major 混另一色，强度 0 回到纯 input-major（宿主卡片色）；max 防止强度 >1 时百分比变负。 @param {number} P @param {string} other @returns {string} */
    const floor = (P, other) => `color-mix(in srgb, var(--dsw-specific-input-major) max(0%, calc(${P}% + ${100 - P}% * (1 - ${S}))), ${other})`;

    /* ---------- 材质预设：设置 → 通用 里的 chip 行。值存 localStorage（宿主设置网关只开放产品内置命名空间，
       第三方写不进去，参考插件 dsh-ui-appearance 也是这么做的），通过 <body data-gy-material> 切换 CSS ⑩。 ---------- */
    const MATERIAL_KEY = 'dsh-gy-theme.material';            // localStorage 键
    const MATERIAL_NS = 'gy-theme.settings';                 // 设置行词典命名空间
    const MATERIAL_IDS = ['clay', 'glass'];                    // 黏土 / 磨砂（透明度在磨砂卡里统一调，含主界面）
    const MATERIAL_DICTS = {
      zh: {
        'material.title': '外观与材质',
        'material.material': '材质', 'material.frosted': '磨砂玻璃',
        'material.desc': '磨砂 = 浮在内容之上的面变成磨砂玻璃；透明度在下方统一调整（含主界面），数值越高越透明。',
        'color.title': '配色', 'color.desc': '主前景色是强调色（按钮、链接、选中态）；主背景色决定整个界面的底色调。预设取自 dsh-bloom-theme 的莫兰迪配色，深浅两套前景色都按对比度校准过。',
        'color.preset': '预设方案', 'color.custom': '自定义', 'color.accent': '主前景色', 'color.bg': '主背景色',
        'color.lockedNote': '预设下颜色已锁定；选「自定义」后可编辑前景色与背景色。',
        'color.switcher': '顶栏显示预设切换器', 'color.switcher.desc': '会话标题栏右侧的胶囊按钮，点开可在 15 套预设间一键切换。',
        'preset.mungbean': '绿豆', 'preset.mist': '黛蓝', 'preset.cinnabar': '朱砂', 'preset.petal': '桃夭', 'preset.ripple': '天青', 'preset.sage': '竹青', 'preset.stone': '赭石', 'preset.lapis': '青金', 'preset.amber': '琥珀', 'preset.lavender': '青莲', 'preset.mint': '草色', 'preset.tangerine': '橙黄', 'preset.silverrose': '银红', 'preset.dawn': '粉霞', 'preset.osmanthus': '轻黄',
        'material.clay': '黏土', 'material.glass': '磨砂', 'material.strength': '阴影强度',
        'material.frosted': '磨砂玻璃', 'material.transparency': '透明度', 'material.blur': '模糊',
        'material.glass.composer': '输入框', 'material.glass.dialog': '对话框',
        'material.glass.desc': '数值越高越透明，0% 完全不透明。',
        'material.glass.menu': '菜单',
        'material.blur.desc': '数值越大后面内容越糊。关闭「高级」时模糊半径随各面透明度联动：越透明越清晰，100% 为清玻璃；右侧面板跟随对话框的值。',
        'material.advanced': '高级', 'material.advanced.on': '高级：单独设置模糊半径（不随透明度联动）',
        'material.ambient': '氛围光', 'material.ambient.desc': '画布角落的一抹预设色微光，向对角过渡。方向 = 光斑所在的角；强度 0% 为纯深色，100% 时光斑与底色各占一半。',
        'material.ambient.dir': '方向', 'material.ambient.tl-br': '↘', 'material.ambient.tr-bl': '↙', 'material.ambient.bl-tr': '↗', 'material.ambient.br-tl': '↖',
        'material.ambient.tl-br.title': '左上 → 右下', 'material.ambient.tr-bl.title': '右上 → 左下', 'material.ambient.bl-tr.title': '左下 → 右上', 'material.ambient.br-tl.title': '右下 → 左上', // chip 显示箭头，title / aria-label 用完整描述
        'material.ambient.strength': '强度', 'material.ambient.on': '开启氛围光',
        'material.whale': '鲸鱼动效', 'material.whale.on': '开启鲸鱼动效', 'material.whale.desc': '左上角 logo 的动效。摇摆：以中心为轴左右晃动；旋转：转一圈后停一会儿再转。',
        'material.whale.mode': '模式', 'material.whale.swing': '摇摆', 'material.whale.spin': '旋转',
        'material.whale.swingAngle': '摇摆角度', 'material.whale.swingSpeed': '摇摆速度', 'material.whale.swingSpeed.hint': '一个来回的秒数，越小越快',
        'material.whale.spinDir': '旋转方向', 'material.whale.cw': '顺时针', 'material.whale.ccw': '逆时针',
        'material.whale.spinInterval': '旋转间隔', 'material.whale.spinSpeed': '旋转速度', 'material.whale.spinSpeed.hint': '转一圈的秒数，越小越快',
        'material.stepDown': '减少{label}', 'material.stepUp': '增加{label}',
      },
      en: {
        'material.title': 'Appearance & material',
        'material.material': 'Material', 'material.frosted': 'Frosted glass',
        'color.title': 'Colors', 'color.desc': 'The accent color drives buttons, links and selection; the background color tints every surface. Presets come from the morandi palettes of dsh-bloom-theme, contrast-checked in both light and dark.',
        'color.preset': 'Preset', 'color.custom': 'Custom', 'color.accent': 'Accent color', 'color.bg': 'Background color',
        'color.lockedNote': 'Colors are locked to the preset; pick Custom to edit them.',
        'color.switcher': 'Show preset switcher in the title bar', 'color.switcher.desc': 'The pill button at the right of the session title bar; open it to switch among the 15 presets.',
        'preset.mungbean': 'Mung Bean', 'preset.mist': 'Mist', 'preset.cinnabar': 'Cinnabar', 'preset.petal': 'Petal', 'preset.ripple': 'Ripple', 'preset.sage': 'Sage', 'preset.stone': 'Stone', 'preset.lapis': 'Lapis', 'preset.amber': 'Amber', 'preset.lavender': 'Lavender', 'preset.mint': 'Mint', 'preset.tangerine': 'Tangerine', 'preset.silverrose': 'Silver Rose', 'preset.dawn': 'Dawn', 'preset.osmanthus': 'Osmanthus',
        'material.clay': 'Clay', 'material.glass': 'Frosted', 'material.strength': 'Shadow strength',
        'material.desc': 'Frosted turns floating surfaces into frosted glass; transparency for every surface, including the main one, is adjusted below — higher values are more transparent.',
        'material.frosted': 'Frosted glass', 'material.transparency': 'Transparency', 'material.blur': 'Blur',
        'material.glass.composer': 'Composer', 'material.glass.dialog': 'Dialog',
        'material.glass.desc': 'Higher values are more transparent; 0% is fully opaque.',
        'material.glass.menu': 'Menu',
        'material.blur.desc': 'Larger values blur what is behind more strongly. With Advanced off, blur follows transparency per surface: the more transparent, the clearer. The right panel follows the dialog value.',
        'material.advanced': 'Advanced', 'material.advanced.on': 'Advanced: set blur radius separately (not linked to transparency)',
        'material.ambient': 'Ambient glow', 'material.ambient.desc': 'A soft glow in the preset color at one corner of the canvas, fading toward the opposite corner. Direction = the glowing corner; 0% strength is solid dark, 100% is half glow / half base.',
        'material.ambient.dir': 'Direction', 'material.ambient.tl-br': '↘', 'material.ambient.tr-bl': '↙', 'material.ambient.bl-tr': '↗', 'material.ambient.br-tl': '↖',
        'material.ambient.tl-br.title': 'Top-left → bottom-right', 'material.ambient.tr-bl.title': 'Top-right → bottom-left', 'material.ambient.bl-tr.title': 'Bottom-left → top-right', 'material.ambient.br-tl.title': 'Bottom-right → top-left',
        'material.ambient.strength': 'Strength', 'material.ambient.on': 'Enable ambient glow',
        'material.whale': 'Whale animation', 'material.whale.on': 'Enable whale animation', 'material.whale.desc': 'Animation for the top-left logo. Swing: rocks back and forth around its center; Spin: spins a full turn, rests, repeats.',
        'material.whale.mode': 'Mode', 'material.whale.swing': 'Swing', 'material.whale.spin': 'Spin',
        'material.whale.swingAngle': 'Swing angle', 'material.whale.swingSpeed': 'Swing speed', 'material.whale.swingSpeed.hint': 'Seconds per back-and-forth; smaller is faster',
        'material.whale.spinDir': 'Direction', 'material.whale.cw': 'Clockwise', 'material.whale.ccw': 'Counter-clockwise',
        'material.whale.spinInterval': 'Rest between spins', 'material.whale.spinSpeed': 'Spin speed', 'material.whale.spinSpeed.hint': 'Seconds per full turn; smaller is faster',
        'material.stepDown': 'Decrease {label}', 'material.stepUp': 'Increase {label}',
      },
    };
    const materialListeners = new Set();
    const OWNER = 'gy-' + Math.random().toString(36).slice(2); // 实例标记：HMR 时旧实例的释放不能抹掉新实例写入的值

    /** 读取持久化的材质 id；缺失或无效时回落到 clay（黏土）。 @returns {string} */
    function readMaterial() {
      try { let v = localStorage.getItem(MATERIAL_KEY); if (v === 'ambient') v = 'glass'; return MATERIAL_IDS.includes(v) ? v : 'glass'; } catch { return 'glass'; } // 'ambient' 是旧版 key，迁移到磨砂；默认磨砂
    }

    /** 把材质写到 <body data-gy-material>（CSS ⑩ 据此切换规则）并通知订阅者。 @param {string} id 材质 id */
    function applyMaterial(id) {
      document.body.setAttribute('data-gy-material', id);
      for (const fn of materialListeners) fn(id);
    }

    /** 切换材质：立即应用并持久化（写不进去时仅本次会话生效）。 @param {string} id 材质 id */
    function setMaterial(id) {
      if (!MATERIAL_IDS.includes(id)) return;
      applyMaterial(id);
      try { localStorage.setItem(MATERIAL_KEY, id); } catch { /* 隐私模式等不可写 */ }
    }

    /* ---------- 阴影强度：0–200（100 = 黏土基准），写成 <body> 上的 --gy-strength（CSS ② ⑥ 的所有阴影按它缩放） ---------- */
    const STRENGTH_KEY = 'dsh-gy-theme.strength';
    const STRENGTH_DEFAULT = 100;
    const strengthListeners = new Set();


    /** 读取阴影强度（0–200 的整数），无效取默认。 @returns {number} */
    function readStrength() {
      try {
        const raw = localStorage.getItem(STRENGTH_KEY);
        if (raw === null || raw.trim() === '') return STRENGTH_DEFAULT; // 不能用 Number(null)：它是 0，会被当成合法的强度
        const v = Number(raw);
        return Number.isFinite(v) ? Math.min(200, Math.max(0, v)) : STRENGTH_DEFAULT;
      } catch { return STRENGTH_DEFAULT; }
    }

    /** 写入 --gy-strength 并通知订阅者。 @param {number} v 0–200 */
    function applyStrength(v) {
      document.body.style.setProperty('--gy-glass-owner', OWNER);
      document.body.style.setProperty('--gy-strength', String(v / 100));
      for (const fn of strengthListeners) fn(v);
    }

    /** 更新阴影强度：立即应用并持久化。 @param {number} v 0–200 */
    function setStrength(v) {
      applyStrength(v);
      try { localStorage.setItem(STRENGTH_KEY, String(v)); } catch { /* 不可写时仅本次会话生效 */ }
    }

    /* ---------- 磨砂参数（只在材质为 glass 时生效）：三个透明度滑块 + 「高级」开关（开：三个模糊半径滑块）+ 氛围光 / 鲸鱼动效，
       存 localStorage，写成 <body> 上的 --gy-glass-* 变量 ---------- */
    const GLASS_KEY = 'dsh-gy-theme.glass';
    /** 氛围渐变的四个方向：光斑所在角 → 对角。存 body[data-gy-ambient-dir]。 */
    const AMBIENT_DIRS = ['tl-br', 'tr-bl', 'bl-tr', 'br-tl'];
    /* 默认配置 = 作者当前使用的配置。存储与 CSS 沿用不透明度（透明度 = 100 − 值）。 */
    const GLASS_DEFAULT = {
      composer: 20, dialog: 50, menu: 35, // 输入框 80% / 对话框 50% / 菜单 65% 透明（作者当前配置）
      advanced: 0, blurComposer: 5, blurDialog: 5, blurMenu: 5, // 「高级」关：模糊按不透明度联动（GLASS_BLUR_LINK）；开：三个面各用这里的值，默认 5px 与联动值一致，切换开关观感不变
      presetSwitch: 1, // 顶栏预设切换器：显示（不依赖材质，所以放 glass 组只是复用它的存储与同步）
      ambientOn: 1, ambientDir: 'tl-br', ambientStrength: 60, // 氛围光：开、左上→右下、60%
      whaleOn: 1, whaleMode: 'spin', // 鲸鱼动效：开、旋转
      whaleSwingAngle: 30, whaleSwingSpeed: 10,
      whaleSpinDir: 'cw', whaleSpinInterval: 0, whaleSpinSpeed: 30, // 顺时针、不停顿、一圈 30s
    };
    const GLASS_RANGES = { composer: [0, 100], dialog: [0, 100], menu: [0, 100], advanced: [0, 1], blurComposer: [0, 30], blurDialog: [0, 30], blurMenu: [0, 30], ambientDir: AMBIENT_DIRS, ambientStrength: [0, 100], ambientOn: [0, 1], whaleOn: [0, 1], presetSwitch: [0, 1], whaleMode: ['swing', 'spin'], whaleSwingAngle: [1, 30], whaleSwingSpeed: [1, 20], whaleSpinDir: ['cw', 'ccw'], whaleSpinInterval: [0, 30], whaleSpinSpeed: [1, 60] }; // 字符串枚举：ambientDir / whaleMode / whaleSpinDir；布尔：ambientOn / whaleOn / advanced / presetSwitch
    /** 滑块定义：key、文案键、范围、单位。界面显示「透明度」，与 CSS 使用的不透明度互为 100 的补数。 */
    /** 透明度滑块（五个面）：界面上按「透明度」分组，label 不再重复「透明度」三个字。 */
    const GLASS_SLIDERS = [
      { key: 'composer', label: 'material.glass.composer', min: 0, max: 100, unit: '%' },
      { key: 'dialog', label: 'material.glass.dialog', min: 0, max: 100, unit: '%' },
      { key: 'menu', label: 'material.glass.menu', min: 0, max: 100, unit: '%' },
    ];
    /** 联动系数：关闭「高级」时各面模糊 = 不透明度 × 系数。默认不透明度（20 / 50 / 35）下分别约 5 / 5 / 6px，与作者当前使用的观感一致；想让中间段更糊就调大。 */
    const GLASS_BLUR_LINK = { composer: .25, dialog: .1, menu: .17 };
    /** 模糊半径滑块（「高级」打开时才显示）：三个面各一个，键名 blur<面>；关闭高级时不显示，按 GLASS_BLUR_LINK 联动。 */
    const BLUR_SLIDERS = [
      { key: 'blurComposer', label: 'material.glass.composer', min: 0, max: 30, unit: 'px' },
      { key: 'blurDialog', label: 'material.glass.dialog', min: 0, max: 30, unit: 'px' },
      { key: 'blurMenu', label: 'material.glass.menu', min: 0, max: 30, unit: 'px' },
    ];
    /** 氛围光强度滑块（0–100%）：作用于光斑混合占比，不经过 toggleGlassValue 反转。 */
    const AMBIENT_STRENGTH_SLIDER = { key: 'ambientStrength', label: 'material.ambient.strength', min: 0, max: 100, unit: '%' };
    /** 鲸鱼动效滑块：摇摆角度 / 一个来回秒数；旋转一圈秒数 / 转完停顿秒数 */
    const WHALE_SLIDERS = {
      swingAngle: { key: 'whaleSwingAngle', label: 'material.whale.swingAngle', min: 1, max: 30, unit: '°', step: 1 },
      swingSpeed: { key: 'whaleSwingSpeed', label: 'material.whale.swingSpeed', min: 1, max: 20, unit: 's', step: 1, hint: 'material.whale.swingSpeed.hint' },
      spinInterval: { key: 'whaleSpinInterval', label: 'material.whale.spinInterval', min: 0, max: 30, unit: 's', step: 1 },
      spinSpeed: { key: 'whaleSpinSpeed', label: 'material.whale.spinSpeed', min: 1, max: 60, unit: 's', step: 1, hint: 'material.whale.spinSpeed.hint' },
    };
    const glassListeners = new Set();

    /** 设置界面与内部不透明度互换；模糊半径（blur* 键）不是透明度，原样返回。 @param {string} key @param {number} value @returns {number} */
    function toggleGlassValue(key, value) {
      return key.startsWith('blur') ? value : 100 - value;
    }

    /** 读取磨砂参数：逐字段校验并夹到范围内，损坏 / 缺失取默认。 @returns {Record<string, number>} */
    function readGlass() {
      const out = { ...GLASS_DEFAULT };
      try {
        const raw = JSON.parse(localStorage.getItem(GLASS_KEY) || 'null');
        if (raw && typeof raw === 'object') {
          for (const key of Object.keys(out)) {
            if (key === 'ambientDir' || key === 'whaleMode' || key === 'whaleSpinDir') { if (GLASS_RANGES[key].includes(raw[key])) out[key] = raw[key]; continue; }
            if (key === 'ambientOn' || key === 'whaleOn' || key === 'advanced' || key === 'presetSwitch') { out[key] = raw[key] ? 1 : 0; continue; }
            const v = Number(raw[key]);
            if (Number.isFinite(v)) out[key] = Math.min(GLASS_RANGES[key][1], Math.max(GLASS_RANGES[key][0], v));
          }
        }
      } catch { /* 损坏的 JSON 回落默认 */ }
      return out;
    }

    /** 把磨砂参数写成 <body> 上的 CSS 变量（CSS ⑩ 的磨砂规则读取）并通知订阅者。 @param {Record<string, number>} g */
    function applyGlass(g) {
      const s = document.body.style;
      s.setProperty('--gy-glass-owner', OWNER);
      s.setProperty('--gy-glass-composer', String(g.composer));
      s.setProperty('--gy-glass-dialog', String(g.dialog));
      s.setProperty('--gy-glass-menu', String(g.menu));
      // 模糊：关闭「高级」按各面不透明度联动，打开「高级」用用户值；写成三个变量供 CSS 分别读取（右侧面板跟对话框）
      const r2 = (n) => Math.round(n * 100) / 100; // .1 / .17 不是二进制精确值，乘出来会有 5.1000000000000005 这类尾数
      const blur = g.advanced
        ? { composer: g.blurComposer, dialog: g.blurDialog, menu: g.blurMenu }
        : { composer: r2(g.composer * GLASS_BLUR_LINK.composer), dialog: r2(g.dialog * GLASS_BLUR_LINK.dialog), menu: r2(g.menu * GLASS_BLUR_LINK.menu) };
      s.setProperty('--gy-glass-blur-composer', blur.composer + 'px');
      s.setProperty('--gy-glass-blur-dialog', blur.dialog + 'px');
      s.setProperty('--gy-glass-blur-menu', blur.menu + 'px');
      // 氛围光：开关 → data-gy-ambient；强度 → 变量（关时置 0）
      document.body.setAttribute('data-gy-ambient', g.ambientOn ? 'on' : 'off');
      document.body.setAttribute('data-gy-ambient-dir', g.ambientDir);
      s.setProperty('--gy-ambient-strength', g.ambientOn ? String(g.ambientStrength / 100) : '0');
      // 鲸鱼动效：开关 / 模式 → data-gy-whale（off / swing / spin）；参数 → 变量
      document.body.setAttribute('data-gy-whale', g.whaleOn ? g.whaleMode : 'off');
      // 顶栏预设切换器：开关 → data-gy-preset-switch，CSS 据此隐藏（不条件注册 slot：那要碰宿主 slot 生命周期，且关闭时已挂载的实例收不干净）
      document.body.setAttribute('data-gy-preset-switch', g.presetSwitch ? 'on' : 'off');
      s.setProperty('--gy-whale-angle', g.whaleSwingAngle + 'deg');
      s.setProperty('--gy-whale-swing', g.whaleSwingSpeed + 's');
      s.setProperty('--gy-whale-spin-dir', g.whaleSpinDir === 'ccw' ? '-1' : '1');
      s.setProperty('--gy-whale-spin-rest', g.whaleSpinInterval + 's');
      // 旋转关键帧：一个周期 = 转一圈 + 停顿，百分比按两者比例算（keyframes 的百分比不吃 var，只能生成文本）。
      // 转的那一段用 ease-in-out，停顿段保持 360°（或 -360°）不动。
      const spin = Math.max(0.5, Number(g.whaleSpinSpeed) || 2), rest = Math.max(0, Number(g.whaleSpinInterval) || 0);
      s.setProperty('--gy-whale-spin-total', (spin + rest) + 's');
      const pct = rest > 0 ? Math.round((spin / (spin + rest)) * 1000) / 10 : 100;
      const dir = g.whaleSpinDir === 'ccw' ? '-' : '';
      const kf = `@keyframes gy-whale-spin-kf{ 0%{transform:rotate(0)} ${pct}%{transform:rotate(${dir}360deg)} 100%{transform:rotate(${dir}360deg)} }`;
      let tag = document.getElementById('gy-whale-kf');
      if (!tag) { tag = document.createElement('style'); tag.id = 'gy-whale-kf'; document.head.appendChild(tag); }
      if (tag.textContent !== kf) tag.textContent = kf;
      for (const fn of glassListeners) fn(g);
    }

    /** 更新部分磨砂参数：立即应用并持久化。 @param {Record<string, number>} patch */
    function setGlass(patch) {
      const next = { ...readGlass(), ...patch };
      applyGlass(next);
      try { localStorage.setItem(GLASS_KEY, JSON.stringify(next)); } catch { /* 不可写时仅本次会话生效 */ }
    }
    /**
     * 「外观与材质」设置分区：h2 标题 + 分组卡片，排版沿用宿主 GeneralSection 的层级。
     * 「材质」卡：材质 chip + 阴影强度滑块；「配色」卡：主前景色 / 主背景色 + 恢复默认；「磨砂玻璃」卡只在选中磨砂时出现。
     * @param {{ t: (key: string) => string }} props 由注册项 inject（一个返回 props 的函数）传入的翻译函数。
     */
    function MaterialRow({ t }) {
      const [current, setCurrent] = React.useState(readMaterial);
      const [glass, setGlassState] = React.useState(readGlass);
      const [strength, setStrengthState] = React.useState(readStrength);
      const [colors, setColorsState] = React.useState(readColors);
      React.useEffect(() => {
        const onMaterial = (id) => setCurrent(id);
        const onGlass = (g) => setGlassState({ ...g });
        const onStrength = (v) => setStrengthState(v);
        const onColors = (c) => setColorsState({ ...c });
        materialListeners.add(onMaterial); glassListeners.add(onGlass); strengthListeners.add(onStrength); colorListeners.add(onColors);
        return () => { /* 清理必须放在返回函数里：直接写在这里会刚订阅就取消，导致 chip / 滑块全部无响应 */
          materialListeners.delete(onMaterial); glassListeners.delete(onGlass); strengthListeners.delete(onStrength); colorListeners.delete(onColors);
        };
      }, []);
      /** 把 v 推一格并夹到范围内：− / + 按钮每次 ±step（默认 1，与滑块一致），已是边界就停在边界。@param {number} v @param {number} dir @param {[number, number]} range @param {number} [step=1] */
      const stepBy = (v, dir, range, step = 1) => Math.min(range[1], Math.max(range[0], v + dir * step));
      /** 滑块行：label + − 按钮 + range + + 按钮 + 读数。step 从滑块定义取（默认 1），按钮步进与之一致；可选 hint 在读数下方占满一行。 */
      const slider = (s, value, onInput) => {
        const step = s.step || 1;
        const fmt = (n) => Number(n).toFixed(step < 1 ? 1 : 0);
        return h('div', { key: s.key, className: 'gy-mat-slider' },
          h('span', { className: 'gy-mat-slider-label' }, t(s.label)),
          h('div', { className: 'gy-mat-slider-control' },
            h('button', {
              type: 'button', className: 'gy-mat-step', 'aria-label': t('material.stepDown', { label: t(s.label) }),
              onClick: (e) => { e.preventDefault(); e.stopPropagation(); onInput(stepBy(value, -1, [s.min, s.max], step)); },
            }, '−'),
            h('input', {
              type: 'range', min: s.min, max: s.max, step, value, 'aria-label': t(s.label),
              /* 已填充比例写进自定义属性：原生 range 无法单独改「未填充段」的颜色，CSS 用这个百分比把轨道分段上色 */
              style: { '--gy-range-p': (s.max > s.min ? Math.min(100, Math.max(0, ((value - s.min) / (s.max - s.min)) * 100)) : 0) + '%' },
              onChange: (event) => onInput(Number(event.target.value)),
            }),
            h('button', {
              type: 'button', className: 'gy-mat-step', 'aria-label': t('material.stepUp', { label: t(s.label) }),
              onClick: (e) => { e.preventDefault(); e.stopPropagation(); onInput(stepBy(value, 1, [s.min, s.max], step)); },
            }, '+')),
          h('output', null, fmt(value) + s.unit),
          s.hint ? h('div', { className: 'gy-mat-slider-hint' }, t(s.hint)) : null);
      };
      /** 开关行：label + 原生 checkbox（样式对齐主题）。@param {{label: string, checked: boolean, onChange: (v: number) => void}} p */
      const toggle = ({ label, checked, onChange }) => h('label', { className: 'gy-mat-toggle' },
        h('span', { className: 'gy-mat-slider-label' }, label),
        h('input', { type: 'checkbox', checked: !!checked, onChange: (e) => onChange(e.target.checked ? 1 : 0) }));
      const chip = (id) => h('button', {
        key: id, type: 'button',
        className: 'gy-mat-chip' + (current === id ? ' gy-mat-active' : ''),
        'aria-pressed': current === id, onClick: () => setMaterial(id),
      }, t('material.' + id));
      const materialCard = h('section', { className: 'gy-sec-group' },
        h('h3', { className: 'gy-sec-label' }, t('material.material')),
        h('div', { className: 'gy-sec-card gy-mat' },
          h('div', { className: 'gy-mat-head' },
            h('div', { className: 'gy-mat-desc' }, t('material.desc')),
            h('div', { className: 'gy-mat-chips', role: 'group', 'aria-label': t('material.material') }, MATERIAL_IDS.map(chip))),
          h('div', { className: 'gy-mat-sliders' },
              slider({ key: 'strength', label: 'material.strength', min: 0, max: 200, unit: '%' }, strength, setStrength))));

      const isCustom = colors.preset === 'custom';
      const colorCard = h('section', { className: 'gy-sec-group' },
        h('h3', { className: 'gy-sec-label' }, t('color.title')),
        h('div', { className: 'gy-sec-card gy-mat' },
          h('div', { className: 'gy-mat-head' },
            h('div', { className: 'gy-mat-desc' }, t('color.desc')),
            h('div', { className: 'gy-color-preset' },
              h('span', null, t('color.preset')),
              h(GySelect, {
                value: colors.preset, ariaLabel: t('color.preset'), onChange: setPreset,
                options: [
                  ...COLOR_PRESETS.map((p) => ({ id: p.id, label: t('preset.' + p.id), swatch: p.accent })),
                  { id: 'custom', label: t('color.custom') },
                ],
              }))),
          h('div', { className: 'gy-color-grid' },
            h(ColorField, { label: t('color.accent'), value: colors.accent, fallback: '#84c840', disabled: !isCustom, onChange: (v) => setCustomColor('accent', v) }),
            h(ColorField, { label: t('color.bg'), value: colors.bg, fallback: '#172128', disabled: !isCustom, onChange: (v) => setCustomColor('bg', v) })),
          isCustom ? null : h('div', { className: 'gy-color-note' }, t('color.lockedNote')),
          h('div', { className: 'gy-mat-toggle-desc' }, t('color.switcher.desc')),
          toggle({ label: t('color.switcher'), checked: glass.presetSwitch, onChange: (v) => setGlass({ presetSwitch: v }) })));
      const frostedCard = current === 'glass'
        ? [
            h('section', { key: 'glass-alpha', className: 'gy-sec-group' },
              h('h3', { className: 'gy-sec-label' }, t('material.frosted')),
              h('div', { className: 'gy-sec-card gy-mat' },
                h('div', { className: 'gy-mat-sub' }, t('material.transparency')),
                h('div', { className: 'gy-mat-desc' }, t('material.glass.desc')),
                h('div', { className: 'gy-mat-sliders' }, GLASS_SLIDERS.map((s) => slider(s, toggleGlassValue(s.key, glass[s.key]), (v) => setGlass({ [s.key]: toggleGlassValue(s.key, v) })))),
                toggle({ label: t('material.advanced.on'), checked: glass.advanced, onChange: (v) => setGlass({ advanced: v }) }),
                !glass.advanced ? null : [
                  h('div', { key: 'blur-sub', className: 'gy-mat-sub' }, t('material.blur')),
                  h('div', { key: 'blur-desc', className: 'gy-mat-desc' }, t('material.blur.desc')),
                  h('div', { key: 'blur-sliders', className: 'gy-mat-sliders' }, BLUR_SLIDERS.map((s) => slider(s, glass[s.key], (v) => setGlass({ [s.key]: v })))),
                ])),
            h('section', { key: 'glass-ambient', className: 'gy-sec-group' },
              h('h3', { className: 'gy-sec-label' }, t('material.ambient')),
              h('div', { className: 'gy-sec-card gy-mat' },
                h('div', { className: 'gy-mat-desc' }, t('material.ambient.desc')),
                toggle({ label: t('material.ambient.on'), checked: glass.ambientOn, onChange: (v) => setGlass({ ambientOn: v }) }),
                h('div', { className: 'gy-mat-head' },
                  h('span', { className: 'gy-mat-slider-label' }, t('material.ambient.dir')),
                  h('div', { className: 'gy-mat-chips', role: 'group', 'aria-label': t('material.ambient.dir') },
                    AMBIENT_DIRS.map((dir) => h('button', {
                      key: dir, type: 'button', className: 'gy-mat-chip gy-mat-chip-arrow' + (glass.ambientDir === dir ? ' gy-mat-active' : ''),
                      'aria-pressed': glass.ambientDir === dir, 'aria-label': t('material.ambient.' + dir + '.title'), title: t('material.ambient.' + dir + '.title'),
                      onClick: () => setGlass({ ambientDir: dir }),
                    }, t('material.ambient.' + dir))))),
                h('div', { className: 'gy-mat-sliders' }, slider(AMBIENT_STRENGTH_SLIDER, glass.ambientStrength, (v) => setGlass({ ambientStrength: v }))))),
          ]
        : null;
      /* 鲸鱼动效：全局动效，不依赖材质，单独一组。开关关着时只显示开关，不展示参数。 */
      const whaleCard = h('section', { className: 'gy-sec-group' },
        h('h3', { className: 'gy-sec-label' }, t('material.whale')),
        h('div', { className: 'gy-sec-card gy-mat' },
          h('div', { className: 'gy-mat-desc' }, t('material.whale.desc')),
          toggle({ label: t('material.whale.on'), checked: glass.whaleOn, onChange: (v) => setGlass({ whaleOn: v }) }),
          !glass.whaleOn ? null : [
            h('div', { className: 'gy-mat-head' },
              h('span', { className: 'gy-mat-slider-label' }, t('material.whale.mode')),
              h('div', { className: 'gy-mat-chips', role: 'group', 'aria-label': t('material.whale.mode') },
                ['swing', 'spin'].map((mode) => h('button', {
                  key: mode, type: 'button', className: 'gy-mat-chip' + (glass.whaleMode === mode ? ' gy-mat-active' : ''),
                  'aria-pressed': glass.whaleMode === mode, onClick: () => setGlass({ whaleMode: mode }),
                }, t('material.whale.' + mode))))),
            glass.whaleMode === 'swing'
              ? h('div', { className: 'gy-mat-sliders' },
                  slider(WHALE_SLIDERS.swingAngle, glass.whaleSwingAngle, (v) => setGlass({ whaleSwingAngle: v })),
                  slider(WHALE_SLIDERS.swingSpeed, glass.whaleSwingSpeed, (v) => setGlass({ whaleSwingSpeed: v })))
              : [
                  h('div', { className: 'gy-mat-head' },
                    h('span', { className: 'gy-mat-slider-label' }, t('material.whale.spinDir')),
                    h('div', { className: 'gy-mat-chips', role: 'group', 'aria-label': t('material.whale.spinDir') },
                      ['cw', 'ccw'].map((dir) => h('button', {
                        key: dir, type: 'button', className: 'gy-mat-chip' + (glass.whaleSpinDir === dir ? ' gy-mat-active' : ''),
                        'aria-pressed': glass.whaleSpinDir === dir, onClick: () => setGlass({ whaleSpinDir: dir }),
                      }, t('material.whale.' + dir))))),
                  h('div', { className: 'gy-mat-sliders' },
                    slider(WHALE_SLIDERS.spinInterval, glass.whaleSpinInterval, (v) => setGlass({ whaleSpinInterval: v })),
                    slider(WHALE_SLIDERS.spinSpeed, glass.whaleSpinSpeed, (v) => setGlass({ whaleSpinSpeed: v }))),
                ],
          ]));
      return h('div', { className: 'gy-sec' },
        h('h2', { className: 'gy-sec-title' }, t('material.title')),
        materialCard, colorCard, frostedCard, whaleCard);
    }


    /* token 覆盖不到的高亮与质感，用一段 <style> 补齐。组件级规则只用 data-slot / data-composer-card /
       role / aria / 局部类名后缀这些相对稳定的选择器，不用哈希前缀，DSH 升级后不易失效。 */
    const CSS = `
/* ① 文本选区统一青绿底墨字；插入符深色青绿、浅色橄榄（白底上青绿细线几乎看不见） */
::selection{background:${ACCENT};color:${INK}}
textarea,input{caret-color:${OLIVE}}
body[data-ds-dark-theme] textarea,body[data-ds-dark-theme] input{caret-color:${ACCENT}}

/* ② 轻拟物阴影变量（光源在左上），深浅各一套。所有阴影都按 --gy-strength（阴影强度，1 = 黏土基准）参数化：
   偏移 / 模糊乘强度，不透明度乘强度；强度 0 时全部归零（扁平）。px() / wa() / ba() 见 CSS 常量上方的 helper。
   凸起走软拟物（soft-UI）路线：按钮与所在面板是同一种材料，只靠两道很轻的阴影区分——
   顶边一线极淡高光 + 底边一线极淡暗线 + 右下一点小投影；不用渐变帽沿与大投影，否则会变成脱离面板的「药片」。
   --gy-lime-raise / -hover / --gy-lime-press：青绿面（「新会话」、发送键）的凸起 / 悬停 / 按下
   青绿面与深岩蓝底色差很强，颜色会抢走「凸」的信息，所以它的阴影要比深色面重一档（仍不用渐变帽沿）
   --gy-raise-lg / -hover：深色面（输入坑内「+」圆键）的凸起 / 悬停
   --gy-pit-sm：激活态的凹坑（顶边内阴影 + 右下内壁反光）；--gy-elev-color：层级投影色 */
:root{
  --gy-strength: 1;
  --gy-lime-raise: inset 0 ${px(1)} 0 ${wa(55)}, inset 0 ${px(-2)} ${px(2)} ${ba(10)}, 0 ${px(2)} ${px(4)} ${ba(18)}, ${px(3)} ${px(4)} ${px(10)} ${ba(12)};
  --gy-lime-raise-hover: inset 0 ${px(1)} 0 ${wa(60)}, inset 0 ${px(-2)} ${px(2)} ${ba(10)}, 0 ${px(3)} ${px(6)} ${ba(22)}, ${px(4)} ${px(6)} ${px(14)} ${ba(15)};
  --gy-lime-press: inset ${px(1)} ${px(1)} ${px(3)} ${ba(22)}, inset 0 ${px(1)} 0 ${ba(8)};
  --gy-raise-lg: inset 0 ${px(1)} 0 ${wa(75)}, inset 0 ${px(-1)} 0 ${ba(5)}, 0 ${px(1)} ${px(2)} ${ba(12)}, ${px(2)} ${px(2)} ${px(6)} ${ba(8)};
  --gy-raise-lg-hover: inset 0 ${px(1)} 0 ${wa(85)}, inset 0 ${px(-1)} 0 ${ba(5)}, 0 ${px(2)} ${px(4)} ${ba(14)}, ${px(3)} ${px(3)} ${px(8)} ${ba(10)};
  --gy-pit-sm: inset 0 ${px(1)} 0 ${ba(16)}, inset ${px(2)} ${px(2)} ${px(5)} ${ba(12)}, inset ${px(-1)} ${px(-1)} ${px(3)} #fff;
  --gy-elev-color: rgb(38 52 80 / calc(16% * ${S}));
}
body[data-ds-dark-theme]{
  --gy-lime-raise: inset 0 ${px(1)} 0 ${wa(40)}, inset 0 ${px(-2)} ${px(2)} ${ba(22)}, 0 ${px(2)} ${px(4)} ${ba(55)}, ${px(3)} ${px(4)} ${px(10)} ${ba(45)};
  --gy-lime-raise-hover: inset 0 ${px(1)} 0 ${wa(45)}, inset 0 ${px(-2)} ${px(2)} ${ba(22)}, 0 ${px(3)} ${px(6)} ${ba(60)}, ${px(4)} ${px(6)} ${px(14)} ${ba(50)};
  --gy-lime-press: inset ${px(1)} ${px(1)} ${px(3)} ${ba(35)}, inset 0 ${px(1)} 0 ${ba(15)};
  --gy-raise-lg: inset 0 ${px(1)} 0 ${wa(8)}, inset 0 ${px(-1)} 0 ${ba(22)}, 0 ${px(1)} ${px(2)} ${ba(30)}, ${px(2)} ${px(2)} ${px(6)} ${ba(28)};
  --gy-raise-lg-hover: inset 0 ${px(1)} 0 ${wa(10)}, inset 0 ${px(-1)} 0 ${ba(22)}, 0 ${px(2)} ${px(4)} ${ba(35)}, ${px(3)} ${px(3)} ${px(8)} ${ba(30)};
  --gy-pit-sm: inset 0 ${px(1)} 0 ${ba(75)}, inset ${px(2)} ${px(2)} ${px(5)} ${ba(55)}, inset ${px(-1)} ${px(-1)} ${px(3)} ${wa(6)};
  --gy-elev-color: rgb(0 0 0 / calc(55% * ${S}));
}

/* ③ 「新会话」→ 青绿胶囊（宿主默认是无底色的 ghost 按钮，不走强调色 token），软拟物凸起，按下时压回去。
   不描边：边缘靠高光与投影勾勒；边框宽度也要归零——只改透明的话背景会延伸到边框下方，底部会露出一线亮边。 */
[data-slot="sidebar.session.action"] button{
  background:${ACCENT}!important;color:${INK}!important;border:0!important;
  border-radius:999px!important;font-weight:700!important;
  box-shadow: var(--gy-lime-raise);
}
[data-slot="sidebar.session.action"] button *{color:${INK}!important}
[data-slot="sidebar.session.action"] button:hover{
  background:#d4efb5!important;
  box-shadow: var(--gy-lime-raise-hover);
}
[data-slot="sidebar.session.action"] button:active{box-shadow: var(--gy-lime-press)}

/* ④ 侧栏树（会话 / 工作区 / 搜索结果行）：只有当前会话是凹坑（底色改回侧栏同色），
   文字与图标用强调色（取 business-primary token，深色青绿 / 浅色橄榄自动切换）；其余行保持宿主原样。
   只限定在侧栏工作区槽位内，不影响文件树等其他 treeitem。 */
[data-slot="sidebar.workspaces"] [role="treeitem"][aria-selected="true"]{
  color: var(--dsw-alias-state-business-primary)!important;
  box-shadow: var(--gy-pit-sm)!important;
  /* 宿主给选中行铺的是 14% 强调色（business-primary），青绿叠上去会把这一行提亮，坑反而比周围浅；
     改回侧栏同色，深浅只由内阴影表达 */
  background: var(--dsw-specific-sidebar-fill)!important;
}
[data-slot="sidebar.workspaces"] [role="treeitem"][aria-selected="true"] [class*='_title']{
  color: var(--dsw-alias-state-business-primary)!important;
}

/* ⑤ 会话列表顶部的面板按钮行（插件 / 插件市场 / 自动化任务 / 便签 / 回收站 / 更多）：
   当前页（aria-current）与展开中的「更多」是凹坑，文字与图标用强调色，其余保持宿主原样。 */
button[class*='_panelRow'][aria-current="page"],
button[class*='_panelRow'][aria-expanded="true"]{
  color: var(--dsw-alias-state-business-primary)!important;
  box-shadow: var(--gy-pit-sm)!important;
  /* 同 ④：宿主给当前页铺的是强调色调出的浅底，会把坑提亮；改回侧栏同色，深浅只由内阴影表达 */
  background: var(--dsw-specific-sidebar-fill)!important;
}
button[class*='_panelRow'][aria-current="page"] *,
button[class*='_panelRow'][aria-expanded="true"] *{
  color: var(--dsw-alias-state-business-primary)!important;
}

/* ⑥ 输入卡 → 凹坑。把轻拟物的「凸起」公式逐项反转（光源在左上）：
   凸起 = 顶边内高光 + 底边内暗线 + 向右下的外投影；凹坑 = 顶边内阴影 + 底边反光 + 投影搬进内部。
   坑底 --gy-pit-floor 比宿主卡片更深一层（宿主卡片比画布浅，是「浮起的盘子」）；深度随 --gy-strength 走，强度 0 回到宿主卡片色。
   未聚焦是浅坑；聚焦时坑底更暗、内阴影更深，像「点进去往里陷」。
   不画外圈焦点环：描边会把坑沿「描」出来，抵消凹陷感（光标本身已是青绿色）；只作用于卡片本身，不影响卡内弹层。 */
[data-composer-card]{
  --gy-pit-floor: ${floor(94, "#000")};
  --gy-pit-floor-focus: ${floor(88, "#000")};
 --gy-pit-shadow:
    inset 0 ${px(1)} 0 ${ba(14)}, inset 0 ${px(-1)} 0 #fff,
    inset ${px(3)} ${px(3)} ${px(8)} ${ba(9)}, inset ${px(-2)} ${px(-2)} ${px(6)} ${wa(80)};
 --gy-pit-shadow-focus:
    inset 0 ${px(1)} 0 ${ba(22)}, inset 0 ${px(-1)} 0 #fff,
    inset ${px(6)} ${px(6)} ${px(14)} ${ba(17)}, inset ${px(-3)} ${px(-3)} ${px(8)} ${wa(90)};
 background-color: var(--gy-pit-floor)!important;
 box-shadow: var(--gy-pit-shadow)!important;
}
body[data-ds-dark-theme] [data-composer-card]{
  --gy-pit-floor: ${floor(45, "var(--dsw-alias-bg-base)")};
  --gy-pit-floor-focus: ${floor(25, "var(--dsw-alias-bg-base)")};
 --gy-pit-shadow:
    inset 0 ${px(1)} 0 ${ba(60)}, inset 0 ${px(-1)} 0 ${wa(5)},
    inset ${px(3)} ${px(3)} ${px(8)} ${ba(35)}, inset ${px(-2)} ${px(-2)} ${px(6)} ${wa(4)};
 --gy-pit-shadow-focus:
   inset 0 ${px(1)} 0 ${ba(90)}, inset 0 ${px(-1)} 0 ${wa(8)},
   inset ${px(7)} ${px(7)} ${px(16)} ${ba(70)}, inset ${px(-3)} ${px(-3)} ${px(8)} ${wa(5.5)};
}
[data-composer-card]:focus-within{
  background-color: var(--gy-pit-floor-focus)!important;
  box-shadow: var(--gy-pit-shadow-focus)!important;
}

/* ⑦ 坑内的「+」与发送圆键 → 软拟物凸起：与坑底是同一种材料，只靠阴影区分（按下时压回坑里）。
   「+」底色透明、直接透出坑底，悬停才用宿主的悬停色；发送键是青绿面，与「新会话」同一套凸起。 */
[data-composer-card] button[class*='_add']{background-color: transparent!important;box-shadow: var(--gy-raise-lg)}
[data-composer-card] button[class*='_add']:hover:not(:disabled){background-color: var(--dsw-alias-interactive-bg-hover)!important;box-shadow: var(--gy-raise-lg-hover)}
[data-composer-card] button[class*='_primary']{box-shadow: var(--gy-lime-raise)}
[data-composer-card] button[class*='_primary']:hover:not(:disabled){box-shadow: var(--gy-lime-raise-hover)}
[data-composer-card] button[class*='_add']:active:not(:disabled),
[data-composer-card] button[class*='_primary']:active:not(:disabled){box-shadow: var(--gy-lime-press)}

/* ⑧ 过渡只在系统允许动效时启用 */
@media (prefers-reduced-motion: no-preference){
  [data-slot="sidebar.workspaces"] [role="treeitem"],button[class*='_panelRow'],
  [data-slot="sidebar.session.action"] button,[data-composer-card],[data-composer-card] button{
    transition: box-shadow 160ms ease, background-color 160ms ease;
  }
}
/* ⑨ 层级：左右侧栏与顶栏是高出来的板块，中间对话区是凹下去的井；左栏里按钮区高、会话列表低、
   底部账号栏又高。阴影落在「高」的那块的内侧边缘，压到「低」的那块上（把高的那块设为定位元素，
   它的投影才会盖住后面渲染的兄弟）。--gy-elev-color 深色用黑、浅色用深岩蓝，深浅各一套。 */
header[data-window-drag]:has([data-conversation-header-leading]){ /* 顶栏：标题 + 对话 / 轨迹 tab */
  position: relative;z-index: 2;box-shadow: 0 2px 12px var(--gy-elev-color);
}
[class*='_sidebarCol']{ /* 左侧栏：z-index 必须恰好为 10 —— 高于 composer 座位（宿主 z-index 9，满宽铺到中栏左缘，
  否则会盖住底部那一段投影），低于侧栏拖拽调宽手柄（宿主 z-index 11，贴在交界上，再高就抓不到手柄） */
  position: relative;z-index: 10;box-shadow: 2px 0 12px var(--gy-elev-color);
}
[data-sidebar-right-open]{ /* 右侧栏（打开时） */
  box-shadow: -2px 0 12px var(--gy-elev-color);
}
[class*='_regionArea']{ /* 左栏会话列表：顶部一道向下渐隐的暗带（画在列表区自身背景上 = 被上面的按钮遮住，列表才是低的）。
   不用 inset 阴影：它的模糊会沿盒子四周渗出，左右两沿会多出暗边 */
  background: linear-gradient(to bottom, var(--gy-elev-color), transparent 12px);
}
[class*='_footArea']{ /* 左栏底部账号栏：顶面上方一道渐变暗带（伪元素画在列表那一侧），看起来比列表高。
  不用 box-shadow：模糊会向四周渗出，账号栏右沿会多出一条暗边 */
  position: relative;
}
[class*='_footArea']::before{
  content: "";position: absolute;left: 0;right: 0;bottom: 100%;height: 12px;
  background: linear-gradient(to top, var(--gy-elev-color), transparent);pointer-events: none;
}

/* ⑩ 材质预设：按 <body data-gy-material> 重定义 ⑥ 的输入卡变量。默认（clay 黏土）不写规则，直接取 ② ⑥ 的基准值。
   石板 / 深雕已并入「阴影强度」滑块（0 = 扁平，>100 更重），见 ② 的 --gy-strength；这里只有磨砂。
   磨砂 = 黏土阴影 + 所有浮在内容之上的面磨砂玻璃，不透明度 / 模糊由设置行滑块写成 --gy-glass-* 变量。 */
/* 输入卡的磨砂放在 ::before 上，卡片本身不带 backdrop-filter。带 backdrop-filter 的祖先会成为 backdrop root，
   而斜杠菜单 / 弹出选择面板是宿主绝对定位在输入卡内部（overlayAnchor）的 MenuSurface、不 Portal：卡片自己带模糊时，
   卡内菜单的 backdrop-filter 只能采到卡的合成层（菜单浮在卡外，那一块是空的），有效模糊为 0，半透明底色会把
   后面的字清晰地透出来。宿主卡片是 position:static 且未占用 ::before（只用 ::after 画 workspace-trigger 虚线框），
   这里补 position:relative 让 ::before 贴合卡片；不加 isolation，让 ::before 落在 seat 的层叠上下文里、整体垫在
   卡片之下，⑥ 的凹坑内阴影仍画在磨砂之上，分层与原先一致。 */
body[data-gy-material="glass"] [data-composer-card]{
  position:relative;
  background-color:transparent!important;
  -webkit-backdrop-filter:none;backdrop-filter:none;
}
body[data-gy-material="glass"] [data-composer-card]::before{
  content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;
  background-color:color-mix(in srgb, var(--gy-solid-input) calc(var(--gy-glass-composer, 72) * 1%), transparent);
  -webkit-backdrop-filter:blur(var(--gy-glass-blur-composer, 5px)) saturate(1.15);backdrop-filter:blur(var(--gy-glass-blur-composer, 5px)) saturate(1.15);
}
body[data-gy-material="glass"] [data-composer-card]:focus-within::before{
  background-color:color-mix(in srgb, var(--gy-solid-input) calc(var(--gy-glass-composer, 72) * .83 * 1%), transparent);
}
body[data-gy-material="glass"] [role="dialog"][aria-modal="true"]{ /* 宿主 Modal 与设置面板：以实色为底，只乘「对话框透明度」一次 */
  background-color:color-mix(in srgb, var(--gy-solid-layer-2) calc(var(--gy-glass-dialog, 86) * 1%), transparent)!important;
  /* 模糊跟随「对话框」自己的值（右侧面板同）；不再强制 12px 下限（下限会把后面糊成一片均匀色，看着像实心板） */
  -webkit-backdrop-filter:blur(var(--gy-glass-blur-dialog, 5px)) saturate(1.2);backdrop-filter:blur(var(--gy-glass-blur-dialog, 5px)) saturate(1.2);
  /* 面板内部的实心面（卡片 / 外观方块 / 分段控件 / 输入框 / 下拉 / 大卡）也跟着透：
     在容器上把它们的背景 token 重绑为半透明，内部组件按继承取值，不必逐个写选择器。
     基色取 <body> 上的实色 --gy-solid-layer-3（黛蓝三档面 navy(36)）。不能在本元素上写 --x: var(--dsw-alias-bg-layer-3)
     再让 bg-layer-3 引用 --x：同元素互引成环，两个变量都会失效，内部卡片底色会直接变透明。 */
  --dsw-alias-bg-module-platform:color-mix(in srgb, var(--gy-solid-layer-3) calc(var(--gy-glass-dialog, 86) * .9 * 1%), transparent);
  --dsw-alias-settings-card-fill:color-mix(in srgb, var(--gy-solid-layer-3) calc(var(--gy-glass-dialog, 86) * .9 * 1%), transparent);
  --dsw-alias-bg-layer-1:color-mix(in srgb, var(--gy-solid-layer-3) calc(var(--gy-glass-dialog, 86) * 1%), transparent);
  --dsw-alias-bg-layer-3:color-mix(in srgb, var(--gy-solid-layer-3) calc(var(--gy-glass-dialog, 86) * 1.1 * 1%), transparent);
}
/* ⑫ 氛围渐变直接画在主界面（画布底）上：磨砂模式下把 --dsw-alias-bg-base 从纯色换成一组渐变——
   左上青绿微光、右下用背景色提亮，随预设变色。各面层（侧栏 / 卡片 / 输入坑）保持实色叠在画布之上，
   渐变在露出画布的区域可见；不再提供「主界面透明度」滑块（原先靠把各面挖成半透明让 html 上的渐变透上来）。 */
html{ background:var(--dsw-alias-bg-base, oklch(24% 0.02 240))!important; } /* html 底色跟随宿主 bg-base（分深浅）：渐变改由画布承担 */
body{ background-color:transparent!important; }
/* 光斑所在角（必须在 --gy-ambient 之前声明：同一元素上自定义属性按声明顺序求值，后面才定义的变量在前面引用时会失效）：
   tl 左上 / tr 右上 / bl 左下 / br 右下，光从这个角向对角过渡 */
body[data-gy-material="glass"][data-gy-ambient-dir="tl-br"]{ --gy-ambient-pos: 0% 0%; }
body[data-gy-material="glass"][data-gy-ambient-dir="tr-bl"]{ --gy-ambient-pos: 100% 0%; }
body[data-gy-material="glass"][data-gy-ambient-dir="bl-tr"]{ --gy-ambient-pos: 0% 100%; }
body[data-gy-material="glass"][data-gy-ambient-dir="br-tl"]{ --gy-ambient-pos: 100% 100%; }
body[data-gy-material="glass"]{
  --gy-ambient-pos: 100% 0%; /* 默认右上（上方四条方向规则特异性更高，会覆盖这条） */
  /* 光斑颜色必须在 --gy-ambient 之前声明：--gy-ambient 里的 rgb(from var(--gy-ambient-glow) …) 在属性求值阶段解析，
     若此时 glow 还未声明会解析为空，整条 --gy-ambient 变为 invalid（自定义属性对 var() 的无效是连锁的）。
     深色用 --gy-accent，浅色由下方单独规则覆盖为 --gy-accent-light（预设为浅色校准过的那一档，与按钮 / 链接同一套）。 */
  --gy-ambient-glow: var(--gy-accent, #84c840);
  /* 氛围光斑：中心在 data-gy-ambient-dir 指定的角（见上方四条规则），半径约一半（48%×42%）避免铺满整个画布。
     强度 --gy-ambient-strength（0–1）控制三档 alpha：0 → 全透明（纯深色），1 → 中心处光斑色占 50%（一半一半）。
     alpha 处可以用 calc：rgb(from … / calc(.5 * var(…))) 是合法的；color-mix 的百分比参数则不接受 calc。 */
  --gy-ambient:
    radial-gradient(48% 42% at var(--gy-ambient-pos),
      rgb(from var(--gy-ambient-glow) r g b / calc(.5 * var(--gy-ambient-strength, 1))) 0%,
      rgb(from var(--gy-ambient-glow) r g b / calc(.26 * var(--gy-ambient-strength, 1))) 38%,
      rgb(from var(--gy-ambient-glow) r g b / calc(.095 * var(--gy-ambient-strength, 1))) 70%,
      transparent 100%),
    /* 第二层：同一中心的淡底光，用背景色提亮而非前景色。原先固定在右下角且不受方向 / 强度控制，深底上会显出一块白光 */
    radial-gradient(70% 62% at var(--gy-ambient-pos), rgb(from var(--dsw-alias-bg-base) r g b / calc(.12 * var(--gy-ambient-strength, 1))) 0%, transparent 100%);
  /* 底层纯色由 html 的 background 承担 */
  /* 浮在主界面之上的面（输入框 / 对话框 / 右侧面板）用的实色基色，亮度与下方各 token 一一对应。
     不能拿下方 token 当基色再乘滑块：color-mix 会把 alpha 相乘，浮层实际 alpha 就成了「主界面 × 自身」，自身滑块形同虚设。 */
  /* 基色直接取宿主 token（本身分深浅）而不是从 --gy-bg 派生：--gy-bg 是预设的深色背景值，浅色下会把浮层染成深蓝 */
  --gy-solid-base: var(--dsw-alias-bg-base);
  --gy-solid-layer-2: var(--dsw-alias-bg-layer-2);
  --gy-solid-layer-3: var(--dsw-alias-bg-layer-3);
  --gy-solid-input: var(--dsw-specific-input-major);
}
/* 只画中间画布列（AppFrame 的 centerCol，CSS Modules 哈希类名，按后缀匹配——与 ⑩ 的 [class*='_tabHost'] 同一策略）；
   左右侧栏 / 右侧面板保持纯色。不用 background-attachment: fixed——画布列处于带 transform / 合成层的
   祖先之下时 fixed 背景在 Chromium 里不绘制；渐变本身铺满容器即可。 */
/* 宿主 .centerCol 写的是 background: var(--dsw-alias-bg-base) 简写（会把 image 重置为 none），这里逐项覆盖。 */
body[data-gy-material="glass"] [class*='_centerCol']{
  background-image: var(--gy-ambient)!important;
  /* 底色用宿主的 bg-base（本身分深浅），不能用 --gy-bg——那是预设的深色背景值，浅色下会把画布染成深蓝 */
  background-color: var(--dsw-alias-bg-base)!important;
  background-repeat: no-repeat!important;
  background-size: 100% 100%, 100% 100%!important;
  /* 宿主给画布列的左上圆角（--dsw-windows-content-radius 16px）：以前画布与侧栏同色系看不出来，
     铺上渐变后圆角缺口会露出侧栏色，像一个豁口。磨砂下去掉，让渐变铺到角。 */
  border-radius: 0!important;
}
/* 对话区根容器（ConversationRoot 的 .root，带 data-phase 属性）原本铺 bg-base 纯色，会把画布上的渐变整块盖住。
   磨砂下把它挖透明：渐变从消息气泡之间的空隙透出来，整片中间区域就能看到从左上到右下的过渡；
   消息气泡 / 代码块 / 输入卡有自己的底色，保持不透明，可读性不受影响。 */
body[data-gy-material="glass"] [class*='_centerCol'] [data-phase]{
  background-color: transparent!important;
}
body[data-ds-dark-theme][data-gy-material="glass"] [data-composer-card]{ /* 输入坑底同步半透明，否则坑在渐变画布上像贴纸 */
  --gy-pit-floor: oklch(from var(--gy-bg, oklch(24% 0.02 240)) calc(45% - var(--gy-strength, 1) * 20%) c h / 70%);
  --gy-pit-floor-focus: oklch(from var(--gy-bg, oklch(24% 0.02 240)) 25% c h / 70%);
}
body:not([data-ds-dark-theme])[data-gy-material="glass"] [data-composer-card]{
  --gy-pit-floor: oklch(from var(--gy-bg, oklch(24% 0.02 240)) calc(94% - var(--gy-strength, 1) * 6%) c h / 70%);
  --gy-pit-floor-focus: oklch(from var(--gy-bg, oklch(24% 0.02 240)) calc(88% - var(--gy-strength, 1) * 6%) c h / 70%);
}

body[data-gy-material="glass"] [role="presentation"] > [class*='_mask']{ /* 宿主 Modal 的遮罩。宿主是 50% 黑，会把底下的内容先压没；磨砂下减到 18%，透出的才是真实内容 */
  background:rgb(0 0 0 / 18%)!important;
}
body[data-gy-material="glass"] [data-sidebar-right-open] [data-dockkit-host="dock"]{ /* 右侧面板：模糊加在随滑入移动的容器上，关闭时不留模糊残影 */
  -webkit-backdrop-filter:blur(var(--gy-glass-blur-dialog, 5px)) saturate(1.15);backdrop-filter:blur(var(--gy-glass-blur-dialog, 5px)) saturate(1.15);
}
/* 右侧面板主体保持宿主原样（实色 bg-base）：它只在滑入动画的一瞬间盖在中间区域上，稳定后有自己独立的位置，
   磨砂透明在稳定态根本看不出来，所以不再提供「右侧面板透明度」配置；上方滑入时的 backdrop-filter 仍保留（那是动效质感）。 */
body[data-gy-material="glass"] [class*='_material']{ /* 宿主菜单（上下文菜单 / 账户菜单 / 下拉）的材质层：跟随磨砂滑块。黏土模式沿用 ⑦ 的 64% 岩蓝 */
  /* 底色从宿主菜单面 token 派生（分深浅）。token 自带 64% alpha，不能直接和 transparent 混——alpha 会相乘
     （64% × 滑块% = 实际不到 1/3），和之前对话框被二次稀释是同一类 bug。先用相对语法显式把 alpha 置 1 还原成实色
     （color-mix 的百分比超 100% 会被夹住，不能用它「放大」alpha），再乘滑块。 */
  --gy-menu-solid:oklch(from var(--dsw-menu-surface-fill) l c h / 1);
  background:color-mix(in srgb, var(--gy-menu-solid) calc(var(--gy-glass-menu, 70) * 1%), transparent);
  -webkit-backdrop-filter:blur(var(--gy-glass-blur-menu, 5px)) saturate(1.5);backdrop-filter:blur(var(--gy-glass-blur-menu, 5px)) saturate(1.5);
}
/* 顶栏「≡」弹出的会话面板（环境 / 自动电脑操作）：宿主是 aside[data-session-panel]，实色 bg-layer 且无
   backdrop-filter，不走 MenuSurface 也不走菜单 token，透明度 / 模糊滑块都管不到它。纳入对话框那一组：
   底色按「对话框」透明度取 --gy-solid-layer-2，模糊跟随对话框；data-session-panel 是宿主的稳定属性，不绑定哈希类名。 */
body[data-gy-material="glass"] aside[data-session-panel]{
  background-color:color-mix(in srgb, var(--gy-solid-layer-2) calc(var(--gy-glass-dialog, 86) * 1%), transparent)!important;
  -webkit-backdrop-filter:blur(var(--gy-glass-blur-dialog, 5px)) saturate(1.2);backdrop-filter:blur(var(--gy-glass-blur-dialog, 5px)) saturate(1.2);
}

/* ⑬ 左上角鲸鱼动效（SidebarRoot .brandMark 里的 FishLogo svg，中间套了一层无 class 的 div，用后代选择器）。
   body[data-gy-whale] 取 off / swing / spin；参数从 body 变量读取。两种模式都尊重 prefers-reduced-motion。 */
[class*='_brandMark'] svg{ display:block; transform-origin:50% 50%; }
/* 摇摆：一个周期 = --gy-whale-swing 秒，左右各 ±--gy-whale-angle，ease-in-out 做来回。 */
@keyframes gy-whale-swing{ 0%{transform:rotate(calc(var(--gy-whale-angle) * -1))} 50%{transform:rotate(var(--gy-whale-angle))} 100%{transform:rotate(calc(var(--gy-whale-angle) * -1))} }
body[data-gy-whale="swing"] [class*='_brandMark'] svg{ animation:gy-whale-swing var(--gy-whale-swing, 4s) ease-in-out infinite; }
/* 旋转：转一圈 --gy-whale-spin 秒，停 --gy-whale-spin-rest 秒。keyframes 的百分比不吃 var，
   所以由 JS 按参数生成关键帧文本写进 #gy-whale-kf（见 applyGlass）。方向用 --gy-whale-spin-dir 缩放角度。 */
@keyframes gy-whale-spin{ from{transform:rotate(calc(0deg * var(--gy-whale-spin-dir, 1)))} to{transform:rotate(calc(360deg * var(--gy-whale-spin-dir, 1)))} }
body[data-gy-whale="spin"] [class*='_brandMark'] svg{ animation:gy-whale-spin-kf var(--gy-whale-spin-total, 8s) linear infinite; } /* 旋转段必须 linear（匀速）；默认 ease 会先快后慢 */
@media (prefers-reduced-motion: reduce){ [class*='_brandMark'] svg{ animation:none!important; } }
/* ⑪ 设置 → 「外观与材质」分区：排版沿用宿主 GeneralSection（h2 + 分组卡片），只用 --dsw-* token */
.gy-sec{width:100%;min-width:0;height:auto;color:var(--dsw-alias-label-primary);padding:8px 0} /* 块级布局：宿主内容区是满高的 grid，flex 会把剩余高度分给 gap */
.gy-sec-title{margin:0;font-size:22px;font-weight:500;line-height:28px;letter-spacing:-.01em}
.gy-sec-group{flex-direction:column;gap:10px;min-width:0;display:flex;margin-bottom:28px}
.gy-sec-label{margin:0;font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}
.gy-sec-card{border:.5px solid var(--dsw-alias-settings-card-stroke);border-radius:var(--dsw-radius-xl);background:var(--dsw-alias-settings-card-fill);min-width:0;padding:16px}
/* 材质卡内部：说明 + chip 一行，滑块在下方 */
.gy-mat{display:flex;flex-direction:column;gap:14px;min-width:0;height:auto;align-self:flex-start}
.gy-mat-head{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap}
/* 卡内小标题：一张卡分几个小节时用（如磨砂玻璃卡里的「透明度」「模糊」），比卡标题（14px）小一档 */
.gy-mat-sub{font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary);margin-top:4px}
.gy-mat-sub:first-child{margin-top:0}
/* 字号 / 颜色直接定义在 label 上，不靠父容器继承：否则放在 .gy-mat-head（卡片默认 14px / label-primary）里的
   「方向」会比放在 .gy-mat-slider（12px / label-secondary）里的「强度」大一圈 */
.gy-mat-slider-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
/* 滑块行内的 label 右对齐：grid 首列固定 5.5em，三个「输入框 / 对话框 / 菜单」的右边缘贴齐滑块起点 */
.gy-mat-slider > .gy-mat-slider-label{text-align:right;white-space:nowrap}
.gy-mat-desc{min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.gy-mat-head .gy-mat-desc{flex:1 1 240px} /* 只有在 head 行里才横向撑满；单独放卡片里时不要拉伸 */
.gy-mat-chips{display:flex;gap:6px;flex-wrap:wrap;flex:none}
.gy-mat-chip-arrow{min-width:40px;justify-content:center;text-align:center;font-size:15px;line-height:20px;padding:4px 10px}
.gy-mat-chip{box-sizing:border-box;padding:4px 12px;border:.5px solid transparent;border-radius:999px;background:var(--dsw-alias-bg-module-platform);font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);cursor:pointer}
@media (hover:hover){.gy-mat-chip:hover:not(.gy-mat-active){background:var(--dsw-alias-interactive-bg-hover)}}
/* 激活的 chip「陷下去」。凹坑感来自方向性对比：上缘一道暗线压边 + 右下内阴影 + 左下一丝亮边受光，再加 1px 下沉。
   不能用青绿实线描边——一条亮线围在四周，眼睛看到的是「被框住」而不是「被压进去」。 */
.gy-mat-chip.gy-mat-active{
  background:var(--dsw-alias-appearance-selected-fill);
  border-color:var(--dsw-alias-border-l1);
  font-weight:500;
  box-shadow: var(--gy-chip-pit);
  transform:translateY(1px);
}
body[data-ds-dark-theme] .gy-mat-chip.gy-mat-active{ --gy-chip-pit: inset 0 1px 2px rgb(0 0 0 / .38), inset 0 2px 4px rgb(0 0 0 / .22), inset 0 -1px 0 rgb(255 255 255 / .11), inset 1px 0 0 rgb(0 0 0 / .18); }
body:not([data-ds-dark-theme]) .gy-mat-chip.gy-mat-active{ --gy-chip-pit: inset 0 1px 2px rgb(0 0 0 / .2), inset 0 2px 4px rgb(0 0 0 / .1), inset 0 -1px 0 rgb(255 255 255 / .75), inset 1px 0 0 rgb(0 0 0 / .06); }
/* 滑块：标签 / 滑块 / 读数三栏，自适应换行 */
.gy-mat-sliders{display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:8px 24px}
.gy-mat-slider{display:grid;grid-template-columns:5.5em minmax(0, 1fr) auto;align-items:center;gap:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
/* 滑块本体 + 左右 ±10 按钮：按钮是 label 的兄弟而不是子元素（嵌在 <label> 里点击会被转给 input） */
.gy-mat-slider-control{display:flex;align-items:center;gap:6px;min-width:0}
/* 滑轨自绘（原生 range 的未填充段在浅色下是深灰，和面板不协调）：已填充段用 button-info-fill（深浅都是饱和青绿），
   未填充段浅色改白底、深色保持原生深灰。分段边界 --gy-range-p 由 JSX 按当前值写入；按钮 / 键盘改动同样会更新。 */
.gy-mat-slider input[type=range]{-webkit-appearance:none;appearance:none;flex:1;min-width:0;width:100%;height:18px;margin:0;background:transparent;cursor:pointer}
.gy-mat-slider input[type=range]::-webkit-slider-runnable-track{height:8px;border-radius:999px;background:linear-gradient(to right,var(--dsw-alias-button-info-fill) 0 var(--gy-range-p,0%),var(--gy-range-rest,#3b3b3b) var(--gy-range-p,0%) 100%)}
.gy-mat-slider input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:16px;height:16px;margin-top:-4px;border-radius:50%;background:var(--dsw-alias-button-info-fill)}
/* 浅色模式：未填充段为白底（深色维持 #3b3b3b 的原有深灰观感） */
body:not([data-ds-dark-theme]) .gy-mat-slider input[type=range]{--gy-range-rest:#fff}
/* 只有图标，无底无边框；hover 仅提亮 */
.gy-mat-step{flex:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:15px;line-height:1;cursor:pointer;user-select:none}
.gy-mat-step:hover{color:var(--dsw-alias-label-primary);filter:brightness(1.35)}
.gy-mat-step:active{filter:brightness(1.6)}
.gy-mat-step:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
.gy-mat-slider output{min-width:3.5em;text-align:right;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.gy-mat-slider-hint{grid-column:1 / -1;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);margin-top:-4px}
/* 开关行：label 在左、checkbox 在右；checkbox 用 accent-color 跟主题 */
.gy-mat-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer}
.gy-mat-toggle input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-button-info-fill);cursor:pointer}
/* 配色：标签 + 取色器 + 十六进制文本框 */
.gy-color-grid{display:grid;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));gap:10px 24px}
.gy-color-field{display:grid;grid-template-columns:auto 28px minmax(0, 1fr);align-items:center;gap:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.gy-color-swatch{position:relative;width:28px;height:28px;border-radius:var(--dsw-radius-sm);border:.5px solid var(--dsw-alias-border-l3);overflow:hidden}
.gy-color-swatch input[type=color]{position:absolute;inset:-4px;width:calc(100% + 8px);height:calc(100% + 8px);border:0;padding:0;cursor:pointer}
.gy-color-hex{box-sizing:border-box;width:100%;height:28px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);font:inherit;font-size:12px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.gy-color-hex:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
/* 配色：预设下拉 + 锁定态 */
/* 配色：预设下拉（GySelect）+ 锁定态 */
.gy-color-preset{display:inline-flex;align-items:center;gap:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);flex:none}
/* 自绘下拉 GySelect：触发按钮沿用输入框的外观；列表 fixed 挂在触发器下方，配色全走 token，不用任何原生弹层。 */
.gy-select{position:relative;display:inline-flex;font:inherit}
.gy-select-trigger{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}
.gy-select-trigger:hover{background:var(--dsw-alias-interactive-bg-hover)}
.gy-select-trigger:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
.gy-select-chevron{flex:none;color:var(--dsw-alias-label-tertiary)}
.gy-select-list{z-index:1300;min-width:160px;max-width:min(320px,calc(100vw - 16px));max-height:min(360px,calc(100vh - 16px));overflow-y:auto;box-sizing:border-box;padding:4px;border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);background:var(--dsw-menu-surface-fill);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,none);backdrop-filter:var(--dsw-menu-backdrop-filter,none);font:inherit;font-size:13px;line-height:20px}
.gy-select-option{display:flex;align-items:center;gap:8px;min-height:30px;padding:5px 10px;border-radius:var(--dsw-radius-sm);cursor:pointer;color:var(--dsw-alias-label-primary)}
.gy-select-option[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover)}
.gy-select-option[aria-selected="true"]{background:var(--dsw-alias-interactive-bg-hover-accent)}
.gy-select-swatch{flex:none;width:10px;height:10px;border-radius:50%;box-shadow:0 0 0 .5px rgba(255,255,255,.25) inset}
.gy-select-option-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gy-select-check{flex:none;color:var(--dsw-alias-state-business-primary)}
/* 磨砂下弹层跟菜单材质，但不低于 64% 不透明：它是「要读字的菜单」，调得很透时文字会和后面卡片叠在一起 */
body[data-gy-material="glass"] .gy-select-list{background:color-mix(in srgb, var(--gy-menu-solid, var(--dsw-menu-surface-fill)) clamp(64%, calc(var(--gy-glass-menu,70) * 1%), 100%), transparent);-webkit-backdrop-filter:blur(var(--gy-glass-blur-menu, 5px)) saturate(1.5);backdrop-filter:blur(var(--gy-glass-blur-menu, 5px)) saturate(1.5)}
/* 锁定态不能整行降透明度：色块会被压暗、看起来像另一个颜色（曾让人误以为预设切换没生效）。只弱化文字，色块保持原色 */
.gy-color-locked{cursor:default}
.gy-color-locked .gy-color-label,.gy-color-locked .gy-color-hex{opacity:.55}
.gy-color-locked .gy-color-swatch input[type=color]{cursor:default}
.gy-color-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
/* 顶栏预设切换器：胶囊形触发按钮，色点 + 名称，箭头用宿主同款 chevron */
.gy-switch .gy-select-trigger{height:28px;padding:0 10px;border-radius:999px;background:var(--dsw-alias-button-floating-fill);border-color:var(--dsw-alias-border-l3)}
.gy-switch .gy-select-trigger:hover{background:var(--dsw-alias-button-floating-hover)}
.gy-switch .gy-select-value{max-width:88px;overflow:hidden;text-overflow:ellipsis}
.gy-switch-dot{flex:none;width:10px;height:10px;border-radius:50%;box-shadow:0 0 0 .5px rgba(255,255,255,.25) inset}
/* 顶栏预设切换器的显示开关：<body data-gy-preset-switch> 由 applyGlass 按「配色」卡里的开关写入 */
body[data-gy-preset-switch="off"] .gy-switch{display:none}
/* 开关行上方的一句说明（开关本身只有几个字，不说清楚管什么） */
.gy-mat-toggle-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);margin-top:2px}
`;

   /**
     * 把组件级样式写进页面：每次挂载都新建一个 <style>，并先清掉同包残留标签——
     * 既不会在 HMR 时累积多份，也不会出现新旧实例共用一个标签、旧实例释放时把新样式一起删掉的竞态。
    * @param {object} ctx 插件上下文，用于登记释放。
    */
   function mountStyle(ctx) {
      document.head.querySelectorAll('style[data-plugin="' + PKG + '"]').forEach((stale) => stale.remove());
      const tag = document.createElement('style');
      tag.dataset.plugin = PKG;
      tag.textContent = CSS;
      document.head.appendChild(tag);
      ctx.effect(() => () => { tag.remove(); });
   }

    return {
      inject: ['theme', 'slots', 'locale'],
      /**
       * 挂载：叠 token 覆盖层 + 组件级样式 + 材质预设（应用持久化值、注册设置行）。
       * 静态客户端插件不在宿主 guardedTheme 的自动清理范围内，overrideTokens 的 disposer
       * 必须自己挂到 ctx.effect，否则禁用后 --dsw-* token 会永久残留在 body 上。
       * @param {object} ctx 注入了 theme / slots / locale 服务的上下文。
       */
      apply(ctx) {
        const disposeTokens = ctx.theme.overrideTokens(PKG, TOKENS);
        ctx.effect(() => () => { disposeTokens(); });
        mountStyle(ctx);

        /* 材质 / 阴影强度 / 磨砂参数：立即应用持久化的值；跨标签页用 storage 事件同步；
           释放时只清理本实例写入的变量（实例标记 OWNER），避免 HMR 时新旧实例互相抹掉 */
        applyMaterial(readMaterial());
        applyStrength(readStrength());
        applyGlass(readGlass());
        applyColors(readColors());
        const onStorage = (event) => {
          if (event.key === MATERIAL_KEY || event.key === null) applyMaterial(readMaterial());
          if (event.key === STRENGTH_KEY || event.key === null) applyStrength(readStrength());
          if (event.key === GLASS_KEY || event.key === null) applyGlass(readGlass());
          if (event.key === COLOR_KEY || event.key === null) applyColors(readColors());
        };
        window.addEventListener('storage', onStorage);
        ctx.effect(() => () => {
          window.removeEventListener('storage', onStorage);
          document.body.removeAttribute('data-gy-material');
          document.body.removeAttribute('data-gy-ambient');
          document.body.removeAttribute('data-gy-ambient-dir');
          document.body.removeAttribute('data-gy-whale');
          document.body.removeAttribute('data-gy-preset-switch');
          const kf = document.getElementById('gy-whale-kf'); if (kf) kf.remove();
          if (document.body.style.getPropertyValue('--gy-glass-owner').trim() === OWNER) {
            for (const name of ['--gy-glass-owner', '--gy-strength', '--gy-glass-composer', '--gy-glass-dialog', '--gy-glass-menu', '--gy-glass-blur-composer', '--gy-glass-blur-dialog', '--gy-glass-blur-menu', '--gy-accent', '--gy-accent-light', '--gy-bg']) {
              document.body.style.removeProperty(name);
            }
          }
        });

        /* 设置里单开一个「外观与材质」分区（settings.section）：order 15 排在通用设置（0）、模型（10）之后。
           settings.section 不像 settings.general.item 那样自动注入 locale 座位：label 用 thunk 跟随语言，
           组件的 t 通过注册项的 inject 显式传入（宿主 agent-presets 分区也是这么做的） */
        /* 清理历史自检面板（曾用 setTimeout 挂载，游离于插件生命周期之外，重载不会清） */
        document.querySelectorAll('#gy-probe').forEach((el) => el.remove());
        ctx.effect(() => ctx.locale.register(MATERIAL_NS, MATERIAL_DICTS));
        const t = ctx.locale.bind(MATERIAL_NS);
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'gy-material', order: 15, label: () => t('material.title'),
          inject: () => ({ t }), // inject 必须是「返回 props 的函数」，传普通对象会被 slots 层静默跳过（组件不渲染）
        }, MaterialRow));

        /* 顶栏右上角的预设切换器：挂在会话标题栏右侧工具区（list slot，session 作用域）。order -5 排在
           better-sidebar 的按钮之前；inject 必须是返回 props 的函数（settings.section 同理）。 */
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: 'gy-preset-switch', order: -5, locale: MATERIAL_NS,
          inject: () => ({ t }),
        }, PresetSwitcher));
      },
    };
  },
});
