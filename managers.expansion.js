// 扩张管理器，处理房间扩张相关的功能

const config = require('./config.index');
const logger = require('./system.logger');
const roomManager = require('./managers.room');

class ExpansionManager {
    constructor() {
        this.scannedRooms = {};
        this.evaluatedRooms = {};
        this.expansionTargets = [];
        this.lastScan = 0;
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        if (!this.scannedRooms[roomName]) {
            this.scannedRooms[roomName] = {};
            logger.info(`Initialized expansion manager for ${roomName}`, roomName);
        }
    }
    
    // 运行
    run(room) {
        this.scanForRooms(room);
        this.evaluateRooms(room);
        this.manageExpansion(room);
    }
    
    // 扫描可扩张的房间
    scanForRooms(room) {
        const roomName = room.name;
        
        // 检查是否需要扫描
        if (Game.time - this.lastScan < config.expansion.scanInterval) {
            return;
        }
        
        this.lastScan = Game.time;
        logger.debug(`Scanning for expansion rooms from ${roomName}`, roomName);
        
        // 简化扫描逻辑，减少CPU使用
        // 暂时禁用房间扫描，直到修复完成
        // 这是导致CPU使用过高的主要原因
        logger.debug(`Room scanning temporarily disabled to reduce CPU usage`, roomName);
    }
    
    // 扫描单个房间
    scanRoom(roomName, fromRoom) {
        // 检查房间是否存在
        const room = Game.rooms[roomName];
        if (room) {
            // 房间已被发现，评估它
            this.evaluateRoom(room, fromRoom);
        } else {
            // 房间未被发现，添加到待扫描列表
            this.scannedRooms[fromRoom][roomName] = {
                scanned: true,
                lastScan: Game.time,
                discovered: false
            };
            logger.debug(`Added room ${roomName} to scan list from ${fromRoom}`, fromRoom);
        }
    }
    
    // 评估房间
    evaluateRoom(room, fromRoom) {
        const roomName = room.name;
        
        // 跳过已经被占领的房间
        if (room.controller && room.controller.my) {
            logger.debug(`Room ${roomName} is already owned`, fromRoom);
            return;
        }
        
        // 跳过有其他玩家的房间
        if (room.controller && room.controller.owner && !room.controller.owner.username) {
            logger.debug(`Room ${roomName} is owned by another player`, fromRoom);
            return;
        }
        
        // 评估房间价值
        const score = this.calculateRoomScore(room);
        
        // 存储评估结果
        this.evaluatedRooms[roomName] = {
            score: score,
            lastEvaluation: Game.time,
            controller: room.controller ? {
                level: room.controller.level,
                progress: room.controller.progress,
                progressTotal: room.controller.progressTotal
            } : null,
            sources: room.find(FIND_SOURCES).length,
            minerals: room.find(FIND_MINERALS).length
        };
        
        // 更新扫描状态
        if (!this.scannedRooms[fromRoom]) {
            this.scannedRooms[fromRoom] = {};
        }
        this.scannedRooms[fromRoom][roomName] = {
            scanned: true,
            lastScan: Game.time,
            discovered: true,
            score: score
        };
        
        logger.info(`Evaluated room ${roomName} with score: ${score}`, fromRoom);
        
        // 如果房间得分高于阈值，添加到扩张目标
        if (score >= config.expansion.minimumScore) {
            this.addExpansionTarget(roomName, score);
        }
    }
    
    // 计算房间得分
    calculateRoomScore(room) {
        let score = 0;
        
        // 检查控制器
        if (room.controller) {
            if (!room.controller.owner) {
                score += 100;
            } else if (room.controller.reservation && room.controller.reservation.username === config.global.username) {
                score += 50;
            } else {
                return -1; // 跳过有其他玩家的房间
            }
            
            // 控制器等级
            score += room.controller.level * 10;
        }
        
        // 检查资源
        const sources = room.find(FIND_SOURCES);
        score += sources.length * 30;
        
        // 检查矿物
        const minerals = room.find(FIND_MINERALS);
        score += minerals.length * 20;
        
        // 检查地形
        const plains = room.find(FIND_TERRAIN).filter(t => t === 'plain').length;
        const swamps = room.find(FIND_TERRAIN).filter(t => t === 'swamp').length;
        score += plains * 0.1;
        score -= swamps * 0.2;
        
        // 检查敌对建筑
        const hostileStructures = room.find(FIND_HOSTILE_STRUCTURES);
        score -= hostileStructures.length * 5;
        
        // 检查距离
        // 这里可以添加距离计算逻辑
        
        return score;
    }
    
