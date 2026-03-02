// ????????????????????

const logger = require('./system.logger');
const logisticsManager = require('./managers.logistics');

class Carrier {
    // ????????????
    static run(creep) {
        try {
            // ????????
            if (creep.memory.working === undefined) {
                creep.memory.working = false; // ???????????????????????????
            }
            
            // ??????????¡¤
            if (!creep.memory.routeId) {
                const room = creep.room;
                logisticsManager.assignRouteToCarrier(room, creep);
            }
            
            // ??§Û???
            if (creep.memory.working) {
                this._transferToCentral(creep);
            } else {
                this._pickupFromSource(creep);
            }
        } catch (error) {
            logger.error(`Carrier ${creep.name} error: ${error}`, creep.room.name);
        }
    }
    
    // ????container?????
    static _pickupFromSource(creep) {
        // ?????????????
        if (creep.store.getFreeCapacity() === 0) {
            creep.memory.working = true;
            return;
        }
        
        if (!creep.memory.route) {
            return;
        }
        
        const route = creep.memory.route;
        const fromStructure = Game.getObjectById(route.from.id);
        
        if (fromStructure) {
            // ????????
            if (fromStructure.structureType === STRUCTURE_CONTAINER) {
                // ??container??????
                const energy = fromStructure.store.getUsedCapacity(RESOURCE_ENERGY);
                
                if (energy > 0) {
                    const result = creep.withdraw(fromStructure, RESOURCE_ENERGY);
                    
                    switch (result) {
                        case OK:
                            if (creep.store.getFreeCapacity() === 0) {
                                creep.memory.working = true;
                            }
                            break;
                        case ERR_NOT_IN_RANGE:
                            creep.moveTo(fromStructure, { visualizePathStyle: { stroke: '#ffaa00' } });
                            break;
                        case ERR_NOT_ENOUGH_RESOURCES:
                            // ???????????????
                            break;
                        default:
                            logger.warn(`Carrier ${creep.name} withdraw error: ${result}`, creep.room.name);
                            // ?????????????
                            if (creep.store.getFreeCapacity() === 0) {
                                creep.memory.working = true;
                            }
                            break;
                    }
                }
            }
        } else {
            // ??????????????¡¤?????¡¤
            delete creep.memory.routeId;
            delete creep.memory.route;
            creep.memory.working = false;
        }
    }
    
    // ????????????›¥
    static _transferToCentral(creep) {
        // ????????????????
        if (creep.store.getUsedCapacity() === 0) {
            creep.memory.working = false;
            return;
        }
        
        if (!creep.memory.route) {
            return;
        }
        
        const route = creep.memory.route;
        const toStructure = Game.getObjectById(route.to.id);
        
        if (toStructure) {
            // ????????
            if (toStructure.structureType === STRUCTURE_STORAGE || 
                toStructure.structureType === STRUCTURE_CONTAINER) {
                
                // ??????
                const result = creep.transfer(toStructure, RESOURCE_ENERGY);
                
                switch (result) {
                    case OK:
                        if (creep.store.getUsedCapacity() === 0) {
                            creep.memory.working = false;
                        }
                        break;
                    case ERR_NOT_IN_RANGE:
                        creep.moveTo(toStructure, { visualizePathStyle: { stroke: '#ffffff' } });
                        break;
                    case ERR_FULL:
                        // ????›¥?????????????
                        logger.warn(`Central storage ${toStructure.id} is full`, creep.room.name);
                        break;
                    default:
                        logger.warn(`Carrier ${creep.name} transfer error: ${result}`, creep.room.name);
                        // ????????????????
                        if (creep.store.getUsedCapacity() === 0) {
                            creep.memory.working = false;
                        }
                        break;
                }
            }
        } else {
            // ??????????????¡¤?????¡¤
            delete creep.memory.routeId;
            delete creep.memory.route;
            creep.memory.working = false;
        }
    }
    
    // ??????????
    static getConfig() {
        return {
            role: 'carrier',
            bodyParts: [CARRY, MOVE],
            maxParts: 10,
            minCount: 1,
            priority: 2,
        };
    }
}

module.exports = Carrier;