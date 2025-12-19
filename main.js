// main.js - 主循环入口
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');

// 引入各个模块
const spawnManager = require('./spawn.manager');
const armyControl = require('./army.control');
const towerManager = require('./structure.tower');
const linkManager = require('./structure.link');
const roleHarvester = require('./role.harvester');
const roleUpgrader = require('./role.upgrader');
const roleBuilder = require('./role.builder');
const roleCarrier = require('./role.carrier');
const roleSupplier = require('./role.supplier');
const roleRepairer = require('./role.repairer');
const moduleCheck = require('./module.check');

/**
 * 安全运行模块
 * @param {Object} moduleObject - 模块对象
 * @param {string} methodName - 方法名称
 * @param {Array} args - 参数数组
 * @returns {*} 运行结果
 */
function safeRunModule(moduleObject, methodName, args = []) {
    const startTime = Game.cpu.getUsed();
    
    try {
        if (!moduleObject || typeof moduleObject[methodName] !== 'function') {
            throw new Error(`模块方法 ${methodName} 不可用`);
        }
        
        const result = moduleObject[methodName].apply(moduleObject, args);
        const endTime = Game.cpu.getUsed();
        const cpuUsage = endTime - startTime;
        
        if (config.LOG.DEFAULT_LEVEL >= config.LOG.LEVELS.DEBUG && cpuUsage > 1.0) {
            report.debug(`${methodName}: ${cpuUsage.toFixed(3)} CPU`, 'performance');
        }
        
        return result;
    } catch (error) {
        const endTime = Game.cpu.getUsed();
        const cpuUsage = endTime - startTime;
        
        // 使用正确的错误处理器
        if (utils.ErrorHandler && utils.ErrorHandler.handleModuleLoadError) {
            utils.ErrorHandler.handleModuleLoadError(error, methodName, 'run');
        }
        
        report.error(`模块 ${methodName} 运行失败: ${error.message}`, 'main');
        
        return null;
    }
}

/**
 * 监控系统健康状况
 */
function monitorSystemHealth() {
    const health = {
        tick: Game.time,
        cpu: {
            used: Game.cpu.getUsed(),
            limit: Game.cpu.limit,
            bucket: Game.cpu.bucket
        },
        memory: {
            total: RawMemory.get().length,
            creeps: Object.keys(Memory.creeps || {}).length,
            rooms: Object.keys(Memory.rooms || {}).length
        },
        errors: utils.ErrorHandler ? utils.ErrorHandler.getErrorStats() : { total: 0 }
    };
    
    if (health.cpu.used > health.cpu.limit * 0.9) {
        report.warn(`CPU使用率过高: ${health.cpu.used.toFixed(1)}/${health.cpu.limit}`, 'health');
    }
    
    if (health.memory.total > 500000) {
        report.warn(`内存使用过高: ${health.memory.total}字节`, 'health');
    }
    
    if (health.errors.total > 50) {
        report.warn(`累计错误过多: ${health.errors.total}个`, 'health');
    }
    
    Memory.health = health;
}

/**
 * 清理过期数据
 */
function cleanupExpiredData() {
    if (Memory.performance && Game.time - (Memory.performance.timestamp || 0) > 1000) {
        delete Memory.performance;
    }
    
    if (Memory.health && Game.time - (Memory.health.tick || 0) > 5000) {
        delete Memory.health;
    }
    
    if (Memory.errorLogs && Memory.errorLogs.length > 100) {
        Memory.errorLogs = Memory.errorLogs.slice(-50);
    }
}

/**
 * 运行士兵单位
 */
function runSoldiers() {
    for (let name in Game.creeps) {
        let creep = Game.creeps[name];
        try {
            switch(creep.memory.role) {
                case config.ROLES.SOLDIER_MELEE.NAME:
                    const soldierMelee = require('./soldier.melee');
                    if (soldierMelee.runSoldier) {
                        soldierMelee.runSoldier(creep);
                    }
                    break;
                case config.ROLES.SOLDIER_RANGED.NAME:
                    const soldierRanged = require('./soldier.ranged');
                    if (soldierRanged.runSoldier) {
                        soldierRanged.runSoldier(creep);
                    }
                    break;
                case config.ROLES.SOLDIER_HEALER.NAME:
                    const soldierHealer = require('./soldier.healer');
                    if (soldierHealer.runSoldier) {
                        soldierHealer.runSoldier(creep);
                    }
                    break;
                case config.ROLES.SOLDIER_CLAIMER.NAME:
                    const soldierClaimer = require('./soldier.claimer');
                    if (soldierClaimer.runSoldier) {
                        soldierClaimer.runSoldier(creep);
                    }
                    break;
            }
        } catch (error) {
            report.error(`士兵运行失败: ${creep.name} - ${error.message}`, 'main');
        }
    }
}

/**
 * 主循环
 */
