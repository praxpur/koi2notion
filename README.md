<div align="center">
  <h1>📚 Koi2Notion</h1>
  <p><strong>优雅地将 Kindle 笔记同步到 Notion</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Electron-32-47848F?style=flat&logo=electron&logoColor=white" alt="Electron">
    <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=white" alt="React">
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript">
    <img src="https://img.shields.io/badge/Tailwind-3-38BDF8?style=flat&logo=tailwindcss&logoColor=white" alt="Tailwind">
    <img src="https://img.shields.io/badge/License-MIT-green?style=flat" alt="License">
  </p>
</div>

---

## ✨ 功能特性

### 核心功能
- 📖 **智能解析** - 自动识别 Kindle 中英文剪贴板格式
- 🔄 **同步到 Notion** - 桌面版和命令行共用一个同步引擎
- 🎯 **智能去重** - NFC 标准化 + 模糊匹配，避免重复同步
- 📝 **笔记配对** - 自动将笔记关联到对应的高亮下方
- 👀 **文件监听** - 定期检查 `My Clippings.txt` 并同步变化
- 🔖 **书籍管理** - 自动创建书籍页面，记录作者信息

### 界面特性
- 🎨 **现代化 UI** - 基于 React + Tailwind CSS 的精美界面
- 📊 **实时进度** - 同步过程可视化，实时显示处理状态
- 📋 **详细日志** - 完整的操作记录，方便问题排查
- 🧪 **连接测试** - 一键测试 Notion 连接是否正常
- 🌓 **主题支持** - 深色/浅色主题自适应
- 💾 **配置持久化** - 配置自动保存，重启后无需重新设置

---

## 📸 应用截图

### 同步页面
实时显示同步进度，清晰展示处理结果

### 配置页面
简洁的配置界面，一键测试连接状态

### 日志页面
详细的运行日志，便于调试和问题定位

---

## 🚀 快速开始

### 下载安装

#### Windows 用户
在 [Releases](../../releases) 下载最新版本：
- **安装版** (`Koi2Notion Setup x.x.x.exe`) - 推荐，自动安装到系统
- **便携版** (`Koi2Notion x.x.x.exe`) - 单文件，无需安装

#### macOS 用户
```bash
# 通过 npm 构建
npm run build:mac
```

#### Linux 用户
```bash
# 通过 npm 构建
npm run build:linux
```

### 命令行

下载 Release 中的 CLI ZIP，解压后用 Node.js 20 或更新版本运行。

```bash
node koi2notion.js --help
node koi2notion.js --config ./config.json
node koi2notion.js --config ./config.json --watch
```

从源码构建后运行 `node dist/cli.js`，也可以在构建后执行 `npm link`，使用 `koi2notion` 命令。
单次同步遇到错误时返回非零退出码。监听模式启动时先同步一次，再检查文件变化。失败的同步会在后续检查中重试。

原 Python 版的 `notion_token`、`database_id`、`clippings_file`、`title_alias` 和 `watch_interval` 可以通过 `--config` 直接读入。剪贴板的相对路径以配置文件所在目录为基准。桌面配置中的字段同样可用于 CLI。引擎兼容两个旧版已经写入 Notion 的高亮和关联笔记。

### 首次配置

#### 1️⃣ 配置 Notion

