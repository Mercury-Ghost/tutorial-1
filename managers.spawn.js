// 单位生成管理器，智能生成和分配单位

const config = require('./config.index');
const logger = require('./system.logger');
const model = require('./system.model');
const logisticsManager = require('./managers.logistics');
const roles = require('./roles.index');

class SpawnManager {
    constructor() {
        this.spawnQueues = {};
        this.lastSpawnTick = {};
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        this.spawnQueues[roomName] = [];
        this.lastSpawnTick[roomName] = 0;
        logger.info(`Initialized spawn manager for ${roomName}`, roomName);
    }
    
    // 运行
    run(room) {
        this.update(room);
        this.processSpawnQueue(room);
    }
    
    // 更新
    update(room) {
        const roomName = room.name;
        
        // 检查是否需要生成新单位
        this.checkCreepCounts(room);
    }
    
    // 检查单位数量
    checkCreepCounts(room) {
        const roomName = room.name;
        const roleRequirements = model.calculateRoleRequirements(room);
        const creeps = room.find(FIND_MY_CREEPS);
        
        // 统计当前角色数量
        const currentCounts = {};
        creeps.forEach(creep => {
            const role = creep.memory.role || 'unknown';
            currentCounts[role] = (currentCounts[role] || 0) + 1;
        });
        
        // 检查是否需要生成新单位
        for (const [role, requiredCount] of Object.entries(roleRequirements)) {
            const currentCount = currentCounts[role] || 0;
            
            if (currentCount < requiredCount) {
                this.addToSpawnQueue(room, role, requiredCount - currentCount);
            }
        }
    }
    
    // 添加到生成队列
    addToSpawnQueue(room, role, count = 1) {
        const roomName = room.name;
        
        if (!this.spawnQueues[roomName]) {
            this.spawnQueues[roomName] = [];
        }
        
        for (let i = 0; i < count; i++) {
            this.spawnQueues[roomName].push({
                role: role,
                priority: model.getRolePriority(role),
                timestamp: Game.time,
            });
        }
        
        // 按优先级排序
        this.spawnQueues[roomName].sort((a, b) => a.priority - b.priority);
    }
    
    // 处理生成队列
    processSpawnQueue(room) {
        const roomName = room.name;
        const spawns = room.find(FIND_MY_SPAWNS);
        
        if (spawns.length === 0) {
            return;
        }
        
        // 检查是否有空闲的spawn
        const freeSpawn = spawns.find(spawn => !spawn.spawning);
        
        if (freeSpawn && this.spawnQueues[roomName] && this.spawnQueues[roomName].length > 0) {
            // 从队列中取出最高优先级的任务
            const spawnTask = this.spawnQueues[roomName].shift();
            
            // 生成单位
            this.spawnCreep(freeSpawn, spawnTask.role);
            this.lastSpawnTick[roomName] = Game.time;
        }
    }
    
    // 生成单位
    spawnCreep(spawn, role) {
        const room = spawn.room;
        const energyCapacity = room.energyCapacityAvailable;
        
        // 计算身体部件
        const parts = model.calculateCreepParts(role, energyCapacity);
        
        // 生成名字
        const name = `${role}_${Game.time}_${Math.floor(Math.random() * 1000)}`;
        
        // 根据角色设置初始working状态
        let initialWorking = false;
        if (role === 'harvester') {
            initialWorking = true; // 采集者初始状态为工作
        }
        
        // 生成内存
        const memory = {
            role: role,
            spawnRoom: room.name,
            working: initialWorking,
            earlyGame: false
        };
        
        // 生成单位
        const result = spawn.spawnCreep(parts, name, {
            memory: memory,
        });
        
        switch (result) {
            case OK:
                logger.info(`Spawning ${role}: ${name}`, room.name);
                
                // 为单位分配任务（同步执行，在下一个tick生效）
                this.assignTaskToCreep(room, name, role);
                break;
            case ERR_NOT_ENOUGH_ENERGY:
                logger.warn(`Not enough energy to spawn ${role}`, room.name);
                // 将任务放回队列
                this.addToSpawnQueue(room, role);
                break;
            case ERR_BUSY:
                logger.warn(`Spawn is busy`, room.name);
                break;
            case ERR_INVALID_ARGS:
                logger.error(`Invalid arguments for spawning ${role}`, room.name);
                break;
            default:
                logger.error(`Spawn error for ${role}: ${result}`, room.name);
                break;
        }
    }
    
    // 为单位分配任务
    assignTaskToCreep(room, creepName, role) {
        // 直接记录需要分配的任务，在下一个tick由角色逻辑处理
        // 或者在物流管理器中处理初始分配
        logger.debug(`Queued task assignment for ${role} ${creepName}`, room.name);
        
        // 对于harvester，确保在角色逻辑中会分配矿点
        // 其他角色的初始分配由各自的角色逻辑处理
    }
    
    // 获取生成队列状态
    getSpawnQueueStatus(room) {
        const roomName = room.name;
        const queue = this.spawnQueues[roomName] || [];
        
        return {
            queueLength: queue.length,
            queue: queue,
            lastSpawnTick: this.lastSpawnTick[roomName] || 0,
        };
    }
    
    // 紧急生成单位
    emergencySpawn(room, role, priority = 1) {
        const roomName = room.name;
        
        // 添加到队列前端
        if (!this.spawnQueues[roomName]) {
            this.spawnQueues[roomName] = [];
        }
        
        this.spawnQueues[roomName].unshift({
            role: role,
            priority: priority,
            timestamp: Game.time,
            emergency: true,
        });
        
        logger.info(`Added emergency spawn for ${role}`, roomName);
    }
}

// 导出单例
module.exports = new SpawnManager;