module.exports.loop = function() {
    // 每tick开始时清理过期缓存
    if (utils.CACHE && utils.CACHE.clearExpired) {
        utils.CACHE.clearExpired();
    }
    
    // 验证配置（每500ticks）
    if (Game.time % 500 === 0) {
        try {
            const validation = config.validate();
            if (!validation.valid) {
                report.error('配置验证失败', 'main', null);
                validation.errors.forEach(error => report.error(error, 'config.validate', null));
            }
        } catch (e) {
            report.error(`配置验证异常: ${e.message}`, 'main', null);
        }
    }
    
    // 监控系统健康状况（每100ticks）
    if (Game.time % 100 === 0) {
        monitorSystemHealth();
    }
    
    // 清理内存
    if (Game.time % config.GAME.MEMORY.CLEANUP_INTERVAL === 0) {
        safeRunModule(utils.GAME, 'cleanupMemory', []);
    }
    
    // 清理路径缓存
    if (Game.time % 50 === 0) {
        if (utils.PATH && utils.PATH.cleanupPathCache) {
            safeRunModule(utils.PATH, 'cleanupPathCache', []);
        }
    }
    
    // 清理过期数据
    cleanupExpiredData();
    
    // 运行模块检查（每1000ticks）
    if (Game.time % 1000 === 0) {
        if (typeof moduleCheck.loop === 'function') {
            moduleCheck.loop();
        }
    }
    
    // 运行Tower逻辑
    safeRunModule(towerManager, 'run', []);
    
    // 运行Link管理逻辑（每tick运行）
    if (config.ENERGY.FEATURES.LINK_SYSTEM) {
        safeRunModule(linkManager, 'run', []);
    }
    
    // 运行军队控制
    safeRunModule(armyControl, 'run', []);
    
    // 运行角色逻辑
    safeRunModule(roleHarvester, 'run', []);
    safeRunModule(roleUpgrader, 'run', []);
    safeRunModule(roleBuilder, 'run', []);
    safeRunModule(roleCarrier, 'run', []);
    safeRunModule(roleSupplier, 'run', []);
    safeRunModule(roleRepairer, 'run', []);
    
    // 运行生成管理
    safeRunModule(spawnManager, 'run', []);
    
    // 运行所有士兵
    runSoldiers();
    
    // 报告状态
    if (Game.time % config.GAME.REPORT.INTERVAL === 0) {
        for (let roomName in Game.rooms) {
            let room = Game.rooms[roomName];
            if (room.controller && room.controller.my) {
                try {
                    report.reportRoomStatus(room);
                    
                    if (Game.time % config.GAME.REPORT.DETAILED_INTERVAL === 0) {
                        report.reportDetailedStatus(room);
                        // 注：Link系统报告现在在reportDetailedStatus内部处理
                    }
                } catch (error) {
                    report.error(`房间报告失败: ${roomName} - ${error.message}`, 'main');
                }
            }
        }
    }
    
    // 性能报告（每200ticks）
    if (Game.time % 200 === 0) {
        try {
            report.reportPerformance();
        } catch (error) {
            report.error(`性能报告失败: ${error.message}`, 'main');
        }
    }
    
    // 安全状态报告（每50ticks）
    if (Game.time % 50 === 0) {
        try {
            report.reportSecurityStatus();
        } catch (error) {
            report.error(`安全报告失败: ${error.message}`, 'main');
        }
    }
    
    // 缓存统计报告（每500ticks）
    if (Game.time % 500 === 0) {
        try {
            if (utils.CACHE && utils.CACHE.getStats) {
                const cacheStats = utils.CACHE.getStats();
                report.debug(`缓存统计: ${cacheStats.entries}个条目, ${cacheStats.memory}字节`, 'main');
            }
            
            if (utils.ErrorHandler && utils.ErrorHandler.getErrorStats) {
                const errorStats = utils.ErrorHandler.getErrorStats();
                if (errorStats.total > 0) {
                    report.debug(`错误统计: 总计${errorStats.total}个, 按类型: ${JSON.stringify(errorStats.byType)}`, 'main');
                }
            }
        } catch (error) {
            // 静默处理缓存统计错误
        }
    }
    
    // 优先级系统更新（每10ticks）
    if (Game.time % 10 === 0) {
        for (let roomName in Game.rooms) {
            let room = Game.rooms[roomName];
            if (room.controller && room.controller.my) {
                try {
                    if (utils.PRIORITY_SYSTEM && utils.PRIORITY_SYSTEM.calculateRoomPriority) {
                        const priority = utils.PRIORITY_SYSTEM.calculateRoomPriority(room);
                        if (!room.memory.priorityMode || room.memory.priorityMode.mode !== priority) {
                            room.memory.priorityMode = {
                                mode: priority,
                                lastUpdate: Game.time,
                                suggestions: utils.PRIORITY_SYSTEM.getPrioritySuggestions ? 
                                    utils.PRIORITY_SYSTEM.getPrioritySuggestions(room) : []
                            };
                            report.debug(`房间 ${roomName} 优先级更新为: ${priority}`, 'priority');
                        }
                    }
                } catch (error) {
                    // 静默处理优先级计算错误
                }
            }
        }
    }
    
    // 设置日志级别（游戏开始时）
    if (Game.time === 1) {
        report.setLogLevel('INFO');
        report.info('系统初始化完成', 'main');
        report.info(`房间数量: ${Object.keys(Game.rooms).length}`, 'main');
        report.info(`单位数量: ${Object.keys(Game.creeps).length}`, 'main');
    }
    
    // 每1000ticks显示系统摘要
    if (Game.time % 1000 === 0) {
        try {
            const rooms = Object.keys(Game.rooms).filter(name => 
                Game.rooms[name].controller && Game.rooms[name].controller.my
            ).length;
            
            const creeps = Object.keys(Game.creeps).length;
            const spawns = Object.keys(Game.spawns).length;
            const cpuUsage = (Game.cpu.getUsed() / Game.cpu.limit * 100).toFixed(1);
            
            report.info(`系统摘要 - 房间:${rooms} 单位:${creeps} 生成点:${spawns} CPU:${cpuUsage}%`, 'summary');
        } catch (error) {
            // 静默处理摘要错误
        }
    }
};