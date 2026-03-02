// ????????????????????

const logger = require('./system.logger');
const logisticsManager = require('./managers.logistics');

class Builder {
    // ???§ß????????
    static run(creep) {
        try {
            // ????????
            if (creep.memory.working === undefined) {
                creep.memory.working = false; // ????????????????????????????????
            }
            
            // ????????›¥
            if (!creep.memory.centralStorage) {
                const room = creep.room;
                const logisticsInfo = logisticsManager.getRoomLogisticsInfo(room);
                if (logisticsInfo.centralStorage) {
                    creep.memory.centralStorage = logisticsInfo.centralStorage.id;
                }
            }
            
            // ??§Û???
            if (creep.memory.working) {
                this._build(creep);
            } else {
                this._pickupFromCentral(creep);
            }
        } catch (error) {
            logger.error(`Builder ${creep.name} error: ${error}`, creep.room.name);
        }
    }
    
    // ??????›¥??????
    static _pickupFromCentral(creep) {
        const centralStorage = Game.getObjectById(creep.memory.centralStorage);
        
        if (centralStorage) {
            // ??????›¥???????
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
                        // ????????????????
                        break;
                    default:
                        logger.warn(`Builder ${creep.name} withdraw error: ${result}`, creep.room.name);
                        break;
                }
            }
        } else {
            // ????›¥???????????????????›¥
            const structures = creep.room.find(FIND_STRUCTURES, {
                filter: structure => {
                    return (structure.structureType === STRUCTURE_STORAGE || 
                            structure.structureType === STRUCTURE_CONTAINER) &&
                           structure.store.getUsedCapacity(RESOURCE_ENERGY) > 0;
                }
            });
            
            if (structures.length > 0) {
                const target = creep.pos.findClosestByPath(structures);
                if (target) {
                    const result = creep.withdraw(target, RESOURCE_ENERGY);
                    
                    switch (result) {
                        case OK:
                            if (creep.store.getFreeCapacity() === 0) {
                                creep.memory.working = true;
                            }
                            break;
                        case ERR_NOT_IN_RANGE:
                            creep.moveTo(target, { visualizePathStyle: { stroke: '#ffaa00' } });
                            break;
                        default:
                            break;
                    }
                }
            }
        }
    }
    
    // ????????????????????
    static _harvestForBuild(creep) {
        // ???????????????
        if (creep.store.getFreeCapacity() === 0) {
            creep.memory.working = true;
            return;
        }
        
        // ?????
        let source = null;
        
        if (creep.memory.targetSource) {
            source = Game.getObjectById(creep.memory.targetSource);
        }
        
        if (!source) {
            const sources = creep.room.find(FIND_SOURCES);
            if (sources.length > 0) {
                const closestSource = creep.pos.findClosestByPath(sources);
                if (closestSource) {
                    source = closestSource;
                    creep.memory.targetSource = source.id;
                }
            }
        }
        
        if (source) {
            const result = creep.harvest(source);
            
            switch (result) {
                case OK:
                    if (creep.store.getFreeCapacity() === 0) {
                        creep.memory.working = true;
                    }
                    break;
                case ERR_NOT_IN_RANGE:
                    creep.moveTo(source, { visualizePathStyle: { stroke: '#ffaa00' } });
                    break;
                case ERR_NOT_ENOUGH_RESOURCES:
                    // ????????????
                    if (!creep.memory.sourceCooldown) {
                        creep.memory.sourceCooldown = Game.time + 50;
                    }
                    break;
                default:
                    logger.warn(`Builder ${creep.name} harvest error: ${result}`, creep.room.name);
                    // ???????§á???????????????
                    if (creep.store.getFreeCapacity() === 0) {
                        creep.memory.working = true;
                    }
                    break;
            }
        }
    }
    
    // ??????
    static _build(creep) {
        // ????????????
        if (creep.store.getUsedCapacity() === 0) {
            creep.memory.working = false;
            return;
        }
        
        // ??????????
        const constructionSites = creep.room.find(FIND_CONSTRUCTION_SITES);
        
        if (constructionSites.length > 0) {
            // ???????????extension > spawn > other??
            constructionSites.sort((a, b) => {
                const priority = {
                    [STRUCTURE_EXTENSION]: 1,
                    [STRUCTURE_SPAWN]: 2,
                    [STRUCTURE_TOWER]: 3,
                    [STRUCTURE_CONTAINER]: 4,
                    [STRUCTURE_ROAD]: 5,
                    [STRUCTURE_LINK]: 6,
                    [STRUCTURE_STORAGE]: 7,
                    [STRUCTURE_TERMINAL]: 8,
                    [STRUCTURE_LAB]: 9,
                    [STRUCTURE_EXTRACTOR]: 10,
                    [STRUCTURE_NUKER]: 11,
                };
                
                return (priority[a.structureType] || 999) - (priority[b.structureType] || 999);
            });
            
            const target = constructionSites[0];
            
            if (target) {
                const result = creep.build(target);
                
                switch (result) {
                    case OK:
                        if (creep.store.getUsedCapacity() === 0) {
                            creep.memory.working = false;
                        }
                        break;
                    case ERR_NOT_IN_RANGE:
                        creep.moveTo(target, { visualizePathStyle: { stroke: '#ffffff' } });
                        break;
                    case ERR_INVALID_TARGET:
                        logger.warn(`Builder ${creep.name} invalid construction target`, creep.room.name);
                        break;
                    case ERR_NOT_ENOUGH_RESOURCES:
                        creep.memory.working = false;
                        break;
                    default:
                        logger.warn(`Builder ${creep.name} build error: ${result}`, creep.room.name);
                        // ?????????????????????????¨´?????
                        if (creep.store.getUsedCapacity() === 0) {
                            creep.memory.working = false;
                        }
                        break;
                }
            }
        } else {
            // ??§ß????????????????????
            this._upgradeController(creep);
        }
    }
    
    // ??????????????
    static _upgradeController(creep) {
        // ????????????
        if (creep.store.getUsedCapacity() === 0) {
            creep.memory.working = false;
            return;
        }
        
        const controller = creep.room.controller;
        
        if (controller) {
            const result = creep.upgradeController(controller);
            
            switch (result) {
                case OK:
                    if (creep.store.getUsedCapacity() === 0) {
                        creep.memory.working = false;
                    }
                    break;
                case ERR_NOT_IN_RANGE:
                    creep.moveTo(controller, { visualizePathStyle: { stroke: '#ffffff' } });
                    break;
                default:
                    logger.warn(`Builder ${creep.name} upgrade error: ${result}`, creep.room.name);
                    // ?????????????????????????¨´?????
                    if (creep.store.getUsedCapacity() === 0) {
                        creep.memory.working = false;
                    }
                    break;
            }
        }
    }
    
    // ??????????
    static getConfig() {
        return {
            role: 'builder',
            bodyParts: [WORK, CARRY, MOVE],
            maxParts: 6,
            minCount: 1,
            priority: 4,
        };
    }
}

module.exports = Builder;