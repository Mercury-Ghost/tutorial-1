# Screeps AI - 高级自动化殖民管理系统

一个为Screeps：world游戏设计的自动化控制系统，理论上实现了从一级到八级房间的全自动化管理，包含智能角色分配、军队控制系统、能量管理和动态优先级调度。但受限于作者现有技术水平，目前只针对从一级到五级房间完成了优化，很多功能尚不完善，亟需后续补充优化。

## 🎮 系统简介

这是一个为[Screeps](https://screeps.com/)（一个面向程序员的MMO策略游戏）设计的自动化AI系统。系统通过JavaScript代码控制游戏中的单位（creeps）、建筑和资源管理，实现全自动化的殖民扩张和防御。

## ✨ 核心特性

### 🏗️ **智能角色系统**
- **采集者 (Harvester)**：智能矿点分配，确保每个能量源都有最优数量的采集者
- **搬运者 (Carrier)**：专门从矿点容器运输能量到能量中心
- **供给者 (Supplier)**：基于动态优先级系统向建筑供给能量
- **建造者 (Builder)**：优先建造扩展，自动规划建筑优先级
- **升级者 (Upgrader)**：智能能量管理，优先升级控制器
- **维修者 (Repairer)**：Tower能量不足时自动补充维修任务

### ⚔️ **军队控制系统**
- **三三制编队**：近战、远程、治疗协同作战
- **智能目标选择**：优先攻击敌人、建筑和控制器
- **刺客单位**：专门用于占领敌方控制器
- **编队管理**：自动组建、训练和指挥军队

### 🔋 **能量管理系统**
- **动态优先级**：根据房间安全状态自动调整能量分配
- **能量中心**：集中式能量存储和分配
- **Tower补满机制**：一次性补满低能量防御塔
- **运输线分离**：搬运者和供给者角色分离，避免循环

### 📊 **监控与报告系统**
- **实时状态报告**：房间状态、角色分布、能量统计
- **性能监控**：CPU使用率、内存使用、性能优化
- **安全报告**：敌人检测、防御塔状态、威胁评估
- **日志系统**：分级日志记录，支持调试和生产环境

### 🛠️ **技术特性**
- **模块化架构**：清晰的代码结构，易于维护和扩展
- **目标锁定**：减少路径计算，提高CPU效率
- **错误处理**：健壮的错误捕获和恢复机制
- **配置驱动**：所有参数集中配置，易于调整

## 🚀 快速开始

### 先决条件
- [Screeps游戏账号](https://screeps.com/)
- [Screeps客户端](https://store.steampowered.com/app/464350/Screeps/) 或 [Screeps服务器](https://github.com/screeps/screeps)（自托管）
- 基础JavaScript知识

### 安装步骤

#### 方法一：使用Screeps客户端
1. 克隆或下载本项目代码
2. 打开Screeps客户端
3. 选择"Upload Local Folder"
4. 选择项目文件夹，上传到游戏服务器

#### 方法二：使用命令行工具
```bash
# 安装screeps-cli
npm install -g screeps-cli

# 配置账号（第一次使用时）
screeps init

# 上传代码
screeps upload
```

#### 方法三：使用Screeps私服
```bash
# 克隆项目
git clone https://github.com/your-username/screeps-ai.git
cd screeps-ai

# 上传到私服
screeps upload --server your-server.com
```

## 📁 项目结构

```
screeps-ai/
├── main.js                    # 主循环入口
├── config.js                  # 系统配置常量
├── utils.js                   # 通用工具函数库
├── module.check.js            # 模块检查工具
├── model.js                   # 动态生成模型
│
├── spawn.manager.js           # 单位生成管理器
├── army.control.js            # 军队控制系统
│
├── structure.tower.js         # Tower建筑管理
│
├── role.harvester.js          # 采集者角色
├── role.upgrader.js           # 升级者角色
├── role.builder.js            # 建造者角色
├── role.repairer.js           # 维修者角色
├── role.carrier.js            # 搬运者角色
├── role.supplier.js           # 供给者角色
│
├── soldier.melee.js           # 近战士兵角色
├── soldier.ranged.js          # 远程士兵角色
├── soldier.healer.js          # 治疗士兵角色
├── soldier.claimer.js         # 刺客士兵角色
│
├── combined.report.js         # 集中化日志输出管理
└── 系统优化备忘录.txt          # 开发规范说明
```

## ⚙️ 配置说明

### 基本配置
系统所有配置集中在 `config.js` 文件中：

```javascript
// 角色配置示例
ROLES: {
    HARVESTER: {
        NAME: 'harvester',
        PRIORITY: 1,  // 生成优先级
        MAX: 6,       // 最大数量
        BODY_SCHEMAS: [  // 身体部件方案
            { minEnergy: 300, body: [WORK, WORK, CARRY, MOVE] },
            { minEnergy: 550, body: [WORK, WORK, WORK, CARRY, MOVE] }
        ]
    }
}
```

### 能量管理配置
```javascript
ENERGY: {
    THRESHOLDS: {
        CONTAINER_FULL: 0.8,    // 容器满阈值
        STORAGE_LOW: 10000      // Storage低能量阈值
    },
    FEATURES: {
        DYNAMIC_PRIORITY: true,  // 动态优先级
        TOWER_FULL_REPLENISH: true  // Tower补满机制
    }
}
```

### 军队配置
```javascript
ARMY: {
    SQUAD_SIZE: 3,  // 每个小队3个单位
    SQUADS: {
        DEFAULT: {   // 默认编队
            melee: 1,
            ranged: 1,
            healer: 1,
            claimer: 0
        }
    }
}
```

## 🎯 使用方法

### 初始设置
1. **放置旗帜**：
   - 在能量源附近放置容器（黄色旗帜可选）
   - 在控制器附近放置能量中心标志（黄色旗帜）
   - 放置集结旗帜（可选，用于军队集结）

2. **启动系统**：
   - 上传代码后，系统会自动开始运行
   - 第一个spawn会自动生成基础单位

### 房间自动化流程
```
控制器等级1-2：
  - 生成采集者从能量源收集能量
  - 生成升级者升级控制器
  - 建造基础扩展

控制器等级3-5：
  - 建立搬运者-供给者运输线
  - 建造防御塔
  - 开始生成军队单位

控制器等级6-8：
  - 大规模能量管理
  - 高级军队编队
  - 多房间扩张
```

### 军队控制
1. **设置进攻目标**：
   ```javascript
   // 在游戏控制台执行
   Memory.army = { targetRoom: 'W10N10' }
   ```

2. **查看军队状态**：
   ```javascript
   // 查看详细报告
   require('combined.report').reportDetailedStatus(Game.rooms['房间名'])
   ```

3. **清除进攻目标**：
   ```javascript
   delete Memory.army.targetRoom
   ```

## 🔧 高级功能

### 动态优先级系统
系统根据房间状态自动调整能量分配优先级：

| 模式 | 触发条件 | 优先级 |
|------|----------|--------|
| **防御临界** | 有敌人且Tower能量危险 | Tower补能 > 一切 |
| **防御优先** | 有敌人或Tower能量低 | Tower > 扩展 > 升级 |
| **平衡模式** | 正常状态 | 标准优先级 |
| **经济模式** | 能量充足 | 扩展 > 升级 > Tower |

### 目标锁定机制
减少路径计算，提高CPU效率：
```javascript
// 启用目标锁定
config.GAME.TARGET_LOCKING.ENABLED = true

// 单位会锁定目标直到完成或超时
// 减少moveTo调用，重用路径
```

### 性能优化
- **缓存系统**：减少重复查找
- **路径重用**：减少PathFinder调用
- **内存清理**：定期清理死亡单位
- **错误处理**：防止单个错误导致系统崩溃

## 🐛 故障排除

### 常见问题

#### 1. 单位不工作
```javascript
// 检查模块是否加载
require('module.check').loop()

// 检查角色分配
require('combined.report').reportDetailedStatus(room)
```

#### 2. CPU使用过高
```javascript
// 查看性能报告
require('combined.report').reportPerformance()

// 调整日志级别
require('combined.report').setLogLevel('WARN')
```

#### 3. 能量运输停滞
```javascript
// 检查能量中心
const hub = require('utils').FIND.energyHub(room)
console.log('能量中心:', hub)

// 检查搬运者数量
const carriers = _.filter(Game.creeps, c => c.memory.role === 'carrier')
console.log('搬运者数量:', carriers.length)
```

### 调试命令
```javascript
// 控制台调试命令
> require('combined.report').setLogLevel('DEBUG')  // 设置调试模式
> require('module.check').loop()                  // 检查模块状态
> require('combined.report').getLogStats()        // 查看日志统计
```

## 📝 提交规范

本项目严格遵守 **Conventional Commits（约定式提交）** 规范，以确保提交历史的可读性和可维护性。

### 规范格式
所有提交信息必须符合以下格式：
```
<类型>[可选作用域]: <描述>

[可选正文]

[可选脚注]
```

### 提交类型

| 类型 | 描述 | 示例 | 版本影响 |
|------|------|------|----------|
| **feat** | 新增功能 | `feat(army): 添加三三制编队系统` | `MINOR` |
| **fix** | 修复bug | `fix(carrier): 修复容器锁定逻辑` | `PATCH` |
| **docs** | 文档更新 | `docs: 更新配置说明文档` | - |
| **style** | 代码风格调整 | `style: 统一变量命名规范` | - |
| **refactor** | 代码重构 | `refactor(utils): 重构能量中心查找函数` | - |
| **perf** | 性能优化 | `perf(harvester): 优化矿点查找算法` | `PATCH` |
| **test** | 测试相关 | `test: 添加角色单元测试` | - |
| **build** | 构建配置 | `build: 更新依赖版本` | - |
| **ci** | 持续集成 | `ci: 添加自动化测试流程` | - |
| **chore** | 杂项任务 | `chore: 清理过期缓存逻辑` | - |
| **revert** | 回滚提交 | `revert: 回滚错误的功能提交` | - |

### 详细规则

#### 1. 描述（必填）
- **使用祈使句**（命令式语气）
- **首字母小写**
- **不加句号**
- **简明扼要**（不超过50字符）

**正确示例：**
- `feat: 添加动态优先级系统`
- `fix(harvester): 修复矿点分配死锁`

**错误示例：**
- `新增功能：添加动态优先级系统` ❌（使用中文冒号）
- `fix: 修复了矿点分配死锁` ❌（多了"了"字）
- `docs: 更新README。` ❌（加了句号）

#### 2. 作用域（可选）
用于说明提交影响的范围，通常是模块、组件或文件名：
- `feat(harvester):` - 采集者模块相关功能
- `fix(carrier):` - 搬运者模块修复
- `refactor(utils):` - 工具函数重构

#### 3. 正文（可选）
提供更详细的解释：
- 说明"为什么"要修改
- 描述修改的背景和动机
- 如果有破坏性变更，必须说明

#### 4. 脚注（可选）
主要用于：
- **关联Issue**：例如 `Closes #123`, `Fixes #45`
- **破坏性变更**：`BREAKING CHANGE:` 描述破坏性变化

### 最佳实践
1. **一次提交只做一件事**：一个修复、一个功能、一个重构
2. **小步提交**：频繁提交小改动，避免大段代码一次性提交
3. **关联Issue**：在提交信息中关联相关的问题编号
4. **使用英文描述**（推荐）：便于国际化协作

### 使用工具辅助
```bash
# 安装 Commitizen（推荐）
npm install -g commitizen

# 使用交互式提交
git cz
```

## 👥 团队协作指南

### 开发规范
1. **代码风格**：
   - 使用一致的命名规则（camelCase）
   - 每个函数都要有注释说明
   - 配置常量要有详细注释

2. **文件命名规范**：
   - 角色文件：`role.[名称].js`
   - 士兵文件：`soldier.[类型].js`
   - 建筑文件：`structure.[名称].js`
   - 工具文件：`utils.js`
   - 配置文件：`config.js`

3. **提交信息格式**：请严格按照上述提交规范执行。

### 开发流程
1. 创建功能分支 (`git checkout -b feature/amazing-feature`)
2. 提交更改 (`git commit -m 'feat: 添加新功能'`)
3. 推送到分支 (`git push origin feature/amazing-feature`)
4. 创建Pull Request或合并请求

### 测试建议
1. **单元测试**：在模拟环境中测试单个模块
2. **集成测试**：在测试服务器上运行完整系统
3. **性能测试**：监控CPU使用和内存占用
4. **边界测试**：测试极端情况下的系统行为

## 📊 性能指标

| 指标 | 目标值 | 状态 |
|------|--------|------|
| CPU使用率 | < 80% | ✅ |
| 内存使用 | < 500KB | ✅ |
| 单位生成速度 | < 10 tick/单位 | ✅ |
| 路径计算效率 | 重用率 > 50% | ✅ |

## 🔮 未来规划

### 计划功能
- [ ] **多房间协同**：多个房间之间的资源调度
- [ ] **市场交易系统**：自动买卖资源
- [ ] **远程采矿**：自动管理远程矿点
- [ ] **Power Creeps支持**：高级单位管理

### 优化方向
- 机器学习优化角色比例
- 动态身体部件优化
- 更智能的扩张策略
- 自适应防御策略

## 📄 许可证

本项目为私有仓库，仅供团队内部使用。

## 🙏 致谢

- 感谢 [Screeps](https://screeps.com/) 提供如此优秀的游戏平台
- 感谢项目初期的设计者和测试者

---

<p align="center">
  <em>Happy Coding! Enjoy Screeps!</em>
</p>

## 📞 内部联系方式

- **项目负责人**：暂无
- **技术讨论**：暂无
- **代码审查**：暂无

---

**注意**：此为私有仓库，代码和文档仅限授权人员访问和使用。