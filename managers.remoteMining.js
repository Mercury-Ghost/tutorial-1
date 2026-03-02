// 远程采矿管理器，处理远程房间资源采集和运输

const config = require('./config.index');
const logger = require('./system.logger');
const roomManager = require('./managers.room');

class RemoteMiningManager {
    constructor() {
        this.miningSites = {};
        this.transportRoutes = {};
        this.lastCheck = 0;
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        if (!this.miningSites[roomName]) {
            this.miningSites[roomName] = {};
            this.transportRoutes[roomName] = {};
            logger.info(`Initialized remote mining manager for ${roomName}`, roomName);
        }
    }
    
    // 运行
    run(room) {
        this.findMiningSites(room);
        this.manageMiningSites(room);
        this.manageTransport(room);
    }
    
    // 寻找采矿点
    findMiningSites(room) {
        const roomName = room.name;
        
        // 检查是否需要寻找采矿点
        if (Game.time - this.lastCheck < config.remoteMining.scanInterval) {
            return;
        }
        
        this.lastCheck = Game.time;
        logger.debug(`Searching for remote mining sites from ${roomName}`, roomName);
        
        // 获取当前房间的相邻房间
        const directions = [FIND_EXIT_TOP, FIND_EXIT_RIGHT, FIND_EXIT_BOTTOM, FIND_EXIT_LEFT];
        
        directions.forEach(direction => {
            const exitDir = room.findExitTo(direction);
            if (exitDir !== ERR_NO_EXIT) {
                const exitPos = room.find(exitDir)[0];
                const adjacentRoomName = exitPos.roomName;
                
                // 检查是否已经有该房间的采矿点
                if (!this.miningSites[roomName][adjacentRoomName]) {
                    this.evaluateMiningSite(adjacentRoomName, roomName);
                }
            }
        });
    }
    
    // 评估采矿点
    evaluateMiningSite(roomName, fromRoom) {
        // 检查房间是否存在
        const room = Game.rooms[roomName];
        if (room) {
            // 检查房间是否安全
            if (this.isRoomSafe(room)) {
                // 检查房间是否有资源
                const sources = room.find(FIND_SOURCES);
                if (sources.length > 0) {
                    // 计算采矿点价值
                    const value = this.calculateMiningValue(room, sources);
                    
                    // 存储采矿点信息
                    this.miningSites[fromRoom][roomName] = {
                        value: value,
                        sources: sources.length,
                        lastEvaluation: Game.time,
                        status: 'potential'
                    };
                    
                    logger.info(`Found remote mining site ${roomName} with value ${value} from ${fromRoom}`, fromRoom);
                }
            } else {
                logger.warn(`Room ${roomName} is not safe for mining`, fromRoom);
            }
        } else {
            logger.debug(`Room ${roomName} not visible, cannot evaluate mining potential`, fromRoom);
        }
    }
    
    // 检查房间是否安全
    isRoomSafe(room) {
        // 检查是否有敌对creep
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        if (hostiles.length > 0) {
            return false;
        }
        
        // 检查是否有敌对建筑
        const hostileStructures = room.find(FIND_HOSTILE_STRUCTURES);
        if (hostileStructures.length > 0) {
            return false;
        }
        
        // 检查控制器状态
        const controller = room.controller;
        if (controller && controller.owner && controller.owner.username !== config.global.username) {
            return false;
        }
        
        return true;
    }
    
    // 计算采矿点价值
    calculateMiningValue(room, sources) {
        let value = 0;
        
        // 计算资源总量
        sources.forEach(source => {
            value += source.energyCapacity;
        });
        
        // 考虑房间距离
        // 这里可以添加距离计算逻辑
        
        return value;
    }
    
    // 管理采矿点
    manageMiningSites(room) {
        const roomName = room.name;
        const sites = this.miningSites[roomName] || {};
        
        // 遍历所有采矿点
        for (const siteRoomName in sites) {
            const site = sites[siteRoomName];
            
            // 检查采矿点是否有效
            if (Game.time - site.lastEvaluation > config.remoteMining.evaluationInterval) {
                // 重新评估采矿点
                this.evaluateMiningSite(siteRoomName, roomName);
            } else if (site.status === 'potential' && site.value >= config.remoteMining.minValue) {
                // 启动采矿
                this.startMining(room, siteRoomName, site);
            }
        }
    }
    
