// 任务系统管理器，处理任务队列、任务分解和分配

const config = require('./config.index');
const logger = require('./system.logger');

class TaskManager {
    constructor() {
        this.taskQueues = {};
        this.taskHistory = {};
        this.lastUpdate = 0;
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        if (!this.taskQueues[roomName]) {
            this.taskQueues[roomName] = {
                high: [],
                medium: [],
                low: []
            };
            this.taskHistory[roomName] = [];
            logger.info(`Initialized task manager for ${roomName}`, roomName);
        }
    }
    
    // 运行
    run(room) {
        this.updateTaskQueue(room);
        this.assignTasks(room);
        this.monitorTaskCompletion(room);
        this.cleanupTasks(room);
    }
    
    // 更新任务队列
    updateTaskQueue(room) {
        const roomName = room.name;
        const taskQueue = this.taskQueues[roomName];
        
        // 检查是否需要生成新任务
        this.generateTasks(room);
        
        // 排序任务队列
        this.sortTasks(taskQueue);
    }
    
    // 生成任务
    generateTasks(room) {
        const roomName = room.name;
        
        // 检查建筑任务
        this.generateConstructionTasks(room);
        
        // 检查维修任务
        this.generateRepairTasks(room);
        
        // 检查升级任务
        this.generateUpgradeTasks(room);
        
        // 检查采集任务
        this.generateHarvestTasks(room);
    }
    
    // 生成建筑任务
    generateConstructionTasks(room) {
        const roomName = room.name;
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        
        constructionSites.forEach(site => {
            // 检查是否已经有该建筑的任务
            if (!this.hasTask(room, 'build', site.id)) {
                // 创建建筑任务
                const task = {
                    id: `build_${site.id}_${Game.time}`,
                    type: 'build',
                    targetId: site.id,
                    targetType: site.structureType,
                    priority: this.calculateBuildPriority(site),
                    progress: 0,
                    total: site.progressTotal,
                    status: 'pending',
                    created: Game.time,
                    lastUpdate: Game.time
                };
                
                // 添加到任务队列
                this.addTask(room, task);
            }
        });
    }
    
    // 生成维修任务
    generateRepairTasks(room) {
        const roomName = room.name;
        const structures = room.find(FIND_STRUCTURES, {
            filter: (structure) => {
                return structure.hits < structure.hitsMax * config.task.repairThreshold;
            }
        });
        
        structures.forEach(structure => {
            // 检查是否已经有该建筑的维修任务
            if (!this.hasTask(room, 'repair', structure.id)) {
                // 创建维修任务
                const task = {
                    id: `repair_${structure.id}_${Game.time}`,
                    type: 'repair',
                    targetId: structure.id,
                    targetType: structure.structureType,
                    priority: this.calculateRepairPriority(structure),
                    progress: structure.hits,
                    total: structure.hitsMax,
                    status: 'pending',
                    created: Game.time,
                    lastUpdate: Game.time
                };
                
                // 添加到任务队列
                this.addTask(room, task);
            }
        });
    }
    
    // 生成升级任务
    generateUpgradeTasks(room) {
        const roomName = room.name;
        const controller = room.controller;
        
        if (controller) {
            // 检查是否已经有升级任务
            if (!this.hasTask(room, 'upgrade', controller.id)) {
                // 创建升级任务
                const task = {
                    id: `upgrade_${controller.id}_${Game.time}`,
                    type: 'upgrade',
                    targetId: controller.id,
                    priority: config.task.upgradePriority,
                    progress: controller.progress,
                    total: controller.progressTotal,
                    status: 'pending',
                    created: Game.time,
                    lastUpdate: Game.time
                };
                
                // 添加到任务队列
                this.addTask(room, task);
            }
        }
    }
    
    // 生成采集任务
    generateHarvestTasks(room) {
        const roomName = room.name;
        const sources = room.find(FIND_SOURCES);
        
        sources.forEach(source => {
            // 检查是否已经有该资源的采集任务
            if (!this.hasTask(room, 'harvest', source.id)) {
                // 创建采集任务
                const task = {
                    id: `harvest_${source.id}_${Game.time}`,
                    type: 'harvest',
                    targetId: source.id,
                    priority: config.task.harvestPriority,
                    progress: 0,
                    total: source.energyCapacity,
                    status: 'pending',
                    created: Game.time,
                    lastUpdate: Game.time
                };
                
                // 添加到任务队列
                this.addTask(room, task);
            }
        });
    }
    
    // 计算建筑优先级
    calculateBuildPriority(site) {
        // 根据建筑类型计算优先级
        const priorityMap = {
            [STRUCTURE_SPAWN]: 10,
            [STRUCTURE_EXTENSION]: 9,
            [STRUCTURE_TOWER]: 8,
            [STRUCTURE_STORAGE]: 7,
            [STRUCTURE_LINK]: 6,
            [STRUCTURE_CONTAINER]: 5,
            [STRUCTURE_ROAD]: 4,
            [STRUCTURE_RAMPART]: 3,
            [STRUCTURE_WALL]: 2,
            [STRUCTURE_TERMINAL]: 11,
            [STRUCTURE_LAB]: 10,
            [STRUCTURE_EXTRACTOR]: 9,
            [STRUCTURE_NUKER]: 12
        };
        
        return priorityMap[site.structureType] || 1;
    }
    
