# 中国历史导图 (Chinese History Timeline)

这是一个基于 Web 的交互式中国历史时间轴应用。它以横向时间轴为主视图，支持流畅的拖拽、缩放、搜索和筛选，旨在帮助用户清晰地梳理中国历史脉络，从传说时代一直到现代。

## ✨ 核心特性

*   **高性能渲染**: 使用 HTML5 Canvas 自绘引擎，支持 60fps 的流畅拖拽与惯性滚动。
*   **交互式体验**:
    *   **平滑缩放**: 支持鼠标滚轮/触控板缩放，以当前指针为锚点，无级调整时间粒度。
    *   **智能导航**: 点击“时期”或“事件”查看详情，支持跳转到特定年份。
    *   **深度搜索**: 支持按事件、人物、关键词搜索，并自动跳转到相关历史时刻。
*   **多维度展示**:
    *   **历史分期**: 清晰展示朝代更替（Eras）。
    *   **关键事件**: 时间轴上的关键节点（Events）。
    *   **统治者**: 历代皇帝/统治者在位时间的可视化（Rulers）。
    *   **多层级细节**: 缩放时自动调整信息密度，宏观可看朝代，微观可看具体事件。
*   **现代化技术栈**: React 18 + TypeScript + Vite，模块化架构。

## 🛠️ 工程结构

```
src/
├── core/           # 核心逻辑
│   ├── filtering.ts  # 搜索与筛选算法
│   ├── types.ts      # TypeScript 类型定义 (Era, Event, Ruler)
│   └── utils.ts      # 通用工具函数
├── data/           # 数据层
│   └── history.ts    # 历史数据集 (目前为静态文件)
├── ui/             # 界面组件
│   ├── components/
│   │   ├── TimelineCanvas.tsx  # 核心组件：基于 Canvas 的时间轴渲染器
│   │   ├── DetailPanel.tsx     # 详情侧边栏
│   │   ├── EraNav.tsx          # 底部朝代导航条
│   │   └── ...
│   ├── App.tsx       # 主应用入口
│   └── styles.css    # 全局样式
└── main.tsx        # 入口文件
```

## 🚀 快速开始

### 环境要求
*   Node.js 16+
*   npm or yarn or pnpm

### 安装与运行

1.  **安装依赖**
    ```bash
    npm install
    ```

2.  **启动开发服务器**
    ```bash
    npm run dev
    ```
    打开浏览器访问 `http://localhost:5173` (端口可能会变)。

3.  **构建生产版本**
    ```bash
    npm run build
    ```

## 🗓️ 规划与优化 (Roadmap & Optimization)

为了将本项目从“原型”进化为“生产级产品”，后续可在以下方向深入优化：

### 1. 数据架构升级 (Data Architecture)
*   **现状**: 所有数据硬编码在 `src/data/history.ts`，导致首屏包体积随数据量线性增长。
*   **优化方案**:
    *   **分片加载 (Chunking)**: 将历史数据按“世纪”或“朝代”拆分为多个 JSON 文件，根据视口位置（Viewport）动态 `fetch` 加载。
    *   **数据库集成**: 引入 `SQLite WASM` 或 `IndexedDB`，在前端建立高效的结构化查询能力，支持数万条事件的毫秒级检索。
    *   **数据结构优化**: 采用 FlatBuffers 或 Protobuf 减少网络传输体积。

### 2. 渲染性能优化 (Rendering)
*   **现状**: `TimelineCanvas` 在每一帧重绘整个视口内的元素。
*   **优化方案**:
    *   **分层渲染 (Layering)**: 使用 `OffscreenCanvas` 将静态背景（网格、刻度、朝代背景）缓存为位图，仅在拖拽时重绘动态前景。
    *   **空间索引 (Spatial Indexing)**: 引入 QuadTree (四叉树) 或 R-Tree 优化点击命中检测 (Hit Testing)，避免遍历所有对象。
    *   **LOD (Level of Detail)**: 在在大范围缩放时，自动隐藏次要事件，仅渲染关键节点，减少 Canvas 绘制指令数量。

### 3. 功能延展 (Features Extension)
*   **地图联动 (Geo-Spatial)**:
    *   集成 Leaflet 或 Mapbox。当时间轴停留在某一年时，地图自动切换到该年份的疆域图和事件发生地。
*   **并行时间轴 (Parallel Timelines)**:
    *   增加“世界史”对照泳道，让用户直观对比同一时间段（如罗马帝国 vs 汉朝）的东西方文明。
*   **全文检索引擎**:
    *   引入 `FlexSearch` 或 `MiniSearch` 替代简单的字符串 `filter`，支持模糊搜索、拼音搜索和权重排序。

### 4. 移动端体验 (Mobile UX)
*   **手势增强**: 支持双指捏合缩放（Pinch-to-zoom）而非依赖模拟滚轮。
*   **触觉反馈**: 滚动流经关键年代时提供微弱震动反馈。

## 📝 原始需求与愿景

> (保留自原始规划文档)

*   **受众**: 历史爱好者、学生、需要快速查阅历史脉络的用户。
*   **核心范围**: 黄帝/炎帝 → 1949 新中国成立。
*   **内容实体**: Era (朝代), Polity (政权), Event (事件), Person (人物), Topic (主题)。

---
**License**: MIT
