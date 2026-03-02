// 房间相关工具模块

const config = require('./config.index');
const logger = require('./system.logger');

class RoomUtils {
    // 获取房间控制器等级
    static getControllerLevel(room) {
        return room.controller ? room.controller.level : 0;
    }
    
    // 获取房间能量容量
    static getEnergyCapacity(room) {
        return room.energyCapacityAvailable;
    }
    
    // 获取房间当前能量
    static getEnergyAvailable(room) {
        return room.energyAvailable;
    }
    
    // 获取房间能量百分比
    static getEnergyPercentage(room) {
        const capacity = this.getEnergyCapacity(room);
        if (capacity === 0) return 0;
        return (this.getEnergyAvailable(room) / capacity) * 100;
    }
    
    // 检查房间是否有控制器
    static hasController(room) {
        return room.controller !== undefined;
    }
    
    // 检查房间控制器是否升级中
    static isControllerUpgrading(room) {
        return room.controller ? room.controller.upgradeBlocked > 0 : false;
    }
    
    // 获取房间控制器升级时间
    static getControllerUpgradeBlocked(room) {
        return room.controller ? room.controller.upgradeBlocked : 0;
    }
    
    // 获取房间控制器降级时间
    static getControllerTicksToDowngrade(room) {
        return room.controller ? room.controller.ticksToDowngrade : 0;
    }
    
    // 检查房间是否有存储
    static hasStorage(room) {
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        return storages.length > 0;
    }
    
    // 获取房间存储
    static getStorage(room) {
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        return storages[0] || null;
    }
    
    // 获取房间存储能量
    static getStorageEnergy(room) {
        const storage = this.getStorage(room);
        return storage ? storage.store.getUsedCapacity(RESOURCE_ENERGY) : 0;
    }
    
