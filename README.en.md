# dsh-gy-theme

[English](./README.en.md) | [简体中文](./README.md)

A skin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH): **two materials — frosted glass or clay soft-UI — with 15 color presets or your own**, plus an ambient glow and a logo animation. Follows light/dark mode automatically; no fonts, layout or host features are touched.

Highlights:

- **15 color presets** (Mung Bean / Mist / Cinnabar … drawn from the Morandi palette, contrast-checked for both light and dark), switchable from the title bar in one click, or pick any CSS color of your own
- **Two materials**: Frosted (default — the composer, dialogs and menus become glass with adjustable transparency and blur, including the `/` command menu) and Clay (soft-UI shadows only)
- **Ambient glow**: a soft tint in the preset color at one corner of the canvas, fading toward the opposite corner; direction and strength are adjustable
- **Whale animation**: the top-left logo can swing or spin
- Disable the plugin and everything reverts

## Preview

| Dark | Light |
| --- | --- |
| ![Dark](assets/dark.png) | ![Light](assets/light.png) |

| Slash menu (dark) | Slash menu (light) |
| --- | --- |
| ![Slash menu dark](assets/slash-menu-dark.png) | ![Slash menu light](assets/slash-menu-light.png) |

The command menu that opens when you type `/` in the composer: every surface floating above the conversation is frosted glass, so text behind it blurs into a soft band instead of showing through sharply.

Settings → Appearance & material: material / colors / transparency on the first screen; ambient glow / blur radius (shown when **Advanced** is on) / whale animation below.

| Settings (upper) | Settings (lower) |
| --- | --- |
| ![Settings upper](assets/settings1.png) | ![Settings lower](assets/settings2.png) |

## Settings

Where: Settings → Appearance & material.

| Setting | What it does |
| --- | --- |
| Material | Clay / Frosted (default). Frosted turns the surfaces floating above content — composer, dialogs, menus — into frosted glass |
| Shadow strength | 0–200%; 0 is flat, 100 is the baseline |
| Colors | 15 presets or **Custom**; colors are locked under a preset — pick **Custom** to edit the accent and the background (which tints every surface). Any CSS color is accepted. The title-bar preset switcher can be turned off |
| Transparency | Frosted only: one slider each for the composer, dialogs and menus; higher is more transparent, 100% is clear glass. Blur follows transparency by default (more transparent = clearer); turn on **Advanced** to set the three blur radii separately |
| Ambient glow | Frosted only: on/off, the glowing corner (four directions), strength |
| Whale animation | On/off; Swing (angle / speed) or Spin (direction / rest / speed) |

All settings are stored locally in the browser and sync across tabs automatically.

## Install

Requires DSH `0.4.1-alpha.1` or later 0.4.x (see `engines.dsh`).

Option 1: install the local directory from a DSH session (recommended):

```text
plugin_manager install_bundle target=<absolute path to this directory>
```

Option 2: command line

```powershell
dsh plugin --profile desktop add <absolute path to this directory>
```

Option 3: GUI — **Plugins → Add plugin**, paste the directory path.

Usually takes effect immediately (client HMR); refresh the page if nothing changes. Disabling / re-enabling remounts the token override layer.

## Acknowledgements & license

- [SkyWingDN/dsh-fairy-zzz](https://github.com/SkyWingDN/dsh-fairy-zzz): the starting point for the accent color
- [Lhy723/dsh-neu-theme](https://github.com/Lhy723/dsh-neu-theme): the pressed-pit idea
- [webkubor/dsh-bloom-theme](https://github.com/webkubor/dsh-bloom-theme): the 14 Morandi presets other than Mung Bean

Only color values and formulas were referenced; no code or assets were reused.

MIT