1. **创建 Notion 集成**
   - 访问 [Notion Integrations](https://www.notion.so/my-integrations)
   - 点击 "+ New integration"
   - 命名（如 "Koi2Notion"）并创建
   - 复制 **Integration Token**（格式：`secret_xxxxx`）

2. **创建数据库**
   - 在 Notion 中新建一个数据库（Database - Full page）
   - 确保包含以下属性：
     | 属性名 | 类型 | 说明 |
     |--------|------|------|
     | 书名 | Title | 书籍标题（默认标题属性需重命名为"书名"）|
     | 作者 | Rich Text | 作者名称 |
   
3. **分享数据库**
   - 点击数据库右上角 "Share"
   - 选择你刚创建的集成
   - 点击 "Invite"

4. **获取数据库 ID**
   - 打开数据库，复制 URL
   - 格式：`https://www.notion.so/xxxxx?v=yyyyy`
   - 数据库 ID 就是 `xxxxx` 部分（32位字符）

#### 2️⃣ 配置 Kindle

1. **连接 Kindle 设备**
   - 使用 USB 线连接 Kindle 到电脑
   - 或从 Kindle 云端下载

2. **找到剪贴板文件**
   - 文件路径：`Kindle/documents/My Clippings.txt`
   - 建议将文件复制到本地固定位置

3. **在应用中配置**
   - 打开应用「配置」页面
   - 填写 Notion Token 和数据库 ID
   - 点击「测试连接」验证配置
   - 选择 `My Clippings.txt` 文件路径
   - 点击「保存配置」

#### 3️⃣ 在桌面版开始同步

**方式一：立即同步**
- 进入「同步」页面
- 点击「立即同步」按钮
- 等待同步完成，查看结果统计

**方式二：自动监听**
- 进入「同步」页面
- 点击「开始监听」按钮
- 应用将自动检测文件变化并同步（默认每 5 分钟检查一次）
- 可在配置中调整监听间隔

---

## 🛠️ 开发指南

源码构建需要 Node.js 20 或更新版本。

### 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Electron | 32 | 跨平台桌面框架 |
| React | 18 | 用户界面 |
| TypeScript | 5 | 类型安全 |
| Tailwind CSS | 3 | 样式设计 |
| Zustand | 5 | 状态管理 |
| Vite | 5 | 构建工具 |
| Vitest | 2 | 单元测试 |
| Lucide React | - | 图标库 |

### 本地开发

```bash
# 克隆仓库
git clone <repository-url>
cd koi2notion

# 安装依赖
npm ci

# 开发模式（热重载）
npm run dev

# 构建主进程
npm run build:main

# 构建渲染进程
npm run build:renderer

# 构建完整应用
npm run build

# 运行单元测试与类型检查
npm test
npm run typecheck

# 构建平台包
npm run build:win      # Windows
npm run build:mac      # macOS
npm run build:linux    # Linux
```

### 项目结构

```
koi2notion/
├── electron/                   # Electron 主进程
│   ├── main.ts                # 应用入口、窗口管理、IPC 处理
│   ├── preload.ts             # 安全的 API 桥接
│   └── tsconfig.json          # 主进程 TypeScript 配置
├── src/
│   ├── cli.ts                 # 命令行入口
│   ├── config.ts              # 配置加载与旧版字段兼容
│   ├── sync.ts                # CLI 与桌面版共用的同步和监听入口
│   ├── components/            # React 组件
│   │   ├── ConfigPanel.tsx   # 配置页面（Token、数据库、文件选择）
│   │   ├── SyncPanel.tsx     # 同步页面（立即同步、监听模式）
│   │   └── LogPanel.tsx      # 日志页面（运行记录）
│   ├── store/
│   │   └── index.ts          # Zustand 全局状态管理
│   ├── types/
│   │   └── index.ts          # TypeScript 类型定义
│   ├── utils/
│   │   ├── notion.ts         # Notion API 客户端（查询、创建、更新）
│   │   ├── parser.ts         # Clippings 解析器（中英文格式）
│   │   └── parser.test.ts    # 解析器单元测试
│   ├── App.tsx               # 主应用组件
│   ├── main.tsx              # React 入口
│   └── index.css             # 全局样式
├── dist/                      # 编译输出
│   ├── cli.js                 # 独立 CLI 构建产物
│   ├── main.js               # 编译后的主进程
│   ├── preload.js            # 编译后的预加载脚本
│   └── renderer/             # 编译后的渲染进程
├── release/                   # 打包产物
├── package.json
├── vite.config.ts
├── vitest.config.ts          # 测试配置
├── tailwind.config.js
├── tsconfig.json
└── README.md
```

### 核心模块说明

#### 1. Notion API 客户端 (`utils/notion.ts`)
```typescript
// 主要功能
- resolveDatabase()     // 验证访问权限，读取数据库属性
- queryPageByTitle()    // 按书名查询页面
- createPage()          // 创建新书籍页面
- getPageBlocks()       // 获取页面现有内容
- appendBlocks()        // 追加新的笔记块
- syncBookToNotion()    // 同步单本书到 Notion
```

#### 2. 剪贴板解析器 (`utils/parser.ts`)
```typescript
// 支持格式
- 中文格式：第 x 页 | 位置 #xxx | 添加于 xxxx年x月x日
- 英文格式：Page x | Location xxx | Added on Day, DD Month YYYY
- 自动识别并配对笔记与高亮
```

#### 3. 状态管理 (`store/index.ts`)
```typescript
// 全局状态
- config          // 用户配置（Token、数据库 ID、文件路径）
- syncState       // 同步状态（进度、当前书籍、结果）
- logs            // 运行日志
- isWatching      // 监听状态
```

---

## 📋 同步逻辑

1. **读取文件** - 读取 `My Clippings.txt` 并移除 BOM
2. **解析内容** - 按书名分组，提取高亮、笔记、页码、日期
3. **查找页面** - 在 Notion 数据库中精确匹配书名，找不到则模糊匹配（归一化比对）
4. **创建页面** - 如不存在，创建新页面并写入书名和作者
5. **去重检查** - 读取已有 Quote 块，标准化对比避免重复
6. **配对笔记** - 根据页码/位置范围，将笔记附加到对应高亮
7. **追加内容** - 写入分隔线、含关联笔记的引用块和日期
8. **更新状态** - 监听期间仅在整轮同步成功后记住已处理的文件签名

---

## 🔧 配置说明

### 配置文件位置

桌面版把配置保存在 Electron 用户数据目录中。CLI 默认读取当前目录的 `config.json`，也可用 `--config` 指定路径。

### 配置文件格式

```json
{
  "notionToken": "secret_xxxxxxxxxxxxx",
  "databaseId": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "clippingsFile": "C:\\Users\\xxx\\Documents\\My Clippings.txt",
  "titleAlias": null,
  "watchInterval": 300
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `notionToken` | string | Notion Integration Token |
| `databaseId` | string | 目标数据库 ID（32位） |
| `clippingsFile` | string | `My Clippings.txt` 完整路径 |
| `titleAlias` | object\|null | 书名映射表（可选） |
| `watchInterval` | number | 文件检查间隔（秒），默认 300 |

### 书名映射（可选）

如果 Kindle 中的书名与 Notion 中不一致，可配置映射：

```json
{
  "titleAlias": {
    "Kindle中的书名": "Notion中的书名",
    "三体": "《三体》刘慈欣"
  }
}
```

---

## ❓ 常见问题

### Q1: 应用无法启动？
**A:** 下载与你的系统匹配的桌面包，解压或安装后再启动。

### Q2: 连接测试失败？
**A:** 请确认：
- ✅ Notion Token 格式正确（`secret_` 开头）
- ✅ 数据库已分享给集成
- ✅ 数据库 ID 准确（32位字符）
- ✅ 网络连接正常

### Q3: 同步后 Notion 中没有内容？
**A:** 检查：
- ✅ 数据库包含「书名」和「作者」属性
- ✅ `My Clippings.txt` 格式正确
- ✅ 查看日志页面的详细错误信息

### Q4: 重复同步了相同内容？
**A:** 
- 应用会自动去重，如果出现重复：
  - 检查书名是否完全一致（可配置 titleAlias 映射）
  - 检查是否手动修改了 Notion 中的 Quote 块内容

### Q5: 监听模式不工作？
**A:**
- 确保 `My Clippings.txt` 路径正确
- 检查文件权限是否可读
- 监听间隔默认 5 分钟，请耐心等待

### Q6: 如何同步多个 Kindle 设备？
**A:**
- 可以创建多个配置文件
- 或将多个设备的 `My Clippings.txt` 合并后同步

---

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

### 开发流程

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 提交 Pull Request

### 代码规范

- 使用 TypeScript 严格模式
- 遵循 ESLint 配置
- 组件使用函数式 + Hooks
- 提交信息遵循 Conventional Commits

---

## 📄 许可证

本项目采用 [MIT License](LICENSE) 开源协议。

---

## 🙏 致谢

- 原 Python 版本：[kindle2notion](https://github.com/jeffrey-jacob/kindle2notion)
- UI 灵感来源：[Readest](../readest)
- 图标库：[Lucide](https://lucide.dev/)
- 开源框架：[Electron](https://www.electronjs.org/)、[React](https://react.dev/)、[Tailwind CSS](https://tailwindcss.com/)

---

## 📮 联系方式

- 提交 Issue: [GitHub Issues](../../issues)
- 讨论交流: [GitHub Discussions](../../discussions)

---

<div align="center">
  <p>如果这个项目对你有帮助，请给个 ⭐️ Star 支持一下！</p>
  <p>Made with ❤️ by Claude Opus 5</p>
</div>
