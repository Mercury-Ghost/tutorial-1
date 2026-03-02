// 供给者角色，专注于资源供应

const logger = require('./system.logger');
const logisticsManager = require('./managers.logistics');

class Supplier {
    // 运行供给者逻辑
    static run(creep) {
        try {
            // 初始化内存
            if (creep.memory.working === undefined) {
                creep.memory.working = false; // 供给者初始状态为不工作（先获取能量）
            }
            
            // 分配中央存储
            if (!creep.memory.centralStorage) {
                const room = creep.room;
                logisticsManager.assignTaskToSupplier(room, creep);
            }
            
            // 执行工作
            if (creep.memory.working) {
                this._supplyStructures(creep);
            } else {
                this._pickupFromCentral(creep);
            }
        } catch (error) {
            logger.error(`Supplier ${creep.name} error: ${error}`, creep.room.name);
        }
    }
    
    // 从中央存储拾取能量
    static _pickupFromCentral(creep) {
        // 检查是否已经满载
        if (creep.store.getFreeCapacity() === 0) {
            creep.memory.working = true;
            return;
        }
        
        const centralStorage = Game.getObjectById(creep.memory.centralStorage);
        
        if (centralStorage) {
            // 从中央存储中取能量
            const energy = centralStorage.store.getUsedCapacity(RESOURCE_ENERGY);
            
            if (energy > 0) {
                const result = creep.withdraw(centralStorage, RESOURCE_ENERGY);
                
                switch (result) {
                    case OK:
                        if (creep.store.getFreeCapacity() === 0) {
                            creep.memory.working = true;
                        }
                        break;
                    case ERR_NOT_IN_RANGE:
                        creep.moveTo(centralStorage, { visualizePathStyle: { stroke: '#ffaa00' } });
                        break;
                    case ERR_NOT_ENOUGH_RESOURCES:
                        // 能量不足，等待转运者
                        break;
                    default:
                        logger.warn(`Supplier ${creep.name} withdraw error: ${result}`, creep.room.name);
                        // 检查是否已经满载
                        if (creep.store.getFreeCapacity() === 0) {
                            creep.memory.working = true;
                        }
                        break;
                }
            }
        } else {
            // 中央存储不存在，重新分配
            delete creep.memory.centralStorage;
            delete creep.memory.targetStructures;
            creep.memory.working = false;
        }
    }
    
    // 向建筑供应能量
    static _supplyStructures(creep) {
        // 检查是否已经没有能量
        if (creep.store.getUsedCapacity() === 0) {
            creep.memory.working = false;
            return;
        }
        
        // 查找需要能量的建筑
        let targetStructures = [];
        
        if (creep.memory.targetStructures) {
            targetStructures = creep.memory.targetStructures.map(id => Game.getObjectById(id)).filter(Boolean);
        }
        
        // 如果没有指定目标，重新查找
        if (targetStructures.length === 0) {
            const room = creep.room;
            const structures = logisticsManager.findStructuresNeedingEnergy(room);
            targetStructures = structures;
        }
        
        // 向建筑供应能量
        if (targetStructures.length > 0) {
            const target = targetStructures[0];
            
            if (target) {
                const result = creep.transfer(target, RESOURCE_ENERGY);
                
                switch (result) {
                    case OK:
                        if (creep.store.getUsedCapacity() === 0) {
                            creep.memory.working = false;
                        }
                        break;
                    case ERR_NOT_IN_RANGE:
                        creep.moveTo(target, { visualizePathStyle: { stroke: '#ffffff' } });
                        break;
                    case ERR_FULL:
                        // 建筑已满，从目标列表中移除
                        const index = targetStructures.indexOf(target);
                        if (index > -1) {
                            targetStructures.splice(index, 1);
                        }
                        break;
                    default:
                        logger.warn(`Supplier ${creep.name} transfer error: ${result}`, creep.room.name);
                        // 检查是否已经没有能量
                        if (creep.store.getUsedCapacity() === 0) {
                            creep.memory.working = false;
                        }
                        break;
                }
            }
        }
    }
    
    // 获取角色配置
    static getConfig() {
        return {
            role: 'supplier',
            bodyParts: [CARRY, MOVE],
            maxParts: 8,
            minCount: 1,
            priority: 2,
        };
    }
}

module.exports = Supplier;