    // 检查房间是否有终端
    static hasTerminal(room) {
        const terminals = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_TERMINAL } });
        return terminals.length > 0;
    }
    
    // 获取房间终端
    static getTerminal(room) {
        const terminals = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_TERMINAL } });
        return terminals[0] || null;
    }
    
    // 检查房间是否有塔
    static hasTowers(room) {
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        return towers.length > 0;
    }
    
    // 获取房间塔
    static getTowers(room) {
        return room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
    }
    
    // 检查房间是否有孵化场
    static hasSpawns(room) {
        const spawns = room.find(FIND_MY_SPAWNS);
        return spawns.length > 0;
    }
    
    // 获取房间孵化场
    static getSpawns(room) {
        return room.find(FIND_MY_SPAWNS);
    }
    
    // 获取房间第一个孵化场
    static getFirstSpawn(room) {
        const spawns = this.getSpawns(room);
        return spawns[0] || null;
    }
    
    // 获取房间能量源
    static getSources(room) {
        return room.find(FIND_SOURCES);
    }
    
    // 获取房间矿物
    static getMinerals(room) {
        return room.find(FIND_MINERALS);
    }
    
    // 获取房间敌人
    static getHostiles(room) {
        return room.find(FIND_HOSTILE_CREEPS);
    }
    
    // 检查房间是否有敌人
    static hasHostiles(room) {
        return this.getHostiles(room).length > 0;
    }
    
    // 获取房间建造站点
    static getConstructionSites(room) {
        return room.find(FIND_CONSTRUCTION_SITES);
    }
    
    // 检查房间是否有建造站点
    static hasConstructionSites(room) {
        return this.getConstructionSites(room).length > 0;
    }
    
    // 获取房间损坏的建筑
    static getDamagedStructures(room) {
        return room.find(FIND_STRUCTURES, {
            filter: structure => {
                return structure.hits < structure.hitsMax &&
                       structure.structureType !== STRUCTURE_WALL &&
                       structure.structureType !== STRUCTURE_RAMPART;
            }
        });
    }
    
    // 获取房间损坏的墙和壁垒
    static getDamagedWalls(room) {
        return room.find(FIND_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_WALL || 
                        structure.structureType === STRUCTURE_RAMPART) &&
                       structure.hits < structure.hitsMax;
            }
        });
    }
    
    // 获取房间单位
    static getCreeps(room) {
        return room.find(FIND_MY_CREEPS);
    }
    
    // 按角色获取房间单位
    static getCreepsByRole(room, role) {
        return room.find(FIND_MY_CREEPS, {
            filter: creep => creep.memory.role === role
        });
    }
    
    // 获取房间角色数量
    static getRoleCount(room, role) {
        return this.getCreepsByRole(room, role).length;
    }
    
    // 获取房间中央位置
    static getCenterPosition(room) {
        return new RoomPosition(25, 25, room.name);
    }
    
    // 获取房间控制器位置
    static getControllerPosition(room) {
        return room.controller ? room.controller.pos : this.getCenterPosition(room);
    }
    
    // 检查位置是否有效
    static isValidPosition(pos) {
        return pos && pos.x >= 0 && pos.x < 50 && pos.y >= 0 && pos.y < 50;
    }
    
    // 检查位置是否可通行
    static isWalkable(room, pos) {
        if (!this.isValidPosition(pos)) return false;
        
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
        }
        
        return true;
    }
    
    // 获取房间状态
    static getStatus(room) {
        return {
            name: room.name,
            controller: {
                level: this.getControllerLevel(room),
                upgrading: this.isControllerUpgrading(room),
                upgradeBlocked: this.getControllerUpgradeBlocked(room),
                ticksToDowngrade: this.getControllerTicksToDowngrade(room),
            },
            energy: {
                available: this.getEnergyAvailable(room),
                capacity: this.getEnergyCapacity(room),
                percentage: this.getEnergyPercentage(room),
            },
            structures: {
                spawns: this.getSpawns(room).length,
                extensions: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } }).length,
                towers: this.getTowers(room).length,
                storage: this.hasStorage(room) ? 'available' : 'unavailable',
                terminals: this.hasTerminal(room) ? 'available' : 'unavailable',
                containers: room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } }).length,
                links: room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } }).length,
            },
            resources: {
                sources: this.getSources(room).length,
                minerals: this.getMinerals(room).length,
            },
            creeps: {
                total: this.getCreeps(room).length,
                byRole: this.getCreepsByRoleCount(room),
            },
            hostiles: {
                total: this.getHostiles(room).length,
            },
            construction: {
                sites: this.getConstructionSites(room).length,
            },
            status: this.getRoomStatus(room),
        };
    }
    
    // 获取房间角色数量统计
    static getCreepsByRoleCount(room) {
        const creeps = this.getCreeps(room);
        const roleCounts = {};
        
        creeps.forEach(creep => {
            const role = creep.memory.role || 'unknown';
            roleCounts[role] = (roleCounts[role] || 0) + 1;
        });
        
        return roleCounts;
    }
    
    // 获取房间状态
    static getRoomStatus(room) {
        if (this.hasHostiles(room)) {
            return 'under_attack';
        }
        
        if (!this.hasSpawns(room)) {
            return 'no_spawn';
        }
        
        if (this.getEnergyPercentage(room) < 10) {
            return 'low_energy';
        }
        
        if (this.getControllerTicksToDowngrade(room) < 1000) {
            return 'controller_danger';
        }
        
        return 'normal';
    }
    
    // 打印房间状态
    static logStatus(room) {
        const status = this.getStatus(room);
        logger.debug(`Room ${room.name} status: ${JSON.stringify(status)}`, room.name);
    }
    
    // 清理房间内存
    static cleanupMemory(room) {
        const roomName = room.name;
        
        if (Memory.rooms && Memory.rooms[roomName]) {
            // 清理无效的建筑ID
            if (Memory.rooms[roomName].constructionQueue) {
                Memory.rooms[roomName].constructionQueue = Memory.rooms[roomName].constructionQueue.filter(item => {
                    return Game.getObjectById(item.id) || item.pos;
                });
            }
            
            // 清理过期的物流信息
            if (Memory.rooms[roomName].logistics) {
                const logistics = Memory.rooms[roomName].logistics;
                if (logistics.lastUpdate && Game.time - logistics.lastUpdate > config.room.logisticsUpdateInterval * 2) {
                    delete Memory.rooms[roomName].logistics;
                }
            }
        }
    }
}

module.exports = RoomUtils;