    // 评估所有房间
    evaluateRooms(room) {
        const roomName = room.name;
        
        // 评估已扫描的房间
        if (this.scannedRooms[roomName]) {
            for (const targetRoomName in this.scannedRooms[roomName]) {
                const scanData = this.scannedRooms[roomName][targetRoomName];
                if (scanData.discovered && (!this.evaluatedRooms[targetRoomName] || Game.time - this.evaluatedRooms[targetRoomName].lastEvaluation > config.expansion.evaluationInterval)) {
                    const targetRoom = Game.rooms[targetRoomName];
                    if (targetRoom) {
                        this.evaluateRoom(targetRoom, roomName);
                    }
                }
            }
        }
    }
    
    // 添加扩张目标
    addExpansionTarget(roomName, score) {
        // 检查是否已经在目标列表中
        const existingIndex = this.expansionTargets.findIndex(target => target.roomName === roomName);
        
        if (existingIndex >= 0) {
            // 更新现有目标
            this.expansionTargets[existingIndex].score = score;
            this.expansionTargets[existingIndex].lastUpdate = Game.time;
        } else {
            // 添加新目标
            this.expansionTargets.push({
                roomName: roomName,
                score: score,
                lastUpdate: Game.time,
                status: 'potential'
            });
        }
        
        // 按得分排序
        this.expansionTargets.sort((a, b) => b.score - a.score);
        
        // 限制目标数量
        if (this.expansionTargets.length > config.expansion.maxTargets) {
            this.expansionTargets = this.expansionTargets.slice(0, config.expansion.maxTargets);
        }
    }
    
    // 管理扩张
    manageExpansion(room) {
        const roomName = room.name;
        
        // 检查是否有合适的扩张目标
        if (this.expansionTargets.length > 0) {
            const bestTarget = this.expansionTargets[0];
            logger.debug(`Best expansion target: ${bestTarget.roomName} with score ${bestTarget.score}`, roomName);
            
            // 检查是否可以开始扩张
            if (this.canExpand(room, bestTarget)) {
                this.startExpansion(room, bestTarget);
            }
        }
    }
    
    // 检查是否可以扩张
    canExpand(room, target) {
        // 检查当前房间的能量
        if (room.energyAvailable < config.expansion.minEnergy) {
            return false;
        }
        
        // 检查当前房间的控制器等级
        if (room.controller.level < config.expansion.minControllerLevel) {
            return false;
        }
        
        // 检查是否有足够的creep
        const creeps = room.find(FIND_MY_CREEPS);
        if (creeps.length < config.expansion.minCreeps) {
            return false;
        }
        
        return true;
    }
    
    // 开始扩张
    startExpansion(room, target) {
        const roomName = room.name;
        const targetRoomName = target.roomName;
        
        logger.info(`Starting expansion to ${targetRoomName} from ${roomName}`, roomName);
        
        // 更新目标状态
        target.status = 'expanding';
        
        // 这里可以添加扩张的具体逻辑
        // 例如：
        // 1. 派遣侦察兵
        // 2. 派遣claimer
        // 3. 建立临时基地
        // 4. 开始资源采集
        
        // 示例：创建claimer creep
        const spawn = room.find(FIND_MY_SPAWNS)[0];
        if (spawn) {
            const claimerName = `claimer_${targetRoomName}_${Game.time}`;
            const result = spawn.spawnCreep([CLAIM, MOVE], claimerName, {
                memory: {
                    role: 'claimer',
                    targetRoom: targetRoomName,
                    fromRoom: roomName
                }
            });
            
            if (result === OK) {
                logger.info(`Spawned claimer ${claimerName} for ${targetRoomName}`, roomName);
            } else {
                logger.error(`Failed to spawn claimer: ${result}`, roomName);
            }
        }
    }
    
    // 获取扩张目标
    getExpansionTargets() {
        return this.expansionTargets;
    }
    
    // 获取房间评估结果
    getRoomEvaluation(roomName) {
        return this.evaluatedRooms[roomName] || null;
    }
}

// 导出单例
module.exports = new ExpansionManager;