    // 计算维修优先级
    calculateRepairPriority(structure) {
        // 根据建筑类型和损坏程度计算优先级
        const priorityMap = {
            [STRUCTURE_SPAWN]: 10,
            [STRUCTURE_EXTENSION]: 9,
            [STRUCTURE_TOWER]: 8,
            [STRUCTURE_STORAGE]: 7,
            [STRUCTURE_LINK]: 6,
            [STRUCTURE_CONTAINER]: 5,
            [STRUCTURE_ROAD]: 4,
            [STRUCTURE_RAMPART]: 3,
            [STRUCTURE_WALL]: 2
        };
        
        const basePriority = priorityMap[structure.structureType] || 1;
        const damageRatio = (structure.hitsMax - structure.hits) / structure.hitsMax;
        
        // 损坏程度越高，优先级越高
        return basePriority + Math.floor(damageRatio * 5);
    }
    
    // 检查是否已有任务
    hasTask(room, type, targetId) {
        const roomName = room.name;
        const taskQueue = this.taskQueues[roomName];
        
        // 检查所有优先级的任务队列
        for (const priority in taskQueue) {
            const tasks = taskQueue[priority];
            for (const task of tasks) {
                if (task.type === type && task.targetId === targetId && task.status === 'pending') {
                    return true;
                }
            }
        }
        
        return false;
    }
    
    // 添加任务
    addTask(room, task) {
        const roomName = room.name;
        const taskQueue = this.taskQueues[roomName];
        
        // 根据优先级添加到对应队列
        let priorityLevel = 'low';
        if (task.priority >= 8) {
            priorityLevel = 'high';
        } else if (task.priority >= 4) {
            priorityLevel = 'medium';
        }
        
        taskQueue[priorityLevel].push(task);
        logger.debug(`Added task ${task.id} (${task.type}) with priority ${task.priority} to ${roomName}`, roomName);
    }
    
    // 排序任务
    sortTasks(taskQueue) {
        // 按优先级和创建时间排序
        for (const priority in taskQueue) {
            taskQueue[priority].sort((a, b) => {
                // 先按优先级排序
                if (a.priority !== b.priority) {
                    return b.priority - a.priority;
                }
                // 优先级相同，按创建时间排序
                return a.created - b.created;
            });
        }
    }
    
    // 分配任务
    assignTasks(room) {
        const roomName = room.name;
        const taskQueue = this.taskQueues[roomName];
        const creeps = room.find(FIND_MY_CREEPS);
        
        // 遍历所有优先级的任务队列
        const priorities = ['high', 'medium', 'low'];
        priorities.forEach(priority => {
            const tasks = taskQueue[priority];
            
            // 遍历任务
            for (const task of tasks) {
                if (task.status === 'pending') {
                    // 寻找适合的creep
                    const suitableCreep = this.findSuitableCreep(room, task, creeps);
                    if (suitableCreep) {
                        // 分配任务
                        this.assignTaskToCreep(room, task, suitableCreep);
                    }
                }
            }
        });
    }
    
    // 寻找适合的creep
    findSuitableCreep(room, task, creeps) {
        // 过滤出空闲的creep
        const idleCreeps = creeps.filter(creep => !creep.memory.task);
        
        // 根据任务类型寻找适合的creep
        switch (task.type) {
            case 'build':
                return idleCreeps.find(creep => creep.memory.role === 'builder');
            case 'repair':
                return idleCreeps.find(creep => creep.memory.role === 'builder' || creep.memory.role === 'repairer');
            case 'upgrade':
                return idleCreeps.find(creep => creep.memory.role === 'upgrader');
            case 'harvest':
                return idleCreeps.find(creep => creep.memory.role === 'harvester');
            default:
                return idleCreeps[0];
        }
    }
    
    // 分配任务给creep
    assignTaskToCreep(room, task, creep) {
        const roomName = room.name;
        
        // 更新任务状态
        task.status = 'in_progress';
        task.assignedTo = creep.name;
        task.lastUpdate = Game.time;
        
        // 更新creep内存
        creep.memory.task = {
            id: task.id,
            type: task.type,
            targetId: task.targetId
        };
        
        logger.info(`Assigned task ${task.id} (${task.type}) to creep ${creep.name} in ${roomName}`, roomName);
    }
    
    // 监控任务完成
    monitorTaskCompletion(room) {
        const roomName = room.name;
        const taskQueue = this.taskQueues[roomName];
        
        // 遍历所有优先级的任务队列
        for (const priority in taskQueue) {
            const tasks = taskQueue[priority];
            
            for (const task of tasks) {
                if (task.status === 'in_progress') {
                    // 检查任务是否完成
                    if (this.isTaskComplete(room, task)) {
                        // 完成任务
                        this.completeTask(room, task);
                    } else {
                        // 更新任务进度
                        this.updateTaskProgress(room, task);
                    }
                }
            }
        }
    }
    
