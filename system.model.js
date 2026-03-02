// 动态生成模型，计算角色需求

const config = require('./config.index');
const logger = require('./system.logger');

class Model {
    constructor() {
        this.roleRequirements = {};
        this.roomModels = {};
    }
    
    // 计算房间角色需求
    calculateRoleRequirements(room) {
        if (!room) return {};
        
        const roomName = room.name;
        const controllerLevel = room.controller ? room.controller.level : 0;
        const energyCapacity = room.energyCapacityAvailable;
        const energyAvailable = room.energyAvailable;
        const spawns = room.find(FIND_MY_SPAWNS);
        const extensions = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } });
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        
        // 计算资源储量
        let energyStorage = 0;
        if (storages.length > 0) {
            energyStorage = storages[0].store.getUsedCapacity(RESOURCE_ENERGY);
        }
        
        // 计算建筑状态
        const damagedStructures = room.find(FIND_MY_STRUCTURES, {
            filter: structure => structure.hits < structure.hitsMax * 0.8 && 
                                structure.structureType !== STRUCTURE_WALL && 
                                structure.structureType !== STRUCTURE_RAMPART
        });
        
        // 基础需求计算
        const requirements = {
            harvester: Math.max(config.roles.harvester.minCount, sources.length),
            carrier: Math.max(config.roles.carrier.minCount, Math.floor(sources.length / 2)),
            supplier: Math.max(config.roles.supplier.minCount, Math.ceil((spawns.length + extensions.length + towers.length) / 5)),
            upgrader: Math.max(config.roles.upgrader.minCount, Math.ceil(controllerLevel / 2)),
            builder: Math.max(config.roles.builder.minCount, room.find(FIND_CONSTRUCTION_SITES).length > 0 ? 2 : 1),
            defender: config.roles.defender.minCount,
        };
        
        // 根据房间等级调整
        switch (controllerLevel) {
            case 1:
            case 2:
                requirements.harvester = Math.max(requirements.harvester, 2);
                requirements.carrier = Math.max(requirements.carrier, 1);
                break;
            case 3:
            case 4:
                requirements.harvester = Math.max(requirements.harvester, 3);
                requirements.carrier = Math.max(requirements.carrier, 2);
                requirements.supplier = Math.max(requirements.supplier, 2);
                break;
            case 5:
            case 6:
                requirements.harvester = Math.max(requirements.harvester, 4);
                requirements.carrier = Math.max(requirements.carrier, 3);
                requirements.supplier = Math.max(requirements.supplier, 3);
                break;
            case 7:
            case 8:
                requirements.harvester = Math.max(requirements.harvester, 5);
                requirements.carrier = Math.max(requirements.carrier, 4);
                requirements.supplier = Math.max(requirements.supplier, 4);
                break;
        }
        
        // 根据能量容量调整
        if (energyCapacity >= 1300) {
            requirements.upgrader = Math.max(requirements.upgrader, 2);
        }
        if (energyCapacity >= 2000) {
            requirements.upgrader = Math.max(requirements.upgrader, 3);
        }
        
        // 根据建筑数量调整
        if (extensions.length >= 10) {
            requirements.supplier++;
        }
        if (towers.length >= 3) {
            requirements.supplier++;
        }
        
        // 根据资源储量调整
        if (energyStorage < 5000) {
            // 能量不足，增加采集者
            requirements.harvester = Math.max(requirements.harvester, sources.length + 1);
            requirements.carrier = Math.max(requirements.carrier, Math.ceil(sources.length / 2) + 1);
        } else if (energyStorage > 50000) {
            // 能量充足，增加升级者
            requirements.upgrader = Math.max(requirements.upgrader, 3);
        }
        
        // 检查敌人
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        if (hostiles.length > 0) {
            // 计算威胁等级
            let threatLevel = 0;
            hostiles.forEach(hostile => {
                if (hostile.getActiveBodyparts(ATTACK) > 0 || 
                    hostile.getActiveBodyparts(RANGED_ATTACK) > 0 || 
                    hostile.getActiveBodyparts(HEAL) > 0) {
                    threatLevel++;
                }
            });
            requirements.defender = Math.max(requirements.defender, Math.ceil(threatLevel / 2));
        }
        
        // 检查建造需求
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        if (constructionSites.length > 5) {
            requirements.builder++;
        }
        if (constructionSites.length > 10) {
            requirements.builder += 2;
        }
        
        // 检查维修需求
        if (damagedStructures.length > 5) {
            requirements.builder++;
        }
        
        // 根据能量可用性调整
        if (energyAvailable < energyCapacity * 0.3) {
            // 能量不足，优先保证采集者
            requirements.harvester = Math.max(requirements.harvester, sources.length + 1);
        }
        
        // 存储需求
        this.roleRequirements[roomName] = requirements;
        
        // 计算资源优先级
        this.calculateResourcePriorities(room);
        
        logger.debug(`Calculated role requirements for ${roomName}: ${JSON.stringify(requirements)}`, roomName);
        
        return requirements;
    }
    
    // 计算资源优先级
    calculateResourcePriorities(room) {
        if (!room) return;
        
        const roomName = room.name;
        const controllerLevel = room.controller ? room.controller.level : 0;
        const energyAvailable = room.energyAvailable;
        const energyCapacity = room.energyCapacityAvailable;
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        const damagedStructures = room.find(FIND_MY_STRUCTURES, {
            filter: structure => structure.hits < structure.hitsMax * 0.8 && 
                                structure.structureType !== STRUCTURE_WALL && 
                                structure.structureType !== STRUCTURE_RAMPART
        });
        
        // 初始化优先级
        const priorities = {
            energy: {
                spawn: 1,
                extension: 1,
                tower: 2,
                upgrader: 3,
                builder: 4,
                repair: 5
            },
            minerals: {
                storage: 1,
                terminal: 2
            }
        };
        
        // 根据房间状态调整优先级
        if (constructionSites.length > 5) {
            // 建造需求高，提高builder优先级
            priorities.energy.builder = 2;
        }
        
        if (damagedStructures.length > 3) {
            // 维修需求高，提高repair优先级
            priorities.energy.repair = 3;
        }
        
        if (energyAvailable < energyCapacity * 0.2) {
            // 能量严重不足，优先保证spawn和extension
            priorities.energy.spawn = 0;
            priorities.energy.extension = 0;
        }
        
        if (controllerLevel < 4) {
            // 低等级房间，优先升级
            priorities.energy.upgrader = 2;
        }
        
        // 存储优先级
        if (!Memory.rooms) {
            Memory.rooms = {};
        }
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        Memory.rooms[roomName].resourcePriorities = priorities;
        
        logger.debug(`Calculated resource priorities for ${roomName}: ${JSON.stringify(priorities)}`, roomName);
    }
    
    // 计算角色身体部件
    calculateCreepParts(role, energyCapacity) {
        const roleConfig = config.roles[role];
        if (!roleConfig) return [WORK, CARRY, MOVE];
        
        const baseParts = roleConfig.baseParts;
        const maxParts = roleConfig.maxParts;
        
        // 转换部件名称为游戏常量
        const convertParts = (parts) => {
            return parts.map(part => {
                switch (part.toLowerCase()) {
                    case 'work': return WORK;
                    case 'carry': return CARRY;
                    case 'move': return MOVE;
                    case 'attack': return ATTACK;
                    case 'ranged_attack': return RANGED_ATTACK;
                    case 'tough': return TOUGH;
                    case 'heal': return HEAL;
                    case 'claim': return CLAIM;
                    default: return part;
                }
            });
        };
        
        // 转换基础部件
        const convertedBaseParts = convertParts(baseParts);
        
        // 计算基础部件成本
        const baseCost = convertedBaseParts.reduce((sum, part) => {
            const cost = BODYPART_COST[part] || 0;
            return sum + cost;
        }, 0);
        
        // 计算最大可使用的部件数量
        let partsCount = 1;
        while (partsCount * baseCost <= energyCapacity && partsCount < maxParts) {
            partsCount++;
        }
        partsCount--;
        
        // 构建部件数组
        let parts = [];
        for (let i = 0; i < partsCount; i++) {
            parts = parts.concat(convertedBaseParts);
        }
        
        return parts;
    }
    
    // 获取角色优先级
    getRolePriority(role) {
        return config.roles[role] ? config.roles[role].priority : 999;
    }
    
    // 生成房间模型
    generateRoomModel(room) {
        if (!room) return null;
        
        const roomName = room.name;
        const model = {
            level: room.controller ? room.controller.level : 0,
            energyCapacity: room.energyCapacityAvailable,
            energy: room.energyAvailable,
            sources: room.find(FIND_SOURCES).length,
            minerals: room.find(FIND_MINERALS).length,
            spawns: room.find(FIND_MY_SPAWNS).length,
            extensions: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } }).length,
            containers: room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } }).length,
            storages: room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } }).length,
            links: room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } }).length,
            towers: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } }).length,
            constructionSites: room.find(FIND_CONSTRUCTION_SITES).length,
            hostiles: room.find(FIND_HOSTILE_CREEPS).length,
            creeps: room.find(FIND_MY_CREEPS).length,
            roleRequirements: this.calculateRoleRequirements(room),
        };
        
        this.roomModels[roomName] = model;
        
        return model;
    }
    
    // 获取房间模型
    getRoomModel(roomName) {
        return this.roomModels[roomName] || null;
    }
    
    // 更新所有房间模型
    updateAllRoomModels() {
        for (const roomName in Game.rooms) {
            const room = Game.rooms[roomName];
            if (room.controller && room.controller.my) {
                this.generateRoomModel(room);
            }
        }
    }
}

// 导出单例
module.exports = new Model();