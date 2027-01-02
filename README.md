<div align="center">

<img src="./public/favicon.svg" width="84" height="84" alt="PawPixel Logo" />

# 👾 PawPixel · 极简零依赖像素兽设 & 动态 GIF 表情包工坊

**零框架 · 零运行时依赖 · 本地像素画、透明动图和拼豆备料工具**

[![Live App](https://img.shields.io/badge/🌐_20ms秒开画像素-lingxi--fur.github.io%2Fpawpixel-f59e0b?style=for-the-badge)](https://lingxi-fur.github.io/pawpixel/)
[![GitHub Release](https://img.shields.io/github/v/release/LingXi-fur/pawpixel?style=for-the-badge&color=059669)](https://github.com/LingXi-fur/pawpixel/releases)
[![Zero Dependencies](https://img.shields.io/badge/Runtime_Deps-0-10b981?style=for-the-badge)](#%E6%9E%81%E8%87%B4%E8%BD%BB%E9%87%8F%E5%8C%96%E8%AE%BE%E8%AE%A1)
[![License: MIT](https://img.shields.io/badge/License-MIT-2563eb?style=for-the-badge)](./LICENSE)

[简体中文](./README.md) · [English](./README_EN.md) · [💬 晒像素动图与反馈区](https://github.com/LingXi-fur/pawpixel/discussions)

</div>

## v1.2 备料与工程

- **用量**按当前帧统计。选色卡后展开「算用量与库存缺口」，输入份数、备用量和已有库存。同一色号先合并再向上取整，最后扣一次库存。例子中的某色每份用 2 颗，做 3 份、加 10% 备用，需备 7 颗。已有 5 颗就只需补 2 颗。
- **清单**可直接复制缺货项，CSV 包含每一种颜色的计算过程。Mard、Artkal 是内置近似色卡，购买前请看实物确认。库存默认只在当前页面生效，可选择记在本机。自定义色按 HEX 区分，不随编号变化。
- **保存工程**能带走尺寸、帧率和所有帧，工程和分享链接都不含库存。工程导入和画布缩放可撤销。原来的分享链接仍可打开，较大的作品建议发送工程文件。
- **图片转换**从中间裁一块正方形，画布读取区最大为 256 × 256。动图导出保留一个透明色和 255 个不透明色，超出时选近似色。

---

## ⚡ 极致轻量化设计：用最少的资源，做最完整的功能！

- **原生 TypeScript 与 Canvas**。预览离开视口、页面隐藏或只有一帧时不运行播放定时器。系统偏好减少动态效果时默认暂停。
- **🎨 完整像素兽设工作台 (`16×16` / `24×24` / `32×32`)**：
  - 画笔 (`B`) · 橡皮 (`E` / 右键) · 漫水填充 (`G`) · 吸管 (`I`) · **🪞 左右镜像对称 (`M`)** · **🎨 一键全局换毛色** · **🧅 洋葱皮残影 (`O`)** · 25 步撤销重做 (`⌘Z`)
- **🐾 8 套内置 2 帧眨眼兽头底稿 + [兽设联动页](https://lingxi-fur.github.io/studio/)直达**：异瞳白茶狐 / 赛博星云狼 / 元气橘猫猫 / 薄荷小龙 / 垂耳奶兔 / 团子小熊猫 / 云绒雪豹 / 焦糖柴犬 —— 也可从兽设联动页直接带着 5 色配色进来，一键导透明 GIF 或算拼豆缺口！
- **📸 照片 / 兽设图一键转像素画**：拖入毛片或设图直接转为可编辑像素矩阵。
- **🎞️ 真透明动态 GIF89a 表情包导出**：纯前端手写编码器直接导出无损锐利放大的透明底循环 `.gif`，直接导入 QQ / 微信 / Discord / Telegram 表情包！
- **🧿 44 色 CIE Lab 拼豆匹配、缺口算量与网格图纸 PNG**：内置 Mard / Artkal 近似色卡，支持一键吸附色号、按份数/备用量/已有库存计算缺口并导出补货清单与精灵表（兽聚手工拼豆无料神器！）。
- **🔗 RLE 压缩短链分享 (`#px=...`)**：免登录直接把多帧像素动画编码进链接分享给朋友！

---

## 🛠️ 本地开发

```bash
git clone https://github.com/LingXi-fur/pawpixel.git
cd pawpixel
npm install
npm run dev
npm test
npm run build
```

🐾 探索全部 11 个免登录 Furry 本地工具与[拼豆试算练习](https://lingxi-fur.github.io/try/#beads) 👉 **[LingXi Furry 开源总站](https://lingxi-fur.github.io/)** · [GitHub 主页](https://github.com/LingXi-fur)