    // 检查任务是否完成
    isTaskComplete(room, task) {
        switch (task.type) {
            case 'build':
                const buildTarget = Game.getObjectById(task.targetId);
                return !buildTarget || buildTarget.progress === buildTarget.progressTotal;
            case 'repair':
                const repairTarget = Game.getObjectById(task.targetId);
                return !repairTarget || repairTarget.hits === repairTarget.hitsMax;
            case 'upgrade':
                const upgradeTarget = Game.getObjectById(task.targetId);
                return !upgradeTarget || upgradeTarget.level === 8;
            case 'harvest':
                const harvestTarget = Game.getObjectById(task.targetId);
                return !harvestTarget || harvestTarget.energy === 0;
            default:
                return false;
        }
    }
    
    // 更新任务进度
    updateTaskProgress(room, task) {
        switch (task.type) {
            case 'build':
                const buildTarget = Game.getObjectById(task.targetId);
                if (buildTarget) {
                    task.progress = buildTarget.progress;
                    task.lastUpdate = Game.time;
                }
                break;
            case 'repair':
                const repairTarget = Game.getObjectById(task.targetId);
                if (repairTarget) {
                    task.progress = repairTarget.hits;
                    task.lastUpdate = Game.time;
                }
                break;
            case 'upgrade':
                const upgradeTarget = Game.getObjectById(task.targetId);
                if (upgradeTarget) {
                    task.progress = upgradeTarget.progress;
                    task.lastUpdate = Game.time;
                }
                break;
        }
    }
    
    // 完成任务
    completeTask(room, task) {
        const roomName = room.name;
        
        // 更新任务状态
        task.status = 'completed';
        task.completedAt = Game.time;
        task.lastUpdate = Game.time;
        
        // 移除creep的任务
        if (task.assignedTo) {
            const creep = Game.creeps[task.assignedTo];
            if (creep) {
                delete creep.memory.task;
            }
        }
        
        // 记录任务历史
        this.taskHistory[roomName].push(task);
        
        // 限制历史记录长度
        if (this.taskHistory[roomName].length > config.task.historyLength) {
            this.taskHistory[roomName] = this.taskHistory[roomName].slice(-config.task.historyLength);
        }
        
        logger.info(`Completed task ${task.id} (${task.type}) in ${roomName}`, roomName);
    }
    
    // 清理任务
    cleanupTasks(room) {
        const roomName = room.name;
        const taskQueue = this.taskQueues[roomName];
        
        // 清理已完成的任务
        for (const priority in taskQueue) {
            taskQueue[priority] = taskQueue[priority].filter(task => {
                if (task.status === 'completed') {
                    return false;
                }
                
                // 清理过期任务
                if (Game.time - task.created > config.task.maxTaskAge) {
                    logger.warn(`Removed expired task ${task.id} (${task.type}) from ${roomName}`, roomName);
                    return false;
                }
                
                // 清理无效任务
                if (!this.isTaskValid(room, task)) {
                    logger.warn(`Removed invalid task ${task.id} (${task.type}) from ${roomName}`, roomName);
                    return false;
                }
                
                return true;
            });
        }
    }
    
    // 检查任务是否有效
    isTaskValid(room, task) {
        const target = Game.getObjectById(task.targetId);
        if (!target) {
            return false;
        }
        
        switch (task.type) {
            case 'build':
                return target instanceof ConstructionSite;
            case 'repair':
                return target.hits < target.hitsMax;
            case 'upgrade':
                return target.controller;
            case 'harvest':
                return target.energy > 0;
            default:
                return true;
        }
    }
    
    // 获取任务队列
    getTaskQueue(roomName) {
        return this.taskQueues[roomName] || {};
    }
    
    // 获取任务历史
    getTaskHistory(roomName) {
        return this.taskHistory[roomName] || [];
    }
    
    // 获取任务统计
    getTaskStats(roomName) {
        const taskQueue = this.taskQueues[roomName];
        const taskHistory = this.taskHistory[roomName];
        
        if (!taskQueue) {
            return {};
        }
        
        // 计算任务统计
        const stats = {
            totalTasks: 0,
            pendingTasks: 0,
            inProgressTasks: 0,
            completedTasks: 0,
            tasksByType: {}
        };
        
        // 统计任务队列中的任务
        for (const priority in taskQueue) {
            const tasks = taskQueue[priority];
            stats.totalTasks += tasks.length;
            
            tasks.forEach(task => {
                if (task.status === 'pending') {
                    stats.pendingTasks++;
                } else if (task.status === 'in_progress') {
                    stats.inProgressTasks++;
                }
                
                // 按类型统计
                if (!stats.tasksByType[task.type]) {
                    stats.tasksByType[task.type] = 0;
                }
                stats.tasksByType[task.type]++;
            });
        }
        
        // 统计已完成的任务
        stats.completedTasks = taskHistory ? taskHistory.length : 0;
        
        return stats;
    }
}

// 导出单例
module.exports = new TaskManager;