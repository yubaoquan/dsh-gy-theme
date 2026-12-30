/**
 * dsh-gy-theme 的客户端半边：把 DSH 的强调色换成青绿高亮，底色换成黛蓝。
 *
 * 做三件事，都通过 ctx.effect 登记释放，禁用 / 热重载后不会残留：
 *   1. ctx.theme.overrideTokens —— 在活动主题之上叠一层 token 覆盖：青绿强调色 + 黛蓝底色，深浅色各取一套值；
 *   2. 一段 <style> 补 token 覆盖不到的高亮：::selection 与 caret-color；
 *   3. 同一段 <style> 里的一套轻拟物质感：「新会话」青绿胶囊与输入坑内两个圆键凸起，
 *      当前会话 / 当前页与输入卡是凹坑；左右侧栏、顶栏与左栏的按钮区 / 账号栏是高出来的板块（边缘投影）；
 *      其余行与按钮保持宿主原样。
 *
 * 不渲染 React 组件，不改字体与布局；几何改动只有「新会话」按钮的胶囊圆角。
 * 底色整套换成黛蓝（参考 webkubor/dsh-bloom-theme 的 mist 配色，色相 240）；文字、状态色、遮罩保持宿主原样。
 * 强调色取自 SkyWingDN/dsh-fairy-zzz；凸起 / 凹坑公式由 Lhy723/dsh-neu-theme 的凸起反转而来。
 */