    // 开始采矿
    startMining(room, siteRoomName, site) {
        const roomName = room.name;
        
        logger.info(`Starting remote mining at ${siteRoomName} from ${roomName}`, roomName);
        
        // 更新采矿点状态
        site.status = 'active';
        site.startTime = Game.time;
        
        // 计算需要的矿工数量
        const minerCount = Math.min(site.sources * 2, config.remoteMining.maxMinersPerSite);
        
        // 计算需要的运输工数量
        const transporterCount = Math.ceil(minerCount * 0.5);
        
        // 这里可以添加创建矿工和运输工的逻辑
        // 例如：
        // 1. 创建远程矿工
        // 2. 创建运输工
        // 3. 建立运输路线
        
        // 示例：创建远程矿工
        const spawn = room.find(FIND_MY_SPAWNS)[0];
        if (spawn) {
            for (let i = 0; i < minerCount; i++) {
                const minerName = `remote_miner_${siteRoomName}_${Game.time}_${i}`;
                const result = spawn.spawnCreep([WORK, WORK, CARRY, MOVE, MOVE], minerName, {
                    memory: {
                        role: 'remote_miner',
                        targetRoom: siteRoomName,
                        fromRoom: roomName
                    }
                });
                
                if (result === OK) {
                    logger.info(`Spawned remote miner ${minerName} for ${siteRoomName}`, roomName);
                }
            }
            
            // 创建运输工
            for (let i = 0; i < transporterCount; i++) {
                const transporterName = `remote_transporter_${siteRoomName}_${Game.time}_${i}`;
                const result = spawn.spawnCreep([CARRY, CARRY, MOVE, MOVE, MOVE], transporterName, {
                    memory: {
                        role: 'remote_transporter',
                        targetRoom: siteRoomName,
                        fromRoom: roomName
                    }
                });
                
                if (result === OK) {
                    logger.info(`Spawned remote transporter ${transporterName} for ${siteRoomName}`, roomName);
                }
            }
        }
        
        // 创建运输路线
        this.createTransportRoute(roomName, siteRoomName);
    }
    
    // 创建运输路线
    createTransportRoute(fromRoom, toRoom) {
        this.transportRoutes[fromRoom][toRoom] = {
            created: Game.time,
            lastUsed: Game.time,
            status: 'active'
        };
        logger.debug(`Created transport route from ${fromRoom} to ${toRoom}`, fromRoom);
    }
    
    // 管理运输
    manageTransport(room) {
        const roomName = room.name;
        const routes = this.transportRoutes[roomName] || {};
        
        // 遍历所有运输路线
        for (const routeRoomName in routes) {
            const route = routes[routeRoomName];
            
            // 检查路线是否有效
            if (Game.time - route.lastUsed > config.remoteMining.routeTimeout) {
                // 路线超时，标记为 inactive
                route.status = 'inactive';
                logger.warn(`Transport route from ${roomName} to ${routeRoomName} timed out`, roomName);
            } else if (route.status === 'active') {
                // 路线活跃，检查是否需要调整运输
                this.adjustTransport(room, routeRoomName, route);
            }
        }
    }
    
    // 调整运输
    adjustTransport(room, targetRoom, route) {
        // 这里可以添加运输调整的逻辑
        // 例如：
        // 1. 检查运输工数量是否足够
        // 2. 检查资源运输效率
        // 3. 调整运输工数量
    }
    
    // 停止采矿
    stopMining(room, siteRoomName) {
        const roomName = room.name;
        const site = this.miningSites[roomName][siteRoomName];
        
        if (site) {
            site.status = 'inactive';
            logger.info(`Stopped remote mining at ${siteRoomName} from ${roomName}`, roomName);
        }
        
        // 停止相关运输
        const route = this.transportRoutes[roomName][siteRoomName];
        if (route) {
            route.status = 'inactive';
        }
    }
    
    // 获取采矿点信息
    getMiningSites(roomName) {
        return this.miningSites[roomName] || {};
    }
    
    // 获取运输路线信息
    getTransportRoutes(roomName) {
        return this.transportRoutes[roomName] || {};
    }
}

// 导出单例
module.exports = new RemoteMiningManager;