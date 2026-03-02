// ???????????????????

const logger = require('./system.logger');
const logisticsManager = require('./managers.logistics');

class Harvester {
    // ???§Ó???????
    static run(creep) {
        try {
            // ????????
            if (creep.memory.working === undefined) {
                creep.memory.working = true; // ??????????????
            }
            
            // ??????
            if (!creep.memory.targetSource) {
                const room = creep.room;
                logisticsManager.assignSourceToHarvester(room, creep);
            }
            
            // ?????§Ù????????????????????
            if (!creep.memory.targetSource) {
                const sources = creep.room.find(FIND_SOURCES);
                if (sources.length > 0) {
                    const closestSource = creep.pos.findClosestByPath(sources);
                    if (closestSource) {
                        creep.memory.targetSource = closestSource.id;
                    }
                }
            }
            
            // ??§Û???
            if (creep.memory.working) {
                this._harvest(creep);
            } else {
                this._transfer(creep);
            }
        } catch (error) {
            logger.error(`Harvester ${creep.name} error: ${error}`, creep.room.name);
        }
    }
    
    // ??????
    static _harvest(creep) {
        const source = Game.getObjectById(creep.memory.targetSource);
        
        if (source) {
            const result = creep.harvest(source);
            
            switch (result) {
                case OK:
                    // ????????????
                    if (creep.store.getFreeCapacity() === 0) {
                        creep.memory.working = false;
                    }
                    break;
                case ERR_NOT_IN_RANGE:
                    // ???¡¤??????
                    const path = require('./utils.logistics').getCachedPath(creep.pos, source.pos);
                    if (path) {
                        creep.moveByPath(path);
                    } else {
                        const newPath = creep.pos.findPathTo(source, { visualizePathStyle: { stroke: '#ffaa00' } });
                        require('./utils.logistics').cachePath(creep.pos, source.pos, newPath);
                        creep.moveByPath(newPath);
                    }
                    break;
                case ERR_NOT_ENOUGH_RESOURCES:
                    // ????????????
                    creep.memory.working = false;
                    // ??????????????????????
                    if (!creep.memory.sourceCooldown) {
                        creep.memory.sourceCooldown = Game.time + 50;
                    }
                    break;
                default:
                    logger.warn(`Harvester ${creep.name} harvest error: ${result}`, creep.room.name);
                    break;
            }
        } else {
            // ???????????¡¤???
            delete creep.memory.targetSource;
            delete creep.memory.targetContainer;
            creep.memory.working = false;
        }
    }
    
    // ????????container
    static _transfer(creep) {
        // ??????container
        let targetContainer = null;
        
        if (creep.memory.targetContainer) {
            targetContainer = Game.getObjectById(creep.memory.targetContainer);
        }
        
        // ?????????container???????????container
        if (!targetContainer) {
            const source = Game.getObjectById(creep.memory.targetSource);
            if (source) {
                const containers = creep.room.find(FIND_STRUCTURES, {
                    filter: structure => {
                        return structure.structureType === STRUCTURE_CONTAINER && 
                               structure.pos.inRangeTo(source.pos, 1);
                    }
                });
                
                if (containers.length > 0) {
                    targetContainer = containers[0];
                    creep.memory.targetContainer = targetContainer.id;
                }
            }
        }
        
        // ??????container??????????????container??storage
        if (!targetContainer) {
            const structures = creep.room.find(FIND_STRUCTURES, {
                filter: structure => {
                    return (structure.structureType === STRUCTURE_CONTAINER || 
                            structure.structureType === STRUCTURE_STORAGE) &&
                           structure.store.getFreeCapacity() > 0;
                }
            });
            
            if (structures.length > 0) {
                targetContainer = creep.pos.findClosestByPath(structures);
            }
        }
        
        // ??????
        if (targetContainer) {
            const result = creep.transfer(targetContainer, RESOURCE_ENERGY);
            
            switch (result) {
                case OK:
                    if (creep.store.getUsedCapacity() === 0) {
                        creep.memory.working = true;
                    }
                    break;
                case ERR_NOT_IN_RANGE:
                    creep.moveTo(targetContainer, { visualizePathStyle: { stroke: '#ffffff' } });
                    break;
                case ERR_FULL:
                    // container??????????????
                    logger.warn(`Container ${targetContainer.id} is full`, creep.room.name);
                    break;
                default:
                    logger.warn(`Harvester ${creep.name} transfer error: ${result}`, creep.room.name);
                    break;
            }
        } else {
            // ??§á????›¥???????????container
            const source = Game.getObjectById(creep.memory.targetSource);
            if (source) {
                const constructionSites = creep.room.find(FIND_CONSTRUCTION_SITES, {
                    filter: site => {
                        return site.structureType === STRUCTURE_CONTAINER && 
                               site.pos.inRangeTo(source.pos, 1);
                    }
                });
                
                if (constructionSites.length === 0) {
                    const pos = source.pos.findInRange(FIND_EMPTY_CREEP_SPAWNS, 1)[0] || source.pos;
                    creep.room.createConstructionSite(pos, STRUCTURE_CONTAINER);
                }
            }
        }
    }
    
    // ????????????????spawn
    static _transferToSpawn(creep) {
        // ?????????????????
        if (creep.store.getUsedCapacity() === 0) {
            creep.memory.working = true;
            return;
        }
        
        // ???spawn
        const spawns = creep.room.find(FIND_MY_SPAWNS);
        if (spawns.length > 0) {
            const spawn = spawns[0];
            const result = creep.transfer(spawn, RESOURCE_ENERGY);
            
            switch (result) {
                case OK:
                    if (creep.store.getUsedCapacity() === 0) {
                        creep.memory.working = true;
                    }
                    break;
                case ERR_NOT_IN_RANGE:
                    creep.moveTo(spawn, { visualizePathStyle: { stroke: '#ffffff' } });
                    break;
                case ERR_FULL:
                    // spawn??????????????????
                    const extensions = creep.room.find(FIND_MY_STRUCTURES, {
                        filter: structure => {
                            return structure.structureType === STRUCTURE_EXTENSION &&
                                   structure.energy < structure.energyCapacity;
                        }
                    });
                    
                    if (extensions.length > 0) {
                        const extension = extensions[0];
                        const extResult = creep.transfer(extension, RESOURCE_ENERGY);
                        if (extResult === OK) {
                            if (creep.store.getUsedCapacity() === 0) {
                                creep.memory.working = true;
                            }
                        } else if (extResult === ERR_NOT_IN_RANGE) {
                            creep.moveTo(extension);
                        }
                    }
                    break;
                default:
                    logger.warn(`Harvester ${creep.name} transfer to spawn error: ${result}`, creep.room.name);
                    // ?????????????????????????¨´?????
                    if (creep.store.getUsedCapacity() === 0) {
                        creep.memory.working = true;
                    }
                    break;
            }
        }
    }
    
    // ??????????
    static getConfig() {
        return {
            role: 'harvester',
            bodyParts: [WORK, CARRY, MOVE],
            maxParts: 5,
            minCount: 2,
            priority: 1,
        };
    }
}

module.exports = Harvester;