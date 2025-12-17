// role.harvester.js - 采集者角色
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有采集者
     */
    run: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (creep.memory.role === config.ROLES.HARVESTER.NAME) {
                this.runHarvester.call(this, creep);
            }
        }
    },
    
    /**
     * 运行单个采集者
     * @param {Creep} creep - 采集者对象
     */
    runHarvester: function(creep) {
        try {
            // 检查分配信息
            if (!this.validateAssignment(creep)) {
                report.warn(`采集者${creep.name}分配无效，尝试重新分配`, 'role.harvester');
                if (!this.reassignSourceAndContainers(creep)) {
                    // 无法重新分配，等待在出生点
                    this.waitAtSpawn(creep);
                    return;
                }
            }
            
            // 检查身体容量
            const freeCapacity = creep.store.getFreeCapacity(RESOURCE_ENERGY);
            const usedCapacity = creep.store.getUsedCapacity(RESOURCE_ENERGY);
            
            // 根据能量状态决定行为
            if (freeCapacity > 0) {
                // 身上还有空间，尝试采集
                this.harvestFromAssignedSource(creep);
            } else {
                // 身上已满，尝试存放
                this.storeToAssignedContainers(creep);
            }
            
        } catch (error) {
            report.error(`采集者运行错误: ${error.message}`, 'role.harvester', creep.name, creep.room.name);
        }
    },
    
    /**
     * 验证分配是否有效
     * @param {Creep} creep - 采集者对象
     * @returns {boolean} 分配是否有效
     */
    validateAssignment: function(creep) {
        // 检查是否有分配信息
        if (!creep.memory.assignedSourceId) {
            return false;
        }
        
        // 检查矿点是否存在
        const source = Game.getObjectById(creep.memory.assignedSourceId);
        if (!source) {
            return false;
        }
        
        // 检查容器列表是否存在（至少有一个容器）
        if (!creep.memory.assignedContainerIds || !Array.isArray(creep.memory.assignedContainerIds)) {
            return false;
        }
        
        // 检查是否有有效的容器
        let hasValidContainer = false;
        for (const containerId of creep.memory.assignedContainerIds) {
            const container = Game.getObjectById(containerId);
            if (container) {
                hasValidContainer = true;
                break;
            }
        }
        
        return hasValidContainer;
    },
    
    /**
     * 重新分配矿点和容器
     * @param {Creep} creep - 采集者对象
     * @returns {boolean} 是否成功重新分配
     */
    reassignSourceAndContainers: function(creep) {
        const room = creep.room;
        const sources = room.find(FIND_SOURCES);
        
        if (sources.length === 0) {
            return false;
        }
        
        // 统计每个矿点的采集者数量
        const sourceAssignments = {};
        for (const source of sources) {
            sourceAssignments[source.id] = {
                source: source,
                harvesterCount: 0,
                containers: this.findContainersNearSource(source)
            };
        }
        
        // 统计房间中所有采集者的分配
        const allHarvesters = _.filter(Game.creeps, function(c) { 
            return c.memory.role === config.ROLES.HARVESTER.NAME && c.memory.assignedSourceId;
        });
        
        for (const harvester of allHarvesters) {
            if (harvester.memory.assignedSourceId && sourceAssignments[harvester.memory.assignedSourceId]) {
                sourceAssignments[harvester.memory.assignedSourceId].harvesterCount++;
            }
        }
        
        // 找出采集者数量最少的矿点（且有容器）
        let minCount = Infinity;
        let bestAssignment = null;
        
        for (const sourceId in sourceAssignments) {
            const assignment = sourceAssignments[sourceId];
            if (assignment.containers.length > 0 && assignment.harvesterCount < minCount) {
                minCount = assignment.harvesterCount;
                bestAssignment = assignment;
            }
        }
        
        if (!bestAssignment) {
            // 如果没有找到有容器的矿点，选择任意矿点
            for (const sourceId in sourceAssignments) {
                const assignment = sourceAssignments[sourceId];
                if (assignment.harvesterCount < minCount) {
                    minCount = assignment.harvesterCount;
                    bestAssignment = assignment;
                }
            }
        }
        
        if (bestAssignment) {
            // 更新分配信息
            creep.memory.assignedSourceId = bestAssignment.source.id;
            creep.memory.assignedContainerIds = bestAssignment.containers.map(c => c.id);
            
            report.info(`重新分配采集者${creep.name}到矿点${bestAssignment.source.id.substring(0, 8)}...`, 'role.harvester');
            return true;
        }
        
        return false;
    },
    
    /**
     * 查找矿点附近的容器（曼哈顿距离≤2）
     * @param {Source} source - 能量源
     * @returns {Array} 容器数组
     */
    findContainersNearSource: function(source) {
        const containers = source.room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_CONTAINER) return false;
                // 计算曼哈顿距离
                const dx = Math.abs(structure.pos.x - source.pos.x);
                const dy = Math.abs(structure.pos.y - source.pos.y);
                return dx + dy <= 2;
            }
        });
        
        return containers;
    },
    
    /**
     * 从分配矿点采集能量
     * @param {Creep} creep - 采集者对象
     */
    harvestFromAssignedSource: function(creep) {
        const source = Game.getObjectById(creep.memory.assignedSourceId);
        if (!source) {
            report.warn(`采集者${creep.name}的分配矿点不存在`, 'role.harvester');
            return;
        }
        
        // 检查矿点是否有能量
        if (source.energy === 0) {
            // 矿点没能量，在原地等待，同时尝试存放已有能量
            this.storeToAssignedContainers(creep);
            
            // 移动到矿点附近等待
            if (!creep.pos.isNearTo(source)) {
                creep.moveTo(source, { 
                    visualizePathStyle: { stroke: '#ffaa00' },
                    maxOps: 500
                });
            }
            return;
        }
        
        // 执行采集
        const result = creep.harvest(source);
        
        if (result === ERR_NOT_IN_RANGE) {
            creep.moveTo(source, { 
                visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.HARVEST },
                reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE,
                maxOps: 1000
            });
        } else if (result === ERR_NOT_ENOUGH_RESOURCES) {
            // 资源不足，在矿点旁等待，同时尝试存放能量
            this.storeToAssignedContainers(creep);
            
            if (!creep.pos.isNearTo(source)) {
                creep.moveTo(source, { 
                    visualizePathStyle: { stroke: '#ffaa00' },
                    maxOps: 500
                });
            }
        } else if (result === OK) {
            // 采集成功
            // 如果采集后满了，立即尝试存放
            if (creep.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
                this.storeToAssignedContainers(creep);
            }
        } else {
            report.warn(`采集失败: ${result}`, 'role.harvester', creep.name, creep.room.name);
        }
    },
    
    /**
     * 存储能量到分配的容器
     * @param {Creep} creep - 采集者对象
     * @returns {boolean} 是否成功存储
     */
    storeToAssignedContainers: function(creep) {
        // 检查是否有能量需要存储
        if (creep.store.getUsedCapacity(RESOURCE_ENERGY) === 0) {
            return false;
        }
        
        // 按顺序尝试所有分配的容器
        if (!creep.memory.assignedContainerIds || !Array.isArray(creep.memory.assignedContainerIds)) {
            return false;
        }
        
        for (const containerId of creep.memory.assignedContainerIds) {
            const container = Game.getObjectById(containerId);
            if (!container) {
                continue; // 容器不存在，尝试下一个
            }
            
            // 检查容器是否有空位
            if (container.store && container.store.getFreeCapacity(RESOURCE_ENERGY) > 0) {
                // 传输能量到容器
                const result = creep.transfer(container, RESOURCE_ENERGY);
                
                if (result === ERR_NOT_IN_RANGE) {
                    creep.moveTo(container, { 
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                        reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE,
                        maxOps: 1000
                    });
                    return true; // 正在前往容器
                } else if (result === ERR_FULL) {
                    // 容器已满，继续尝试下一个容器
                    continue;
                } else if (result === OK) {
                    // 传输成功
                    return true;
                }
            }
        }
        
        // 所有容器都满了或不可用
        // 移动到矿点等待（不尝试其他地方的容器）
        const source = Game.getObjectById(creep.memory.assignedSourceId);
        if (source && !creep.pos.isNearTo(source)) {
            creep.moveTo(source, { 
                visualizePathStyle: { stroke: '#ffaa00' },
                maxOps: 500
            });
        }
        
        return false;
    },
    
    /**
     * 在出生点等待
     * @param {Creep} creep - 采集者对象
     */
    waitAtSpawn: function(creep) {
        const spawns = creep.room.find(FIND_MY_SPAWNS);
        if (spawns.length > 0) {
            const spawn = spawns[0];
            if (!creep.pos.isNearTo(spawn)) {
                creep.moveTo(spawn, { 
                    visualizePathStyle: { stroke: '#ffaa00' },
                    maxOps: 500
                });
            }
        }
    },
    
    /**
     * 获取当前矿点
     * @param {Creep} creep - 采集者对象
     * @returns {Source|null} 分配的矿点
     */
    getAssignedSource: function(creep) {
        if (!creep.memory.assignedSourceId) return null;
        return Game.getObjectById(creep.memory.assignedSourceId);
    },
    
    /**
     * 获取分配的容器列表
     * @param {Creep} creep - 采集者对象
     * @returns {Array} 容器对象数组
     */
    getAssignedContainers: function(creep) {
        if (!creep.memory.assignedContainerIds || !Array.isArray(creep.memory.assignedContainerIds)) {
            return [];
        }
        
        const containers = [];
        for (const containerId of creep.memory.assignedContainerIds) {
            const container = Game.getObjectById(containerId);
            if (container) {
                containers.push(container);
            }
        }
        
        return containers;
    }
};