// 主循环入口，系统总控

const config = require('./config.index');
const logger = require('./system.logger');
const model = require('./system.model');
const report = require('./system.report');
const spawnManager = require('./managers.spawn');
const constructionManager = require('./managers.construction');
const resourceManager = require('./managers.resource');
const towerManager = require('./managers.tower');
const logisticsManager = require('./managers.logistics');
const roomManager = require('./managers.room');
const expansionManager = require('./managers.expansion');
const remoteMiningManager = require('./managers.remoteMining');
const marketManager = require('./managers.market');
const upgradeManager = require('./managers.upgrade');
const taskManager = require('./managers.task');
const aiManager = require('./managers.ai');

const roles = require('./roles.index');
const utils = require('./utils.index');

// 主循环
module.exports.loop = function() {
    try {
        // 清理内存
        cleanupMemory();
        
        // 更新模型
        model.updateAllRoomModels();
        
        // 处理每个房间
        for (const roomName in Game.rooms) {
            const room = Game.rooms[roomName];
            
            // 只处理有控制器的房间
            if (room.controller && room.controller.my) {
                handleRoom(room);
            }
        }
        
        // 输出状态报告
        report.outputReport();
        
    } catch (error) {
        logger.error(`Main loop error: ${error}`, 'global');
    }
};

// 处理单个房间
function handleRoom(room) {
    const roomName = room.name;
    
    try {
        // 初始化模块
        initManagers(room);
        
        // 运行完整系统管理器
        runManagers(room);
        
        // 运行角色逻辑
        runRoles(room);
        
    } catch (error) {
        logger.error(`Room ${roomName} error: ${error}`, roomName);
    }
}

// 初始化管理器
function initManagers(room) {
    const roomName = room.name;
    
    // 初始化物流管理器
    logisticsManager.init(room);
    
    // 初始化生成管理器
    spawnManager.init(room);
    
    // 初始化建筑管理器
    constructionManager.init(room);
    
    // 初始化资源管理器
    resourceManager.init(room);
    
    // 初始化塔管理器
    towerManager.init(room);
    
    // 初始化房间管理器
    roomManager.init(room);
    
    // 初始化扩张管理器
    expansionManager.init(room);
    
    // 初始化远程采矿管理器
    remoteMiningManager.init(room);
    
    // 初始化市场管理器
    marketManager.init(room);
    
    // 初始化升级管理器
    upgradeManager.init(room);
    
    // 初始化任务管理器
    taskManager.init(room);
    
    // 初始化AI管理器
    aiManager.init(room);
}

// 运行管理器
function runManagers(room) {
    // 运行物流管理器
    logisticsManager.run(room);
    
    // 运行生成管理器
    spawnManager.run(room);
    
    // 运行建筑管理器
    constructionManager.run(room);
    
    // 运行资源管理器
    resourceManager.run(room);
    
    // 运行塔管理器
    towerManager.run(room);
    
    // 运行房间管理器
    roomManager.run(room);
    
    // 运行扩张管理器
    expansionManager.run(room);
    
    // 运行远程采矿管理器
    remoteMiningManager.run(room);
    
    // 运行市场管理器
    marketManager.run(room);
    
    // 运行升级管理器
    upgradeManager.run(room);
    
    // 运行任务管理器
    taskManager.run(room);
    
    // 运行AI管理器
    aiManager.run(room);
}

// 运行角色逻辑
function runRoles(room) {
    const creeps = room.find(FIND_MY_CREEPS);
    
    creeps.forEach(creep => {
        try {
            const role = creep.memory.role;
            
            if (roles[role]) {
                roles[role].run(creep);
            } else {
                logger.warn(`Unknown role: ${role} for creep ${creep.name}`, room.name);
                // 为未知角色分配默认角色
                creep.memory.role = 'harvester';
                if (roles.harvester) {
                    roles.harvester.run(creep);
                }
            }
        } catch (error) {
            logger.error(`Creep ${creep.name} error: ${error}`, room.name);
        }
    });
}

// 清理内存
function cleanupMemory() {
    // 清理死亡的creep内存
    const deadCreeps = [];
    for (const name in Memory.creeps) {
        if (!Game.creeps[name]) {
            deadCreeps.push(name);
        }
    }
    deadCreeps.forEach(name => {
        delete Memory.creeps[name];
        if (config.global.debug) {
            logger.debug(`Cleaned up memory for dead creep: ${name}`, 'global');
        }
    });
    
    // 清理无效的房间内存
    const invalidRooms = [];
    if (Memory.rooms) {
        for (const roomName in Memory.rooms) {
            if (!Game.rooms[roomName]) {
                invalidRooms.push(roomName);
            }
        }
    }
    invalidRooms.forEach(roomName => {
        delete Memory.rooms[roomName];
        if (config.global.debug) {
            logger.debug(`Cleaned up memory for invalid room: ${roomName}`, 'global');
        }
    });
    
    // 清理过期的路径缓存
    if (Game.time % 100 === 0) {
        const logisticsUtils = require('./utils.logistics');
        if (logisticsUtils.cleanupPathCache) {
            logisticsUtils.cleanupPathCache();
        }
    }
    
    // 清理过期的日志内存
    if (Memory.logs && Memory.logs.length > 100) {
        Memory.logs = Memory.logs.slice(-100);
    }
    
    // 清理过期的标志
    if (Memory.cleanupTick && Game.time - Memory.cleanupTick > config.global.memoryCheckInterval) {
        Memory.cleanupTick = Game.time;
        if (config.global.debug) {
            logger.debug(`Memory cleanup completed`, 'global');
        }
    } else if (!Memory.cleanupTick) {
        Memory.cleanupTick = Game.time;
    }
    
    // 清理房间内过期的物流内存
    for (const roomName in Game.rooms) {
        const room = Game.rooms[roomName];
        if (room.controller && room.controller.my && Memory.rooms && Memory.rooms[roomName] && Memory.rooms[roomName].logistics) {
            const logistics = Memory.rooms[roomName].logistics;
            if (logistics.lastUpdate && Game.time - logistics.lastUpdate > config.room.logisticsUpdateInterval * 5) {
                delete Memory.rooms[roomName].logistics;
                if (config.global.debug) {
                    logger.debug(`Cleaned up expired logistics memory for room: ${roomName}`, roomName);
                }
            }
        }
    }
}

// 初始化全局内存
if (!Memory.global) {
    Memory.global = {
        version: config.global.version,
        lastInit: Game.time,
        stats: {
            creeps: 0,
            rooms: 0,
            energy: 0,
        },
    };
    logger.info(`Initialized global memory`, 'global');
}

// 更新全局统计
function updateGlobalStats() {
    const creeps = Object.keys(Game.creeps).length;
    const rooms = Object.keys(Game.rooms).length;
    let totalEnergy = 0;
    
    for (const roomName in Game.rooms) {
        const room = Game.rooms[roomName];
        if (room.controller && room.controller.my) {
            totalEnergy += room.energyAvailable;
        }
    }
    
    Memory.global.stats = {
        creeps: creeps,
        rooms: rooms,
        energy: totalEnergy,
        lastUpdate: Game.time,
    };
}

// 定期更新全局统计
if (Game.time % 100 === 0) {
    updateGlobalStats();
}

// 日志系统初始化
logger.log('info', `Screeps AI system initialized - Version ${config.global.version}`, 'global');