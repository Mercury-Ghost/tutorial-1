// config.js - 系统配置常量
module.exports = {
    // ==================== 核心角色配置 ====================
    ROLES: {
        // 采集者：从能量源收集能量，存入容器
        HARVESTER: {
            NAME: 'harvester',
            PRIORITY: 1,
            MAX: 6,
            BODY_SCHEMAS: [
                { minEnergy: 300, body: [WORK, WORK, CARRY, MOVE] },
                { minEnergy: 550, body: [WORK, WORK, WORK, CARRY, MOVE] },
                { minEnergy: 750, body: [WORK, WORK, WORK, WORK, CARRY, MOVE] },
                { minEnergy: 1050, body: [WORK, WORK, WORK, WORK, WORK, CARRY, MOVE] }
            ],
            // 采集者特有配置
            CONFIG: {
                BASE_PER_SOURCE: 3,                     // 每个矿点基础采集者数量
                EARLY_STAGE_PER_SOURCE: 3,              // 早期每个矿点采集者数量
                ENERGY_SURPLUS_FACTOR: 0.8,             // 能量富余减少因子
                CONTROLLER_LEVEL_REDUCTION: 1,          // 每级控制器减少的采集者数量
                MAX_PER_SOURCE_EARLY: 3                 // 早期每个矿点最大采集者
            }
        },
        
        // 升级者：升级控制器
        UPGRADER: {
            NAME: 'upgrader',
            PRIORITY: 2,
            MAX: 5,
            BODY_SCHEMAS: [
                { minEnergy: 400, body: [WORK, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 600, body: [WORK, WORK, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] },
                { minEnergy: 900, body: [WORK, WORK, WORK, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] },
                { minEnergy: 1200, body: [WORK, WORK, WORK, WORK, CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE, MOVE] }
            ],
            // 升级者特有配置
            CONFIG: {
                BASE: 3,                                // 基础升级者数量
                EARLY_STAGE: 3,                         // 早期升级者数量
                ENERGY_SURPLUS_MULTIPLIER: 1.5,         // 能量富余乘数
                PROGRESS_PRESSURE_MULTIPLIER: 3,        // 升级进度压力乘数
                CONTROLLER_LEVEL_FACTOR: 0.3,           // 控制器等级因子
                STORAGE_ENERGY_THRESHOLD: 5000,         // 存储能量阈值
                LINK_PRIORITY_ENERGY: 200               // Link优先能量阈值
            }
        },
        
        // 建造者：建造建筑工地
        BUILDER: {
            NAME: 'builder',
            PRIORITY: 3,
            MAX: 6,
            BODY_SCHEMAS: [
                { minEnergy: 300, body: [WORK, CARRY, MOVE] },
                { minEnergy: 450, body: [WORK, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 700, body: [WORK, WORK, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 950, body: [WORK, WORK, WORK, CARRY, CARRY, MOVE, MOVE] }
            ],
            // 建造者特有配置
            CONFIG: {
                EARLY_STAGE_MAX: 6,                     // 早期最大建造者数量
                SITES_PER_BUILDER: 3                    // 每个建造者负责的工地数量
            }
        },
        
        // 维修者：维修受损建筑
        REPAIRER: {
            NAME: 'repairer',
            PRIORITY: 5,
            MAX: 4,
            BODY_SCHEMAS: [
                { minEnergy: 300, body: [WORK, CARRY, MOVE] },
                { minEnergy: 450, body: [WORK, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 700, body: [WORK, WORK, CARRY, CARRY, MOVE, MOVE] }
            ],
            // 维修者特有配置
            CONFIG: {
                EARLY_STAGE_MAX: 2,                     // 早期最大维修者数量
                DAMAGED_STRUCTURES_PER_REPAIRER: 5      // 每个维修者负责的损坏建筑数量
            }
        },
        
        // 搬运者：从矿点容器运输能量到能量中心
        CARRIER: {
            NAME: 'carrier',
            PRIORITY: 2,
            MAX: 4,
            BODY_SCHEMAS: [
                { minEnergy: 250, body: [CARRY, CARRY, MOVE] },
                { minEnergy: 350, body: [CARRY, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 500, body: [CARRY, CARRY, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 700, body: [CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] },
                { minEnergy: 900, body: [CARRY, CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] }
            ],
            // 搬运者特有配置
            CONFIG: {
                PER_SOURCE_WITH_CONTAINER: 2,           // 每个有容器的矿点搬运者数量
                CONTAINER_URGENCY_FACTOR: 0.8,          // 容器紧急程度因子
                HUB_STRUCTURES_FACTOR: 0.2,             // 能量中心建筑因子
                EARLY_STAGE_MAX: 4,                     // 早期最大搬运者数量
                MIN_ENERGY_EMERGENCY: 250               // 紧急生成时所需最小能量
            }
        },
        
        // 供给者：从能量中心向建筑供给能量
        SUPPLIER: {
            NAME: 'supplier',
            PRIORITY: 2,
            MAX: 2,
            BODY_SCHEMAS: [
                { minEnergy: 300, body: [CARRY, CARRY, CARRY, MOVE] },
                { minEnergy: 500, body: [CARRY, CARRY, CARRY, CARRY, MOVE, MOVE] },
                { minEnergy: 700, body: [CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] },
                { minEnergy: 900, body: [CARRY, CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] }
            ],
            // 供给者特有配置
            CONFIG: {
                MIN_HUB_ENERGY: 50,                     // 从能量中心收集的最小能量阈值
                AVOID_LOOP_TICKS: 10,                   // 避免存取循环的tick数
                DEFENSIVE_TOWER_RANGE: 15,              // 防御型Tower距离房间出口的最大范围
                LOW_ENERGY_MULTIPLIER: 1.5,             // 低能量乘数（用于判断防御型Tower是否需补充）
                ENERGY_RATIO_THRESHOLD: 0.8,            // 房间能量比例阈值（触发经济模式）
                EXTENSIONS_PER_SUPPLIER: 10,            // 每10个扩展增加1个供给者
                TOWERS_PER_SUPPLIER: 3,                 // 每3个Tower增加1个供给者
                MIN_COUNT: 0,                           // 最小供给者数量
                PRIORITY_UPDATE_INTERVAL: 10,           // 优先级模式更新间隔（ticks）
                BASE_LINK_ENERGY_THRESHOLD: 400         // 基地Link能量阈值（低于此值需要补充）
            }
        },
        
        // ==================== 军队角色配置 ====================
        // 近战士兵：盾+近战
        SOLDIER_MELEE: {
            NAME: 'soldier.melee',
            PRIORITY: 10, // 最高优先级，需要时优先生成
            MAX: 12,
            BODY_SCHEMAS: [
                { minEnergy: 600, body: [TOUGH, TOUGH, MOVE, MOVE, ATTACK, ATTACK, MOVE, MOVE] },
                { minEnergy: 800, body: [TOUGH, TOUGH, TOUGH, MOVE, MOVE, ATTACK, ATTACK, ATTACK, MOVE, MOVE] }
            ]
        },
        
        // 远程士兵：盾+远程
        SOLDIER_RANGED: {
            NAME: 'soldier.ranged',
            PRIORITY: 10,
            MAX: 12,
            BODY_SCHEMAS: [
                { minEnergy: 600, body: [TOUGH, TOUGH, MOVE, MOVE, RANGED_ATTACK, RANGED_ATTACK, MOVE, MOVE] },
                { minEnergy: 800, body: [TOUGH, TOUGH, TOUGH, MOVE, MOVE, RANGED_ATTACK, RANGED_ATTACK, RANGED_ATTACK, MOVE, MOVE] }
            ]
        },
        
        // 治疗士兵：盾+治疗
        SOLDIER_HEALER: {
            NAME: 'soldier.healer',
            PRIORITY: 10,
            MAX: 12,
            BODY_SCHEMAS: [
                { minEnergy: 600, body: [TOUGH, TOUGH, MOVE, MOVE, HEAL, HEAL, MOVE, MOVE] },
                { minEnergy: 800, body: [TOUGH, TOUGH, TOUGH, MOVE, MOVE, HEAL, HEAL, HEAL, MOVE, MOVE] }
            ]
        },
        
        // 刺客：专门攻击控制器
        SOLDIER_CLAIMER: {
            NAME: 'soldier.claimer',
            PRIORITY: 10,
            MAX: 4,
            BODY_SCHEMAS: [
                { minEnergy: 800, body: [TOUGH, TOUGH, MOVE, MOVE, MOVE, CLAIM, MOVE, MOVE] },
                { minEnergy: 1200, body: [TOUGH, TOUGH, TOUGH, MOVE, MOVE, MOVE, CLAIM, CLAIM, MOVE, MOVE] }
            ]
        }
    },
    
    // ==================== 能量管理配置 ====================
    ENERGY: {
        // 能量阈值配置
        THRESHOLDS: {
            CONTAINER_FULL: 0.8,                    // 容器满阈值（百分比）
            CONTAINER_WITHDRAW: 100,                // 从容器提取的最小能量阈值
            STORAGE_LOW: 10000,                     // Storage低能量阈值
            STORAGE_CRITICAL: 5000,                 // Storage临界能量阈值
            DROPPED_RESOURCE: 50,                   // 掉落资源的最小能量阈值
            LINK_LOW: 100,                          // Link低能量阈值
            LINK_FULL: 700                          // Link满能量阈值
        },
        // 功能开关
        FEATURES: {
            DYNAMIC_BODIES: true,                   // 动态身体部件
            TOWER_REPAIR: true,                     // Tower维修功能
            REPAIRER_BACKUP: true,                  // 维修者备用功能
            DYNAMIC_PRIORITY: true,                 // 动态优先级
            TOWER_FULL_REPLENISH: true,             // Tower补满机制
            LINK_SYSTEM: true                       // Link系统
        }
    },
    
    // ==================== 建筑管理配置 ====================
    STRUCTURES: {
        // 建筑血量配置
        HITS: {
            REPAIR_THRESHOLD: 0.8,                  // 维修阈值（百分比）
            WALLS_REPAIR_LIMIT: 100000,             // 墙维修上限
            WALLS_MIN_HITS: 10000,                  // 墙最小血量
            RAMPART_MIN_HITS: 10000,                // Rampart最小血量
            ROAD_MIN_HITS: 3000                     // 道路最小血量
        },
        // 建筑数量限制
        LIMITS: {
            EXTENSIONS_PER_LEVEL: {                 // 每个控制器等级的扩展数量
                1: 0, 2: 5, 3: 10, 4: 20, 5: 30, 6: 40, 7: 50, 8: 60
            },
            LINKS_PER_LEVEL: {                      // 每个控制器等级的Link数量
                1: 0, 2: 0, 3: 0, 4: 0, 5: 2, 6: 3, 7: 4, 8: 6
            }
        },
        // 建筑优先级
        PRIORITY: {
            BUILD: {                                // 建造优先级
                [STRUCTURE_SPAWN]: 1000,
                [STRUCTURE_EXTENSION]: 900,
                [STRUCTURE_TOWER]: 850,
                [STRUCTURE_STORAGE]: 800,
                [STRUCTURE_CONTAINER]: 1000,
                [STRUCTURE_LINK]: 750,
                [STRUCTURE_ROAD]: 400,
                DEFAULT: 200
            },
            REPAIR: {                               // 维修优先级
                [STRUCTURE_TOWER]: 1000,
                [STRUCTURE_SPAWN]: 950,
                [STRUCTURE_EXTENSION]: 900,
                [STRUCTURE_STORAGE]: 850,
                [STRUCTURE_LINK]: 825,
                [STRUCTURE_ROAD]: 600,
                [STRUCTURE_CONTAINER]: 550,
                DEFAULT: 400
            }
        }
    },
    
    // ==================== Link配置 ====================
    LINK: {
        // Link能量传输阈值
        THRESHOLDS: {
            MIN_ENERGY_TO_SEND: 200,                // 发送能量的最小能量值
            MAX_ENERGY_TO_SEND: 700,                // 发送能量的最大能量值
            TARGET_MIN_ENERGY: 100,                 // 目标Link最低能量值（低于此值才接收）
            COOLDOWN: 1,                            // 传输冷却时间（ticks）
            BASE_LINK_ENERGY_TARGET: 400,           // 基地Link目标能量值
            CONTROLLER_LINK_ENERGY_TARGET: 700      // 控制器Link目标能量值
        },
        // Link查找配置
        FIND: {
            BASE_LINK_RANGE: 5,                     // 基地Link查找范围（距离spawn）
            CONTROLLER_LINK_RANGE: 3,               // 控制器Link查找范围（距离控制器）
            CACHE_TTL: 100                          // Link缓存时间（ticks）
        }
    },
    
    // ==================== Tower管理配置 ====================
    TOWER: {
        THRESHOLDS: {
            ENERGY_RESERVE: 100,                    // 能量保留（用于防御）
            REPAIR_ENERGY: 200,                     // 维修所需能量
            LOW_ENERGY: 400,                        // 低能量
            CRITICAL_ENERGY: 200,                   // 临界能量
            FULL_ENERGY: 800                        // 满能量
        }
    },
    
    // ==================== 军队配置 ====================
    ARMY: {
        // 编队配置（三三制）
        SQUAD_SIZE: 3,                              // 每个小队3个单位（近战+远程+治疗）
        SQUADS: {
            DEFAULT: {                              // 默认编队
                melee: 1,                           // 近战数量
                ranged: 1,                          // 远程数量
                healer: 1,                          // 治疗数量
                claimer: 0                          // 刺客数量
            },
            ATTACK: {                               // 攻击编队
                melee: 2,
                ranged: 2,
                healer: 1,
                claimer: 0
            },
            CLAIM: {                                // 占领编队
                melee: 1,
                ranged: 1,
                healer: 1,
                claimer: 1
            }
        },
        // 攻击距离配置
        ATTACK_RANGE: 3,                            // 攻击距离
        HEAL_RANGE: 3,                              // 治疗距离
        RANGED_ATTACK_RANGE: 3,                     // 远程攻击距离
        // 目标房间标记
        TARGET_FLAG: {
            COLOR: COLOR_RED,                       // 主要颜色
            SECONDARY_COLOR: COLOR_RED              // 次要颜色
        },
        // 军队计算常量
        CALCULATION: {
            BASE: {                                 // 基础士兵数量
                MELEE: 3,
                RANGED: 3,
                HEALER: 3,
                CLAIMER: 1
            },
            // 控制器等级调整
            CONTROLLER_LEVEL_ADJUSTMENT: {
                LEVEL_3: { melee: 2, ranged: 2, healer: 1 },
                LEVEL_5: { melee: 3, ranged: 3, healer: 2 }
            }
        }
    },
    
    // ==================== 游戏系统配置 ====================
    GAME: {
        // 内存清理配置
        MEMORY: {
            CLEANUP_INTERVAL: 100,                  // 清理间隔
            NAME_SEPARATOR: '_',                    // 名称分隔符
            ROOM_MEMORY_MAX_AGE: 1000,              // 房间内存最大年龄
            REPORT_DATA_TTL: 50                     // 报告数据存活时间
        },
        // 报告配置
        REPORT: {
            INTERVAL: 10,                           // 状态报告间隔
            DETAILED_INTERVAL: 100                  // 详细报告间隔
        },
        // 目标锁定配置
        TARGET_LOCKING: {
            ENABLED: true,                          // 启用目标锁定
            MAX_LOCK_TICKS: 50,                     // 最大锁定时间
            PATH_REUSE: 20,                         // 路径重用（增加重用次数）
            MIN_DISTANCE_TO_RECALCULATE: 5          // 重新计算路径的最小距离
        },
        // 行为循环避免配置
        ACTION_LOOP: {
            AVOID_LOOP_TICKS: 10                    // 避免存取循环的tick数
        },
        // 早期阶段配置
        EARLY_STAGE: {
            MAX_HARVESTERS_PER_SOURCE: 3,           // 每个矿点最大采集者数量
            MAX_CARRIERS: 4,                        // 最大搬运者数量
            MAX_BUILDERS: 6,                        // 最大建造者数量
            MAX_UPGRADERS: 1                        // 最大升级者数量
        }
    },
    
    // ==================== 标志系统配置 ====================
    FLAGS: {
        // 能量中心旗帜配置
        ENERGY_HUB_FLAG: {
            COLOR: COLOR_YELLOW,                    // 主要颜色
            SECONDARY_COLOR: COLOR_YELLOW           // 次要颜色
        },
        // 路径颜色配置
        PATH_COLORS: {
            HARVEST: '#ffaa00',                     // 采集路径颜色
            UPGRADE: '#00ff00',                     // 升级路径颜色
            BUILD: '#ffff00',                       // 建造路径颜色
            REPAIR: '#ff5500',                      // 维修路径颜色
            DELIVER: '#ffffff',                     // 运输路径颜色
            EMERGENCY: '#ff0000',                   // 紧急路径颜色
            TOWER: '#ff00ff',                       // Tower路径颜色
            ATTACK: '#ff0000',                      // 攻击路径颜色
            HEAL: '#00ff00',                        // 治疗路径颜色
            CLAIM: '#ff00ff',                       // 占领路径颜色
            LINK: '#00ffff'                         // Link路径颜色
        }
    },
    
    // ==================== 单位行动配置 ====================
    CREEP: {
        // 单位最小能量配置
        MIN_ENERGY: {
            COLLECT_FROM_HUB: 50,                   // 从能量中心收集的最小能量
            CONTAINER_WITHDRAW: 100,                // 从容器提取的最小能量
            DROPPED_RESOURCE: 50,                   // 掉落资源的最小能量
            LINK_WITHDRAW: 100                      // 从Link提取的最小能量
        },
        // 单位状态配置
        STATUS: {
            WORKING_THRESHOLD: 0.8                  // 工作状态阈值（存储百分比）
        }
    },
    
    // ==================== 日志系统配置 ====================
    LOG: {
        // 日志级别配置
        LEVELS: {
            ERROR: 0,
            WARN: 1,
            INFO: 2,
            DEBUG: 3,
            TRACE: 4
        },
        // 默认日志级别
        DEFAULT_LEVEL: 2,                           // INFO级别
        // 日志保留配置
        MAX_ENTRIES: 100                            // 内存中保留的最大日志条目
    },
    
    // ==================== 性能监控配置 ====================
    PERFORMANCE: {
        UPDATE_INTERVAL: 100,                       // 性能数据更新间隔
        CPU_USAGE_THRESHOLD: 80,                    // CPU使用率阈值（百分比）
        BUCKET_THRESHOLD: 30                        // Bucket阈值（百分比）
    },
    
    // ==================== 身体部件配置 ====================
    BODY_PARTS: {
        HARVESTER_EARLY: [
            { energy: 400, body: [WORK, WORK, CARRY, MOVE] },
            { energy: 0, body: [WORK, CARRY, MOVE] }
        ],
        HARVESTER_LATE: [
            { energy: 800, body: [WORK, WORK, WORK, CARRY, MOVE, MOVE] },
            { energy: 550, body: [WORK, WORK, CARRY, MOVE, MOVE] },
            { energy: 0, body: [WORK, WORK, CARRY, MOVE] }
        ],
        UPGRADER_EARLY: [
            { energy: 400, body: [WORK, CARRY, MOVE, MOVE] },
            { energy: 0, body: [WORK, CARRY, MOVE] }
        ],
        UPGRADER_LATE: [
            { energy: 800, body: [WORK, WORK, WORK, CARRY, MOVE, MOVE] },
            { energy: 600, body: [WORK, WORK, CARRY, MOVE, MOVE] },
            { energy: 0, body: [WORK, CARRY, MOVE, MOVE] }
        ],
        BUILDER: [
            { energy: 700, body: [WORK, WORK, CARRY, CARRY, MOVE, MOVE] },
            { energy: 500, body: [WORK, CARRY, CARRY, MOVE, MOVE] },
            { energy: 0, body: [WORK, CARRY, MOVE] }
        ],
        REPAIRER: [
            { energy: 600, body: [WORK, CARRY, CARRY, MOVE, MOVE] },
            { energy: 0, body: [WORK, CARRY, MOVE] }
        ],
        CARRIER: [
            { energy: 1000, body: [CARRY, CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] },
            { energy: 800, body: [CARRY, CARRY, CARRY, CARRY, CARRY, MOVE, MOVE, MOVE] },
            { energy: 600, body: [CARRY, CARRY, CARRY, CARRY, MOVE, MOVE] },
            { energy: 400, body: [CARRY, CARRY, CARRY, MOVE, MOVE] },
            { energy: 0, body: [CARRY, CARRY, MOVE, MOVE] }
        ]
    }
};

/**
 * 验证配置是否有效
 * @returns {Object} 验证结果
 */
module.exports.validate = function() {
    const errors = [];
    const warnings = [];
    
    // 检查角色配置
    for (let roleKey in module.exports.ROLES) {
        let role = module.exports.ROLES[roleKey];
        
        if (!role.NAME) {
            errors.push(`角色 ${roleKey} 缺少 NAME 属性`);
        }
        
        if (!role.BODY_SCHEMAS || role.BODY_SCHEMAS.length === 0) {
            warnings.push(`角色 ${roleKey} 没有 BODY_SCHEMAS 配置`);
        }
    }
    
    // 检查能量阈值
    if (module.exports.TOWER.THRESHOLDS.CRITICAL_ENERGY > 
        module.exports.TOWER.THRESHOLDS.LOW_ENERGY) {
        warnings.push('CRITICAL_ENERGY 应该小于 LOW_ENERGY');
    }
    
    // 检查供给者配置
    if (module.exports.ROLES.SUPPLIER.CONFIG) {
        let supplierConfig = module.exports.ROLES.SUPPLIER.CONFIG;
        if (supplierConfig.MIN_HUB_ENERGY < 0) {
            warnings.push('供给者 MIN_HUB_ENERGY 不应为负数');
        }
        if (supplierConfig.AVOID_LOOP_TICKS < 1) {
            warnings.push('供给者 AVOID_LOOP_TICKS 应至少为1');
        }
    }
    
    // 检查Link配置
    if (module.exports.LINK) {
        if (module.exports.LINK.THRESHOLDS.MIN_ENERGY_TO_SEND > 
            module.exports.LINK.THRESHOLDS.MAX_ENERGY_TO_SEND) {
            warnings.push('LINK MIN_ENERGY_TO_SEND 不应大于 MAX_ENERGY_TO_SEND');
        }
    }
    
    // 检查配置常量是否完整
    if (!module.exports.ENERGY.THRESHOLDS) {
        errors.push('ENERGY.THRESHOLDS 配置缺失');
    }
    
    if (!module.exports.TOWER.THRESHOLDS) {
        errors.push('TOWER.THRESHOLDS 配置缺失');
    }
    
    if (!module.exports.CREEP.MIN_ENERGY) {
        errors.push('CREEP.MIN_ENERGY 配置缺失');
    }
    
    return {
        valid: errors.length === 0,
        errors: errors,
        warnings: warnings
    };
};