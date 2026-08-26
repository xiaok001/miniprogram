# 🏠 家庭成长积分小程序

一个基于微信云开发的家庭教育工具，通过"任务 → 积分 → 奖励"机制鼓励孩子完成日常任务。

## ✨ 产品特点

- **微信账号 ≠ 家庭成员** — 孩子无需个人微信，家长可代操作
- **正向激励设计** — 任务列表始终是正向任务，惩罚独立管理，不在孩子首页展示
- **积分流水可追溯** — 所有积分变化都有记录，有据可查
- **家庭成长榜** — 按本周新增积分排名，避免长期霸榜
- **免服务器** — 微信云开发，免备案，适合 MVP 快速验证

## 📱 功能概览

| 模块 | 功能 |
|------|------|
| 首页 | 积分展示、今日任务进度、排行榜预览、快捷入口 |
| 奖励商城 | 浏览奖励、积分兑换 |
| 家庭成长榜 | 本周积分排名 |
| 管理端 | 任务配置、奖励配置、惩罚管理、成员管理 |
| 积分明细 | 按类型筛选、分页查询 |
| 兑换记录 | 按状态筛选、分页查询 |

## 🛠 技术栈

- **前端：** 微信小程序原生开发（WXML + WXSS + JS）
- **后端：** 微信云开发（Cloud Base / TCB）
- **数据库：** 云开发 NoSQL 数据库
- **运行环境：** 云函数（Node.js）

## 📂 项目结构

```
code/
├── project.config.json
├── miniprogram/
│   ├── app.js / app.json / app.wxss
│   ├── images/icons/          # SVG 图标
│   ├── utils/                 # 工具模块
│   │   ├── auth.js            # 身份认证
│   │   ├── db.js              # 数据库操作封装
│   │   └── util.js            # 通用工具
│   ├── components/            # 公共组件
│   │   ├── member-switcher/   # 成员切换器
│   │   ├── task-card/         # 任务卡片
│   │   ├── point-display/     # 积分展示
│   │   └── empty-state/       # 空状态
│   └── pages/                 # 10 个页面
│       ├── home/              # 首页
│       ├── shop/              # 奖励商城
│       ├── ranking/           # 家庭排行榜
│       ├── manage/            # 管理端入口
│       ├── manage-tasks/      # 任务配置
│       ├── manage-rewards/    # 奖励配置
│       ├── manage-penalties/  # 惩罚管理
│       ├── manage-members/    # 成员管理
│       ├── point-history/     # 积分明细
│       └── redemption-history/# 兑换记录
└── cloudfunctions/            # 11 个云函数
    ├── handleAuth/            # 登录认证
    ├── handleFamily/          # 家庭管理
    ├── handleMembers/         # 成员管理
    ├── handleTasks/           # 任务配置
    ├── handleTaskRecords/     # 任务记录
    ├── handlePointRecords/    # 积分流水
    ├── handleRewards/         # 奖励配置
    ├── handleRedemptions/     # 兑换管理
    ├── handleFamilyRanking/   # 家庭排行榜
    ├── handlePenaltyItems/    # 惩罚项配置
    └── handlePenaltyRecords/  # 惩罚触发
```

## 🚀 快速开始

### 前置条件

- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)（最新版）
- 微信小程序 AppID（需开通云开发）

### 部署步骤

1. **克隆仓库**
   ```bash
   git clone https://github.com/xiaok001/miniprogram.git
   ```

2. **打开项目**
   
   用微信开发者工具打开 `code/` 文件夹

3. **配置 AppID**
   
   修改 `code/project.config.json` 中的 `appid` 为你的真实 AppID

4. **创建数据库集合**
   
   在云开发控制台创建以下集合：
   - `families` / `members` / `tasks` / `rewards`
   - `task_records` / `point_records` / `redemption_records`
   - `penalty_items` / `penalty_records`

5. **部署云函数**
   
   右键每个云函数文件夹 → **上传并部署：云端安装依赖**

6. **编译运行**

## 📊 数据模型

共 9 个数据库集合：

| 集合 | 说明 |
|------|------|
| `families` | 家庭 |
| `members` | 家庭成员（核心业务表） |
| `tasks` | 任务配置 |
| `rewards` | 奖励配置 |
| `task_records` | 任务完成记录 |
| `point_records` | 积分流水（核心） |
| `redemption_records` | 兑换记录 |
| `penalty_items` | 惩罚项配置 |
| `penalty_records` | 惩罚触发记录 |

> 详细字段说明请参考 [技术文档](code/家庭成长积分小程序_技术文档.md)

## 🔐 身份与权限

| 角色 | 权限 |
|------|------|
| 家长（parent） | 所有功能：配置任务/奖励/惩罚、确认任务、触发扣分、成员管理 |
| 孩子（已绑定微信） | 查看任务、提交完成、查看积分、兑换奖励 |
| 孩子（未绑定微信） | 由家长代操作，无独立访问 |

## 📖 文档

- [产品完整方案](code/家庭成长积分小程序_完整方案.md) — 产品设计、数据模型、业务流程
- [技术文档](code/家庭成长积分小程序_技术文档.md) — 项目结构、云函数说明、部署指南

## 🎯 开发计划

- [x] P0：核心功能（登录、任务、积分、奖励、代操作）
- [x] P1：排行榜、积分明细、兑换记录、惩罚机制
- [ ] P1：孩子绑定微信流程
- [ ] P2：家庭公共设备模式（V1.1）

## 📄 License

MIT
