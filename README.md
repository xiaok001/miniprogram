# 🏠 小小成就家 — 家庭成长积分小程序

一个基于微信云开发的家庭儿童成长激励工具，通过"任务 → 积分 → 奖励"机制帮助孩子养成好习惯。

## ✨ 产品特点

- **微信账号 ≠ 家庭成员** — 孩子无需个人微信，家长可代操作
- **正向激励设计** — 任务列表始终是正向任务，惩罚独立管理，不在孩子首页展示
- **任务审核闭环** — 孩子提交任务 → 家长审核 → 通过才加分，保证积分公正
- **多角色支持** — 家长、长辈（爷爷奶奶）、孩子，各有不同权限
- **身份会话管理** — 身份选择页 + 2 分钟超时自动失效，防止误操作
- **PIN 码保护** — 切换到家长身份需要 PIN 验证，防止孩子越权
- **邀请码绑定** — 家庭成员通过 6 位邀请码加入，支持家长和孩子
- **积分流水可追溯** — 所有积分变化都有记录，有据可查
- **混合架构** — 简单 CRUD 走云数据库直连，敏感事务走云函数，兼顾性能与安全

## 📱 功能概览

| 模块 | 家长视角 | 孩子视角 |
|------|---------|---------|
| **首页** | 本周成长、待审核任务（通过/驳回）、今日任务、排行榜 | 积分展示、任务列表（去完成）、排行榜 |
| **奖励商城** | — | 浏览奖励、积分兑换 |
| **家庭成长榜** | 本周积分排名 | 本周积分排名 |
| **管理 / 我的** | 任务配置、奖励配置、惩罚管理、成员管理、PIN 设置 | 我的空间（积分、快捷入口） |
| **身份选择页** | 查看孩子 + 自己 | — |

## 🛠 技术栈

- **前端：** 微信小程序原生开发（WXML + WXSS + JS）
- **后端：** 微信云开发（Cloud Base / TCB）
- **数据库：** 云开发 NoSQL 数据库（直连 + 云函数混合）
- **运行环境：** 云函数（Node.js, wx-server-sdk ~2.6.3）
- **云环境 ID：** `cloud1-1g7bj1587ac5a8b5`

## 📂 项目结构

```
code/
├── miniprogram/
│   ├── app.js / app.json / app.wxss
│   ├── utils/
│   │   ├── auth.js            # 身份校验（isParent/isChild/initUserInfo）
│   │   ├── db.js              # 数据库操作（直连 CRUD + 云函数调用）
│   │   ├── session.js         # 会话管理（login/logout/touch/checkExpired）
│   │   └── util.js            # 通用工具
│   ├── components/
│   │   ├── task-card/         # 任务卡片（角色+状态区分渲染）
│   │   ├── point-display/     # 积分展示
│   │   ├── empty-state/       # 空状态
│   │   └── member-switcher/   # 成员切换器（保留兼容）
│   ├── custom-tab-bar/        # 自定义 TabBar（家长 4 tab / 孩子 3 tab）
│   └── pages/
│       ├── home/              # 首页（本周成长 + 待审核 + 今日任务）
│       ├── profile-picker/    # 身份选择页（含 PIN 验证）
│       ├── shop/              # 奖励商城
│       ├── ranking/           # 家庭成长榜
│       ├── manage/            # 管理（家长）/ 我的空间（孩子）
│       ├── manage-tasks/      # 任务配置
│       ├── manage-rewards/    # 奖励配置
│       ├── manage-penalties/  # 惩罚管理
│       ├── manage-members/    # 成员管理（含 PIN 设置）
│       ├── point-history/     # 积分明细
│       └── redemption-history/# 兑换记录
└── cloudfunctions/
    ├── handleAuth/            # 登录/创建家庭/加入家庭/邀请码/PIN 设置与验证
    ├── handleTaskRecords/     # 任务提交/审核通过/审核驳回
    ├── handleRedemptions/     # 兑换奖励
    ├── handlePenaltyRecords/  # 触发惩罚
    ├── handlePointRecords/    # 积分流水查询与手动调整
    ├── handleFamilyRanking/   # 排行榜聚合
    └── clearAllData/          # 一键清除测试数据
```

## 🔐 角色与权限

| 角色 | tabBar | 首页 | 管理权限 | 任务操作 |
|------|--------|------|---------|---------|
| **家长** (parent) | 首页/奖励商城/家庭榜/管理 | 本周成长 + 待审核 + 今日任务 | 全部 | 审核通过/驳回 |
| **长辈** (grandparent) | 同家长 | 同家长 | 同家长 | 审核通过/驳回 |
| **孩子** (child) | 首页/奖励商城/家庭榜/我的 | 积分 + 任务（去完成） | 无 | 提交任务 |

- 家长只能看到孩子列表 + 自己，不能冒充另一个家长（云函数兜底校验）
- 切换到家长身份需要 PIN 验证
- 会话 2 分钟无操作自动失效

## 🔄 核心业务流程

```
孩子提交任务 → status: submitted → 家长首页出现待审核
  ├→ 通过 → confirmed + 积分增加 + 写入 point_records
  └→ 驳回 → pending → 孩子可重新提交
```

## 🚀 快速开始

### 前置条件

- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 微信小程序 AppID（需开通云开发）

### 部署步骤

1. **克隆仓库**
   ```bash
   git clone https://github.com/xiaok001/miniprogram.git
   ```

2. **打开项目** — 用微信开发者工具打开 `code/` 文件夹

3. **配置云环境** — 确认 `app.js` 中的 `env` 值为你的云环境 ID

4. **创建数据库集合**（9 个）
   ```
   families / members / tasks / task_records / rewards
   redemption_records / point_records / penalty_items / penalty_records
   ```

5. **部署云函数**（7 个）— 右键每个云函数文件夹 → 上传并部署：云端安装依赖

6. **编译运行**

## 📖 文档

- [技术文档](技术文档.md) — 项目架构、数据模型、页面设计、云函数说明（1200+ 行）
- [产品完整方案](code/家庭成长积分小程序_完整方案.md) — 产品设计、业务流程、扩展规划

## 📄 License

MIT
