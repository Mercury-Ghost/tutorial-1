// 系统配置常量，集中管理所有参数

module.exports = {
    // 全局配置
    global: {
        version: '1.0.0',
        debug: false, // 生产环境设置为false，减少日志输出
        cpuLimit: 30, // CPU使用限制
        memoryCheckInterval: 100, // 内存检查间隔（tick）
        username: 'YourUsername', // 你的Screeps用户名
    },
    
    // 房间配置
    room: {
        maxLevel: 8, // 最大房间等级
        containerCheckInterval: 100, // 容器检查间隔（tick）
        linkCheckInterval: 50, // 链接检查间隔（tick）
        logisticsUpdateInterval: 100, // 物流系统更新间隔（tick）
    },
    
    // 物流系统配置
    logistics: {
        containerCheckRadius: 1, // 容器检查半径
        minCarrierCapacity: 200, // 最小搬运容量
        minSupplierCapacity: 200, // 最小供应容量
        linkEnergyThreshold: 500, // 链接能量传输阈值
        linkTransferAmount: 800, // 链接能量传输量
        pathCacheExpiry: 100, // 路径缓存过期时间（tick）
    },
    
    // 角色配置
    roles: {
        harvester: {
            baseParts: ['work', 'carry', 'move'],
            maxParts: 5,
            minCount: 2,
            priority: 1,
        },
        carrier: {
            baseParts: ['carry', 'move'],
            maxParts: 10,
            minCount: 1,
            priority: 2,
        },
        supplier: {
            baseParts: ['carry', 'move'],
            maxParts: 8,
            minCount: 1,
            priority: 2,
        },
        upgrader: {
            baseParts: ['work', 'carry', 'move'],
            maxParts: 8,
            minCount: 1,
            priority: 3,
        },
        builder: {
            baseParts: ['work', 'carry', 'move'],
            maxParts: 6,
            minCount: 1,
            priority: 4,
        },
        defender: {
            baseParts: ['tough', 'attack', 'move'],
            maxParts: 10,
            minCount: 0,
            priority: 5,
        },
    },
    
    // 建筑配置
    construction: {
        priority: [
            'spawn',
            'extension',
            'road',
            'container',
            'tower',
            'storage',
            'link',
            'terminal',
            'lab',
            'extractor',
            'nuker',
        ],
        maxRoadDistance: 50,
        containerPlacementDistance: 1,
    },
    
    // 防御配置
    defense: {
        towerAttackPriority: [
            'hostileCreeps',
            'hostileStructures',
            'invaders',
        ],
        towerHealPriority: [
            'creeps',
            'structures',
        ],
        minDefenderCount: 0,
        invasionThreshold: 3,
    },
    
    // 资源配置
    resource: {
        energyThreshold: {
            spawn: 300,
            extension: 50,
            tower: 500,
            storage: 10000,
        },
        resourceHarvestPriority: [
            'energy',
            'hydrogen',
            'oxygen',
            'utrium',
            'lemergium',
            'keanium',
            'zynthium',
            'catalyst',
        ],
        resourceSharingThreshold: 1000, // 资源共享阈值
    },
    
    // 扩张配置
    expansion: {
        maxRooms: 3,
        minDistance: 3,
        maxDistance: 10,
        roomScoreThreshold: 3000,
        scanInterval: 200, // 扫描间隔（tick）
        evaluationInterval: 500, // 评估间隔（tick）
        minimumScore: 100, // 最小房间得分
        minEnergy: 1000, // 最小扩张能量
        minControllerLevel: 3, // 最小控制器等级
        minCreeps: 5, // 最小creep数量
        maxTargets: 5, // 最大扩张目标数量
    },
    
    // 远程采矿配置
    remoteMining: {
        scanInterval: 200, // 扫描间隔（tick）
        evaluationInterval: 500, // 评估间隔（tick）
        minValue: 500, // 最小采矿点价值
        maxMinersPerSite: 4, // 每个采矿点最大矿工数量
        routeTimeout: 1000, // 运输路线超时（tick）
    },
    
    // 市场交易配置
    market: {
        scanInterval: 100, // 市场扫描间隔（tick）
        minEnergyForTrades: 1000, // 交易所需的最小能量
        priceHistoryLength: 100, // 价格历史记录长度
        minHistoryLength: 10, // 最小历史记录长度（用于趋势分析）
        trendAnalysisLength: 50, // 趋势分析长度
        tradeHistoryLength: 100, // 交易历史记录长度
        resourcesToBuy: [
            {
                resourceType: 'energy',
                maxPrice: 0.05,
                minAmount: 10000
            },
            {
                resourceType: 'utrium',
                maxPrice: 5,
                minAmount: 100
            },
            {
                resourceType: 'lemergium',
                maxPrice: 5,
                minAmount: 100
            },
            {
                resourceType: 'keanium',
                maxPrice: 5,
                minAmount: 100
            },
            {
                resourceType: 'zynthium',
                maxPrice: 5,
                minAmount: 100
            }
        ],
        resourcesToSell: [
            {
                resourceType: 'energy',
                minPrice: 0.01,
                minAmount: 50000
            },
            {
                resourceType: 'utrium',
                minPrice: 10,
                minAmount: 500
            },
            {
                resourceType: 'lemergium',
                minPrice: 10,
                minAmount: 500
            },
            {
                resourceType: 'keanium',
                minPrice: 10,
                minAmount: 500
            },
            {
                resourceType: 'zynthium',
                minPrice: 10,
                minAmount: 500
            }
        ]
    },
    
    // 自动化升级配置
    upgrade: {
        historyInterval: 10, // 升级历史记录间隔（tick）
        historyLength: 100, // 升级历史记录长度
        allocationInterval: 50, // 能量分配调整间隔（tick）
        minUpgraders: 1, // 最小升级者数量
        maxUpgraders: 10, // 最大升级者数量
        energyAllocationPriorities: {
            level1: ["upgrade", "build", "repair", "reserve"],
            level2: ["upgrade", "build", "repair", "reserve"],
            level3: ["upgrade", "build", "repair", "reserve"],
            level4: ["build", "upgrade", "repair", "reserve"],
            level5: ["build", "repair", "upgrade", "reserve"],
            level6: ["repair", "build", "upgrade", "reserve"],
            level7: ["repair", "build", "upgrade", "reserve"],
            level8: ["repair", "build", "upgrade", "reserve"]
        }
    },
    
    // 任务系统配置
    task: {
        historyLength: 100, // 任务历史记录长度
        maxTaskAge: 1000, // 任务最大年龄（tick）
        repairThreshold: 0.8, // 维修阈值（建筑生命值低于此比例时需要维修）
        upgradePriority: 8, // 升级任务优先级
        harvestPriority: 7, // 采集任务优先级
        buildPriority: 6, // 建筑任务优先级
        repairPriority: 5, // 维修任务优先级
        taskCheckInterval: 50, // 任务检查间隔（tick）
    },
    
    // AI决策系统配置
    ai: {
        stateHistoryLength: 100, // 状态历史记录长度
        decisionHistoryLength: 100, // 决策历史记录长度
        outcomeHistoryLength: 100, // 结果历史记录长度
        analysisWindow: 50, // 分析窗口大小
        patternAnalysisWindow: 30, // 模式分析窗口大小
        minDecisionsForAnalysis: 10, // 分析所需的最小决策数量
        minOutcomesForPatternAnalysis: 10, // 模式分析所需的最小结果数量
        minDecisionScore: -10, // 最小决策得分
        learningRate: 0.1, // 学习率
        explorationRate: 0.1, // 探索率
        updateInterval: 50, // 更新间隔（tick）
    },
    

};