window.__ModuleLoader__.load({
  id: 'dsh-gy-theme',
  factory() {
    const PKG = 'dsh-gy-theme';

    /* ---------- 配色常量 ---------- */
    const LIME = '#84c840';             // accent：唯一强调色，主行动填充 / 选中指示（深色模式）。色相 90°、亮度适中，不刺眼
    const LIME_HOVER = '#96d656';       // accent 悬停（深色：略亮）
    const LIME_HOVER_LIGHT = '#76b838'; // 浅色下按钮的悬停（略深：填充本身已亮，再变浅在白底上看不出）
    const OLIVE = '#4f7d1e';            // accent-dim：浅色纸面上的文字 / 链接 / 描边青绿（白底 4.9:1）
    const OLIVE_DEEP = '#233a0a';       // 更深一档的青绿：浅色下的思考态文字、「提问」角标的底
    const INK = '#0a0b08';              // ink-0：青绿填充上的文字与图标
    const AMBER = '#ffde00';            // amber：警示（只给语义，不当第二强调色）

    /* ---------- 黛蓝底色（参考 dsh-bloom-theme 的 mist 配色：色相 240） ---------- */
    const HUE = 240;                        // 黛蓝色相
    const MIST = '146, 168, 179';          // bloom 的「气质轨」雾蓝 RGB：描边 / 悬停 / 骨架都用它的低透明度
    /** 深色底面：OKLCH 亮度 L（%），彩度默认 0.02，可选不透明度 A。 @param {number} L @param {number} [C] @param {number} [A] */
    const navy = (L, C = 0.02, A = 1) => `oklch(${L}% ${C} ${HUE}${A < 1 ? ' / ' + A : ''})`;
    /** 浅色底面：同上，彩度默认 0.01（浅色底彩度要压得更低，否则发紫）。 */
    const navyL = (L, C = 0.01, A = 1) => `oklch(${L}% ${C} ${HUE}${A < 1 ? ' / ' + A : ''})`;
    /** 雾蓝低透明度（深色用）。 @param {number} a */
    const mist = (a) => `rgba(${MIST}, ${a})`;
    /** 深岩蓝低透明度（浅色描边 / 悬停用）。 @param {number} a */
    const inkNavy = (a) => `rgba(38, 52, 80, ${a})`;

    /**
     * 半透明青绿：等价于 rgba(LIME, alpha)，用 color-mix 从常量派生，换主色只改一行。
     * @param {number} alpha 不透明度 0–1。
     * @returns {string} 可直接写进 CSS 的颜色值。
     */
    const tint = (alpha) => `color-mix(in srgb, ${LIME} ${Math.round(alpha * 100)}%, transparent)`;

    /* ---------- 主题 token 覆盖层：每个键 = { light, dark } ---------- */
    const TOKENS = {
      /* ① 主强调：焦点环、引用链接、代码搜索匹配、composer 提示边、轨迹轮次高亮、toast 操作 */
      '--dsw-alias-state-business-primary': { light: OLIVE, dark: LIME },
      /* 选中底 / 标签底 / 悬停底，青绿 ≤ 22% */
      '--dsw-alias-state-business-tertiary': { light: tint(.22), dark: tint(.14) },
      /* 品牌强调：上传进度条、单选 / 复选框 accent-color、账户卡片勾选描边 */
      '--dsw-alias-brand-primary': { light: OLIVE, dark: LIME },
      '--dsw-alias-link': { light: OLIVE, dark: LIME },
      /* toast 在深浅两套配色里都是深底，操作色两套都用青绿 */
      '--dsw-alias-toast-action': { light: LIME, dark: LIME },
      '--dsw-alias-trajectory-accent': { light: OLIVE, dark: LIME },
      /* 「新品牌色」：拖放高亮、dock 插入光标、桌面更新提示边框、账户通知图标 */
      '--dsw-alias-brand-primary-new-colorprimary-new-color': { light: OLIVE, dark: LIME },
      /* CodeMirror 选区与文档预览选区 */
      '--dsw-alias-bg-document-selection': { light: tint(.4), dark: tint(.4) },

      /* ② 按钮：青绿填充 + 墨色文字（发送键 = button-info-fill + label-on-color） */
      '--dsw-alias-button-primary-fill': { light: LIME, dark: LIME },
      '--dsw-alias-button-primary-hover': { light: LIME_HOVER_LIGHT, dark: LIME_HOVER },
      '--dsw-alias-button-info-fill': { light: LIME, dark: LIME },
      '--dsw-alias-button-info-hover': { light: LIME_HOVER_LIGHT, dark: LIME_HOVER },
      '--dsw-alias-label-primary-foreground': { light: INK, dark: INK },
      '--dsw-alias-label-on-color': { light: INK, dark: INK },

      /* ③ 深度思考态文字与扫光（默认为蓝，改为青绿同系） */
      '--dsw-alias-label-deep-diving': {
        light: `color-mix(in srgb, ${OLIVE} 70%, ${OLIVE_DEEP})`,
        dark: `color-mix(in srgb, ${LIME} 55%, #9aa0a6)`,
      },
      '--dsw-alias-label-deep-diving-shimmer': {
        light: `color-mix(in srgb, ${OLIVE} 30%, ${OLIVE_DEEP})`,
        dark: `color-mix(in srgb, ${LIME_HOVER} 65%, ${LIME})`,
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

    /* token 覆盖不到的高亮与质感，用一段 <style> 补齐。组件级规则只用 data-slot / data-composer-card /
       role / aria / 局部类名后缀这些相对稳定的选择器，不用哈希前缀，DSH 升级后不易失效。 */
    const CSS = `
/* ① 文本选区统一青绿底墨字；插入符深色青绿、浅色橄榄（白底上青绿细线几乎看不见） */
::selection{background:${LIME};color:${INK}}
textarea,input{caret-color:${OLIVE}}
body[data-ds-dark-theme] textarea,body[data-ds-dark-theme] input{caret-color:${LIME}}

/* ② 轻拟物阴影变量（光源在左上），深浅各一套。
   凸起走软拟物（soft-UI）路线：按钮与所在面板是同一种材料，只靠两道很轻的阴影区分——
   顶边一线极淡高光 + 底边一线极淡暗线 + 右下一点小投影；不用渐变帽沿与大投影，否则会变成脱离面板的「药片」。
  --gy-lime-raise / -hover / --gy-lime-press：青绿面（「新会话」、发送键）的凸起 / 悬停 / 按下
   青绿面与深岩蓝底色差很强，颜色会抢走「凸」的信息，所以它的阴影要比深色面重一档（仍不用渐变帽沿）
   --gy-raise-lg / -hover：深色面（输入坑内「+」圆键）的凸起 / 悬停
   --gy-pit-sm：激活态的凹坑（顶边内阴影 + 右下内壁反光）；--gy-elev-color：层级投影色 */
:root{
  --gy-lime-raise: inset 0 1px 0 rgba(255,255,255,.55), inset 0 -2px 2px rgba(0,0,0,.10), 0 2px 4px rgba(0,0,0,.18), 3px 4px 10px rgba(0,0,0,.12);
  --gy-lime-raise-hover: inset 0 1px 0 rgba(255,255,255,.6), inset 0 -2px 2px rgba(0,0,0,.10), 0 3px 6px rgba(0,0,0,.22), 4px 6px 14px rgba(0,0,0,.15);
  --gy-lime-press: inset 1px 1px 3px rgba(0,0,0,.22), inset 0 1px 0 rgba(0,0,0,.08);
  --gy-raise-lg: inset 0 1px 0 rgba(255,255,255,.75), inset 0 -1px 0 rgba(0,0,0,.05), 0 1px 2px rgba(0,0,0,.12), 2px 2px 6px rgba(0,0,0,.08);
  --gy-raise-lg-hover: inset 0 1px 0 rgba(255,255,255,.85), inset 0 -1px 0 rgba(0,0,0,.05), 0 2px 4px rgba(0,0,0,.14), 3px 3px 8px rgba(0,0,0,.10);
  --gy-pit-sm: inset 0 1px 0 rgba(0,0,0,.16), inset 2px 2px 5px rgba(0,0,0,.12), inset -1px -1px 3px #fff;
  --gy-elev-color: rgba(38,52,80,.16);
}
body[data-ds-dark-theme]{
  --gy-lime-raise: inset 0 1px 0 rgba(255,255,255,.4), inset 0 -2px 2px rgba(0,0,0,.22), 0 2px 4px rgba(0,0,0,.55), 3px 4px 10px rgba(0,0,0,.45);
  --gy-lime-raise-hover: inset 0 1px 0 rgba(255,255,255,.45), inset 0 -2px 2px rgba(0,0,0,.22), 0 3px 6px rgba(0,0,0,.6), 4px 6px 14px rgba(0,0,0,.5);
  --gy-lime-press: inset 1px 1px 3px rgba(0,0,0,.35), inset 0 1px 0 rgba(0,0,0,.15);
  --gy-raise-lg: inset 0 1px 0 rgba(255,255,255,.08), inset 0 -1px 0 rgba(0,0,0,.22), 0 1px 2px rgba(0,0,0,.3), 2px 2px 6px rgba(0,0,0,.28);
  --gy-raise-lg-hover: inset 0 1px 0 rgba(255,255,255,.1), inset 0 -1px 0 rgba(0,0,0,.22), 0 2px 4px rgba(0,0,0,.35), 3px 3px 8px rgba(0,0,0,.3);
  --gy-pit-sm: inset 0 1px 0 rgba(0,0,0,.75), inset 2px 2px 5px rgba(0,0,0,.55), inset -1px -1px 3px rgba(255,255,255,.06);
  --gy-elev-color: rgba(0,0,0,.55);
}

/* ③ 「新会话」→ 青绿胶囊（宿主默认是无底色的 ghost 按钮，不走强调色 token），软拟物凸起，按下时压回去。
   不描边：边缘靠高光与投影勾勒；边框宽度也要归零——只改透明的话背景会延伸到边框下方，底部会露出一线亮边。 */
[data-slot="sidebar.session.action"] button{
  background:${LIME}!important;color:${INK}!important;border:0!important;
  border-radius:999px!important;font-weight:700!important;
  box-shadow: var(--gy-lime-raise);
}
[data-slot="sidebar.session.action"] button *{color:${INK}!important}
[data-slot="sidebar.session.action"] button:hover{
  background:#d4efb5!important;
  box-shadow: var(--gy-lime-raise-hover);
}
[data-slot="sidebar.session.action"] button:active{box-shadow: var(--gy-lime-press)}

/* ④ 侧栏树（会话 / 工作区 / 搜索结果行）：只有当前会话是凹坑（底色仍用宿主的中性选中灰），
   文字与图标用强调色（取 business-primary token，深色青绿 / 浅色橄榄自动切换）；其余行保持宿主原样。
   只限定在侧栏工作区槽位内，不影响文件树等其他 treeitem。 */
[data-slot="sidebar.workspaces"] [role="treeitem"][aria-selected="true"]{
  color: var(--dsw-alias-state-business-primary)!important;
  box-shadow: var(--gy-pit-sm)!important;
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
}
button[class*='_panelRow'][aria-current="page"] *,
button[class*='_panelRow'][aria-expanded="true"] *{
  color: var(--dsw-alias-state-business-primary)!important;
}

/* ⑥ 输入卡 → 凹坑。把轻拟物的「凸起」公式逐项反转（光源在左上）：
   凸起 = 顶边内高光 + 底边内暗线 + 向右下的外投影；凹坑 = 顶边内阴影 + 底边反光 + 投影搬进内部。
   坑底 --gy-pit-floor 比宿主卡片更深一层（宿主卡片比画布浅，是「浮起的盘子」）。
   未聚焦是浅坑；聚焦时坑底更暗、内阴影更深，像「点进去往里陷」。
   不画外圈焦点环：描边会把坑沿「描」出来，抵消凹陷感（光标本身已是青绿色）；只作用于卡片本身，不影响卡内弹层。 */
[data-composer-card]{
  --gy-pit-floor: color-mix(in srgb, var(--dsw-specific-input-major) 94%, #000);
  --gy-pit-floor-focus: color-mix(in srgb, var(--dsw-specific-input-major) 88%, #000);
 --gy-pit-shadow:
    inset 0 1px 0 rgba(0,0,0,.14), inset 0 -1px 0 #fff,
    inset 3px 3px 8px rgba(0,0,0,.09), inset -2px -2px 6px rgba(255,255,255,.8);
 --gy-pit-shadow-focus:
    inset 0 1px 0 rgba(0,0,0,.22), inset 0 -1px 0 #fff,
    inset 6px 6px 14px rgba(0,0,0,.17), inset -3px -3px 8px rgba(255,255,255,.9);
 background-color: var(--gy-pit-floor)!important;
 box-shadow: var(--gy-pit-shadow)!important;
}
body[data-ds-dark-theme] [data-composer-card]{
  --gy-pit-floor: color-mix(in srgb, var(--dsw-specific-input-major) 45%, var(--dsw-alias-bg-base));
  --gy-pit-floor-focus: color-mix(in srgb, var(--dsw-specific-input-major) 25%, var(--dsw-alias-bg-base));
 --gy-pit-shadow:
    inset 0 1px 0 rgba(0,0,0,.6), inset 0 -1px 0 rgba(255,255,255,.05),
    inset 3px 3px 8px rgba(0,0,0,.35), inset -2px -2px 6px rgba(255,255,255,.04);
 --gy-pit-shadow-focus:
   inset 0 1px 0 rgba(0,0,0,.9), inset 0 -1px 0 rgba(255,255,255,.08),
   inset 7px 7px 16px rgba(0,0,0,.7), inset -3px -3px 8px rgba(255,255,255,.055);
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
      inject: ['theme'],
      /**
       * 挂载：叠 token 覆盖层 + 组件级样式。
       * 静态客户端插件不在宿主 guardedTheme 的自动清理范围内，overrideTokens 的 disposer
       * 必须自己挂到 ctx.effect，否则禁用后 --dsw-* token 会永久残留在 body 上。
       * @param {object} ctx 注入了 theme 服务的上下文。
       */
      apply(ctx) {
       const disposeTokens = ctx.theme.overrideTokens(PKG, TOKENS);
        ctx.effect(() => () => { disposeTokens(); });
       mountStyle(ctx);
      },
    };
  },
});
