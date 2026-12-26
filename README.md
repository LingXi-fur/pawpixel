<div align="center">

<img src="./public/favicon.svg" width="84" height="84" alt="PawPixel Logo" />

# 👾 PawPixel · 极简零依赖像素兽设 & 动态 GIF 表情包工坊

**零框架 · 零运行时依赖 (`dependencies: {}`) · 整站打包 `< 15 kB gzip` · 0% 后台 CPU 占用的极致轻量化像素动图与拼豆工坊！**

[![Live App](https://img.shields.io/badge/🌐_20ms秒开画像素-lingxi--fur.github.io%2Fpawpixel-f59e0b?style=for-the-badge)](https://lingxi-fur.github.io/pawpixel/)
[![GitHub Release](https://img.shields.io/github/v/release/LingXi-fur/pawpixel?style=for-the-badge&color=059669)](https://github.com/LingXi-fur/pawpixel/releases)
[![Zero Dependencies](https://img.shields.io/badge/Runtime_Deps-0-10b981?style=for-the-badge)](#%E6%9E%81%E8%87%B4%E8%BD%BB%E9%87%8F%E5%8C%96%E8%AE%BE%E8%AE%A1)
[![License: MIT](https://img.shields.io/badge/License-MIT-2563eb?style=for-the-badge)](./LICENSE)

[简体中文](./README.md) · [English](./README_EN.md) · [💬 晒像素动图与反馈区](https://github.com/LingXi-fur/pawpixel/discussions)

</div>

---

## ⚡ 极致轻量化设计：用最少的资源，做最完整的功能！

- **📦 `0` 运行时依赖**：不引入 Vue / React / Tailwind / 第三方 GIF 库，纯手写原生 TypeScript + HTML5 Canvas + 150 行手写 LZW **GIF89a 动图编码器**，整站压缩后仅 **~10 kB**，展馆弱网环境也能 20 毫秒秒开，页面切到后台自动暂停重绘、CPU 占用归零！
- **🎨 完整像素兽设工作台 (`16×16` / `24×24` / `32×32`)**：
  - 画笔 (`B`) · 橡皮 (`E` / 右键) · 漫水填充 (`G`) · 吸管 (`I`) · **🪞 左右镜像对称 (`M`)** · **🎨 一键全局换毛色** · **🧅 洋葱皮残影 (`O`)** · 25 步撤销重做 (`⌘Z`)
- **🐾 4 套内置 2 帧眨眼兽头底稿**：异瞳白茶狐 / 赛博星云狼 / 元气橘猫猫 / 薄荷小龙 —— 零画功 10 秒点「一键换毛色」就能改成你自己的动态像素头像！
- **📸 照片 / 兽设图一键转像素画**：拖入毛片或设图直接转为可编辑像素矩阵。
- **🎞️ 真透明动态 GIF89a 表情包导出**：纯前端手写编码器直接导出无损锐利放大的透明底循环 `.gif`，直接导入 QQ / 微信 / Discord / Telegram 表情包！
- **🧿 拼豆网格图纸 PNG + 精灵表导出**：自动标注行列坐标、5×5 粗参考线、色号字母与精确豆数清单（兽聚手工拼豆无料神器！）。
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

🐾 探索同作者完整 Furry 开源矩阵（**FurKit / PawBoard / PawTuber / FurDex / PawBeats / PawPixel**）👉 https://github.com/LingXi-fur
