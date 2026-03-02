// 远程运输工角色逻辑，用于将远程房间的资源运回主房间

const config = require('./config.index');
const logger = require('./system.logger');

module.exports = {
    run: function(creep) {
        const targetRoom = creep.memory.targetRoom;
        const fromRoom = creep.memory.fromRoom;
        
        if (!targetRoom || !fromRoom) {
            logger.error(`Remote transporter ${creep.name} has no target or from room`, creep.room.name);
            return;
        }
        
        // 检查是否在目标房间
        if (creep.room.name !== targetRoom) {
            // 前往目标房间
            logger.debug(`Remote transporter ${creep.name} moving to ${targetRoom}`, creep.room.name);
            const exitDir = creep.room.findExitTo(targetRoom);
            if (exitDir !== ERR_NO_EXIT) {
                const exitPos = creep.pos.findClosestByRange(exitDir);
                creep.moveTo(exitPos);
            } else {
                logger.error(`Remote transporter ${creep.name} cannot find exit to ${targetRoom}`, creep.room.name);
            }
        } else if (creep.carry.energy < creep.carryCapacity) {
            // 在目标房间，收集能量
            const sources = creep.room.find(FIND_SOURCES);
            const droppedEnergy = creep.room.find(FIND_DROPPED_RESOURCES, { filter: { resourceType: RESOURCE_ENERGY } });
            const containers = creep.room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
            
            let target = null;
            
            // 优先收集掉落的能量
            if (droppedEnergy.length > 0) {
                target = creep.pos.findClosestByRange(droppedEnergy);
            } 
            // 然后从容器中获取
            else if (containers.length > 0) {
                const containerWithEnergy = containers.find(container => container.store[RESOURCE_ENERGY] > 0);
                if (containerWithEnergy) {
                    target = containerWithEnergy;
                }
            }
            
            if (target) {
                if (target.resourceType === RESOURCE_ENERGY) {
                    // 拾取掉落的能量
                    if (creep.pickup(target) === ERR_NOT_IN_RANGE) {
                        creep.moveTo(target);
                    }
                } else {
                    // 从容器中获取能量
                    if (creep.withdraw(target, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE) {
                        creep.moveTo(target);
                    }
                }
            } else {
                // 没有能量可收集，等待
                logger.debug(`Remote transporter ${creep.name} waiting for energy in ${targetRoom}`, creep.room.name);
            }
        } else {
            // 能量已满，返回原房间
            if (creep.room.name !== fromRoom) {
                logger.debug(`Remote transporter ${creep.name} returning to ${fromRoom} with energy`, creep.room.name);
                const exitDir = creep.room.findExitTo(fromRoom);
                if (exitDir !== ERR_NO_EXIT) {
                    const exitPos = creep.pos.findClosestByRange(exitDir);
                    creep.moveTo(exitPos);
                } else {
                    logger.error(`Remote transporter ${creep.name} cannot find exit to ${fromRoom}`, creep.room.name);
                }
            } else {
                // 在原房间，存储能量
                const storage = creep.room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } })[0];
                const spawns = creep.room.find(FIND_MY_SPAWNS);
                const extensions = creep.room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } });
                
                let target = null;
                
                // 优先存储到存储结构
                if (storage) {
                    target = storage;
                }
                // 然后存储到孵化场
                else if (spawns.length > 0) {
                    target = spawns[0];
                }
                // 最后存储到扩展
                else if (extensions.length > 0) {
                    const extensionWithSpace = extensions.find(ext => ext.energy < ext.energyCapacity);
                    if (extensionWithSpace) {
                        target = extensionWithSpace;
                    }
                }
                
                if (target) {
                    if (creep.transfer(target, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE) {
                        creep.moveTo(target);
                    }
                } else {
                    // 没有存储结构，等待
                    logger.debug(`Remote transporter ${creep.name} waiting for storage in ${fromRoom}`, creep.room.name);
                }
            }
        }
    }
};