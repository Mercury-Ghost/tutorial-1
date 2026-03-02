// 查找工具模块，提供各种查找功能

const config = require('./config.index');
const logger = require('./system.logger');
const roomUtils = require('./utils.room');

class FindUtils {
    // 查找最近的能量源
    static findClosestSource(creep) {
        return creep.pos.findClosestByPath(FIND_SOURCES);
    }
    
    // 查找最近的矿物
    static findClosestMineral(creep) {
        return creep.pos.findClosestByPath(FIND_MINERALS);
    }
    
    // 查找最近的敌人
    static findClosestHostile(creep) {
        return creep.pos.findClosestByPath(FIND_HOSTILE_CREEPS);
    }
    
    // 查找最近的建造站点
    static findClosestConstructionSite(creep) {
        return creep.pos.findClosestByPath(FIND_CONSTRUCTION_SITES);
    }
    
    // 查找最近的损坏建筑
    static findClosestDamagedStructure(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return structure.hits < structure.hitsMax &&
                       structure.structureType !== STRUCTURE_WALL &&
                       structure.structureType !== STRUCTURE_RAMPART;
            }
        });
    }
    
    // 查找最近的损坏墙或壁垒
    static findClosestDamagedWall(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_WALL || 
                        structure.structureType === STRUCTURE_RAMPART) &&
                       structure.hits < structure.hitsMax;
            }
        });
    }
    
    // 查找最近的存储结构
    static findClosestStorage(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_STORAGE;
            }
        });
    }
    
    // 查找最近的容器
    static findClosestContainer(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_CONTAINER;
            }
        });
    }
    
    // 查找最近的能量容器
    static findClosestEnergyContainer(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_CONTAINER || 
                        structure.structureType === STRUCTURE_STORAGE) &&
                       structure.store.getUsedCapacity(RESOURCE_ENERGY) > 0;
            }
        });
    }
    
    // 查找最近的空容器
    static findClosestEmptyContainer(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_CONTAINER || 
                        structure.structureType === STRUCTURE_STORAGE) &&
                       structure.store.getFreeCapacity() > 0;
            }
        });
    }
    
    // 查找最近的spawn
    static findClosestSpawn(creep) {
        return creep.pos.findClosestByPath(FIND_MY_SPAWNS);
    }
    
    // 查找最近的extension
    static findClosestExtension(creep) {
        return creep.pos.findClosestByPath(FIND_MY_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_EXTENSION &&
                       structure.energy < structure.energyCapacity;
            }
        });
    }
    
    // 查找最近的tower
    static findClosestTower(creep) {
        return creep.pos.findClosestByPath(FIND_MY_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_TOWER;
            }
        });
    }
    
    // 查找最近的需要能量的tower
    static findClosestTowerNeedingEnergy(creep) {
        return creep.pos.findClosestByPath(FIND_MY_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_TOWER &&
                       structure.energy < structure.energyCapacity * 0.5;
            }
        });
    }
    
    // 查找最近的link
    static findClosestLink(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_LINK;
            }
        });
    }
    
    // 查找最近的控制器
    static findClosestController(creep) {
        return creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_CONTROLLER &&
                       structure.my;
            }
        });
    }
    
    // 查找最近的掉落能量
    static findClosestDroppedEnergy(creep) {
        return creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
            filter: resource => {
                return resource.resourceType === RESOURCE_ENERGY &&
                       resource.amount > 50;
            }
        });
    }
    
    // 查找最近的需要能量的建筑
    static findClosestStructureNeedingEnergy(creep) {
        return creep.pos.findClosestByPath(FIND_MY_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_SPAWN || 
                        structure.structureType === STRUCTURE_EXTENSION || 
                        structure.structureType === STRUCTURE_TOWER || 
                        structure.structureType === STRUCTURE_LINK) &&
                       structure.energy < structure.energyCapacity;
            }
        });
    }
    
    // 查找最远的能量源
    static findFarthestSource(creep) {
        const sources = creep.room.find(FIND_SOURCES);
        if (sources.length === 0) return null;
        
        let farthestSource = sources[0];
        let maxDistance = creep.pos.getRangeTo(farthestSource);
        
        sources.forEach(source => {
            const distance = creep.pos.getRangeTo(source);
            if (distance > maxDistance) {
                maxDistance = distance;
                farthestSource = source;
            }
        });
        
        return farthestSource;
    }
    
    // 查找能量最多的容器
    static findContainerWithMostEnergy(room) {
        const containers = room.find(FIND_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_CONTAINER || 
                        structure.structureType === STRUCTURE_STORAGE) &&
                       structure.store.getUsedCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (containers.length === 0) return null;
        
        let bestContainer = containers[0];
        let maxEnergy = bestContainer.store.getUsedCapacity(RESOURCE_ENERGY);
        
        containers.forEach(container => {
            const energy = container.store.getUsedCapacity(RESOURCE_ENERGY);
            if (energy > maxEnergy) {
                maxEnergy = energy;
                bestContainer = container;
            }
        });
        
        return bestContainer;
    }
    
    // 查找容量最大的空容器
    static findEmptyContainerWithMostCapacity(room) {
        const containers = room.find(FIND_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_CONTAINER || 
                        structure.structureType === STRUCTURE_STORAGE) &&
                       structure.store.getFreeCapacity() > 0;
            }
        });
        
        if (containers.length === 0) return null;
        
        let bestContainer = containers[0];
        let maxCapacity = bestContainer.store.getFreeCapacity();
        
        containers.forEach(container => {
            const capacity = container.store.getFreeCapacity();
            if (capacity > maxCapacity) {
                maxCapacity = capacity;
                bestContainer = container;
            }
        });
        
        return bestContainer;
    }
    
    // 查找最合适的建造位置
    static findBestBuildLocation(room, structureType) {
        const center = room.controller ? room.controller.pos : new RoomPosition(25, 25, room.name);
        
        // 根据结构类型选择合适的位置
        switch (structureType) {
            case STRUCTURE_EXTENSION:
                // 靠近spawn
                const spawns = room.find(FIND_MY_SPAWNS);
                if (spawns.length > 0) {
                    const spawn = spawns[0];
                    return this._findBuildLocationNear(spawn.pos, 3, 5, room, structureType);
                }
                break;
                
            case STRUCTURE_TOWER:
                // 靠近中心
                return this._findBuildLocationNear(center, 5, 10, room, structureType);
                break;
                
            case STRUCTURE_CONTAINER:
                // 靠近能量源
                const sources = room.find(FIND_SOURCES);
                if (sources.length > 0) {
                    const source = sources[0];
                    return this._findBuildLocationNear(source.pos, 1, 1, room, structureType);
                }
                break;
                
            case STRUCTURE_STORAGE:
                // 靠近中心
                return this._findBuildLocationNear(center, 2, 5, room, structureType);
                break;
                
            case STRUCTURE_LINK:
                // 靠近能量源或中心
                const sourcesLink = room.find(FIND_SOURCES);
                if (sourcesLink.length > 0) {
                    const source = sourcesLink[0];
                    return this._findBuildLocationNear(source.pos, 2, 2, room, structureType);
                }
                break;
                
            case STRUCTURE_ROAD:
                // 已经在路径规划中处理
                return null;
                break;
        }
        
        // 默认靠近中心
        return this._findBuildLocationNear(center, 3, 10, room, structureType);
    }
    
    // 在指定位置附近查找建造位置
    static _findBuildLocationNear(center, minRange, maxRange, room, structureType) {
        for (let x = center.x - maxRange; x <= center.x + maxRange; x++) {
            for (let y = center.y - maxRange; y <= center.y + maxRange; y++) {
                const pos = new RoomPosition(x, y, room.name);
                const distance = center.getRangeTo(pos);
                
                if (distance >= minRange && distance <= maxRange && this._canBuildAt(pos, room, structureType)) {
                    return pos;
                }
            }
        }
        
        return null;
    }
    
    // 检查位置是否可以建造
    static _canBuildAt(pos, room, structureType) {
        // 检查位置是否有效
        if (!pos || !roomUtils.isValidPosition(pos)) {
            return false;
        }
        
        // 检查是否有障碍物
        const look = room.lookAt(pos);
        
        for (const item of look) {
            if (item.type === 'terrain' && item.terrain === 'wall') {
                return false;
            }
            
            if (item.type === 'structure' && 
                item.structure.structureType !== STRUCTURE_ROAD &&
                item.structure.structureType !== STRUCTURE_CONTAINER) {
                return false;
            }
            
            if (item.type === 'constructionSite') {
                return false;
            }
        }
        
        return true;
    }
}

module.exports = FindUtils;