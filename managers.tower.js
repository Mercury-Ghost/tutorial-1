// Tower建筑管理，防御和维修

const config = require('./config.index');
const logger = require('./system.logger');

class TowerManager {
    constructor() {
        this.towerStatus = {};
        this.lastUpdate = {};
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        this.towerStatus[roomName] = {};
        this.lastUpdate[roomName] = 0;
        logger.info(`Initialized tower manager for ${roomName}`, roomName);
    }
    
    // 运行
    run(room) {
        this.update(room);
        this.assessThreatLevel(room);
        this.manageTowers(room);
    }
    
    // 评估威胁等级
    assessThreatLevel(room) {
        const roomName = room.name;
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        const hostileStructures = room.find(FIND_HOSTILE_STRUCTURES);
        
        // 计算威胁等级
        const threatLevel = this.calculateThreatLevel(room, hostiles, hostileStructures);
        
        // 存储威胁评估
        if (!Memory.rooms) {
            Memory.rooms = {};
        }
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        
        Memory.rooms[roomName].threatAssessment = {
            threatLevel: threatLevel,
            hostiles: hostiles.length,
            hostileStructures: hostileStructures.length,
            lastUpdate: Game.time,
            details: this.analyzeHostiles(hostiles)
        };
        
        if (threatLevel > 0) {
            logger.warn(`Threat level ${threatLevel} detected in ${roomName}: ${hostiles.length} hostiles`, roomName);
        }
        
        // 自动防御响应
        this.autoDefenseResponse(room, threatLevel, hostiles);
    }
    
    // 计算威胁等级
    calculateThreatLevel(room, hostiles, hostileStructures) {
        let threatLevel = 0;
        
        // 敌人威胁
        hostiles.forEach(hostile => {
            threatLevel += this.assessCreepThreat(hostile);
        });
        
        // 敌人建筑威胁
        hostileStructures.forEach(structure => {
            threatLevel += this.assessStructureThreat(structure);
        });
        
        // 房间大小调整
        const roomSize = 50 * 50; // 标准房间大小
        threatLevel = Math.min(10, Math.max(0, threatLevel / (roomSize / 100)));
        
        return threatLevel;
    }
    
    // 评估单个敌人威胁
    assessCreepThreat(creep) {
        let threat = 0;
        
        // 攻击能力
        threat += creep.getActiveBodyparts(ATTACK) * 3;
        threat += creep.getActiveBodyparts(RANGED_ATTACK) * 2;
        threat += creep.getActiveBodyparts(WORK) * 1; // 可以破坏建筑
        
        // 生存能力
        threat += creep.getActiveBodyparts(HEAL) * 2.5;
        threat += creep.getActiveBodyparts(TOUGH) * 0.5;
        threat += creep.getActiveBodyparts(MOVE) * 0.3; // 移动速度影响威胁
        
        // 特殊能力
        if (creep.getActiveBodyparts(CLAIM) > 0) {
            threat += 10; // CLAIM部件威胁很高
        }
        
        // 能量储备
        if (creep.carry.energy > 0) {
            threat += 1; // 携带能量的敌人可能会攻击建筑
        }
        
        return threat;
    }
    
    // 评估敌人建筑威胁
    assessStructureThreat(structure) {
        let threat = 0;
        
        switch (structure.structureType) {
            case 'spawn':
                threat += 5;
                break;
            case 'tower':
                threat += 8;
                break;
            case 'extension':
                threat += 2;
                break;
            case 'container':
                threat += 1;
                break;
            case 'road':
                threat += 0.5;
                break;
            default:
                threat += 1;
                break;
        }
        
        return threat;
    }
    
    // 分析敌人
    analyzeHostiles(hostiles) {
        const analysis = {
            total: hostiles.length,
            byType: {},
            mostDangerous: null,
            highestThreat: 0
        };
        
        hostiles.forEach(hostile => {
            const threat = this.assessCreepThreat(hostile);
            const bodyParts = hostile.body.map(part => part.type).join(',');
            
            // 按类型分类
            if (!analysis.byType[bodyParts]) {
                analysis.byType[bodyParts] = 0;
            }
            analysis.byType[bodyParts]++;
            
            // 找到最危险的敌人
            if (threat > analysis.highestThreat) {
                analysis.highestThreat = threat;
                analysis.mostDangerous = {
                    id: hostile.id,
                    pos: hostile.pos,
                    threat: threat,
                    body: bodyParts
                };
            }
        });
        
        return analysis;
    }
    
    // 自动防御响应
    autoDefenseResponse(room, threatLevel, hostiles) {
        const roomName = room.name;
        
        // 根据威胁等级采取不同的防御措施
        switch (true) {
            case threatLevel >= 7:
                // 高威胁：紧急响应
                this.activateEmergencyDefense(room, hostiles);
                break;
            case threatLevel >= 4:
                // 中等威胁：加强防御
                this.activateEnhancedDefense(room);
                break;
            case threatLevel > 0:
                // 低威胁：常规防御
                this.activateNormalDefense(room);
                break;
            default:
                // 无威胁： standby
                this.deactivateDefense(room);
                break;
        }
    }
    
    // 激活紧急防御
    activateEmergencyDefense(room, hostiles) {
        const roomName = room.name;
        logger.warn(`Activating emergency defense in ${roomName}`, roomName);
        
        // 标记紧急状态
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        Memory.rooms[roomName].defenseStatus = 'emergency';
        
        // 紧急生成防御单位
        this.requestDefenderCreeps(room, Math.ceil(hostiles.length / 2));
    }
    
    // 激活增强防御
    activateEnhancedDefense(room) {
        const roomName = room.name;
        logger.info(`Activating enhanced defense in ${roomName}`, roomName);
        
        // 标记增强状态
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        Memory.rooms[roomName].defenseStatus = 'enhanced';
    }
    
    // 激活常规防御
    activateNormalDefense(room) {
        const roomName = room.name;
        
        // 标记常规状态
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        Memory.rooms[roomName].defenseStatus = 'normal';
    }
    
    // 停用防御
    deactivateDefense(room) {
        const roomName = room.name;
        
        // 标记待机状态
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        Memory.rooms[roomName].defenseStatus = 'standby';
    }
    
    // 请求防御单位
    requestDefenderCreeps(room, count) {
        const roomName = room.name;
        
        try {
            // 导入spawnManager
            const spawnManager = require('./managers.spawn');
            
            // 检查当前防御单位数量
            const currentDefenders = room.find(FIND_MY_CREEPS, {
                filter: creep => creep.memory.role === 'defender'
            });
            
            // 计算需要生成的数量
            const neededDefenders = Math.max(0, count - currentDefenders.length);
            
            if (neededDefenders > 0) {
                logger.info(`Requesting ${neededDefenders} defender creeps for ${roomName} (current: ${currentDefenders.length})`, roomName);
                
                // 调用spawnManager生成防御单位
                for (let i = 0; i < neededDefenders; i++) {
                    spawnManager.emergencySpawn(room, 'defender', 1);
                }
            } else {
                logger.debug(`Defender count sufficient in ${roomName}: ${currentDefenders.length}`, roomName);
            }
        } catch (error) {
            logger.error(`Error requesting defender creeps: ${error}`, roomName);
        }
    }
    
    // 更新
    update(room) {
        const roomName = room.name;
        
        // 检查是否需要更新
        if (Game.time - this.lastUpdate[roomName] < config.room.containerCheckInterval) {
            return;
        }
        
        this.lastUpdate[roomName] = Game.time;
        
        // 更新tower状态
        this.updateTowerStatus(room);
    }
    
    // 更新tower状态
    updateTowerStatus(room) {
        const roomName = room.name;
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        
        const towerStatus = {};
        
        towers.forEach(tower => {
            towerStatus[tower.id] = {
                energy: tower.energy,
                capacity: tower.energyCapacity,
                percentage: (tower.energy / tower.energyCapacity) * 100,
                pos: tower.pos,
                canAttack: tower.energy >= TOWER_ENERGY_COST_ATTACK,
                canHeal: tower.energy >= TOWER_ENERGY_COST_HEAL,
                canRepair: tower.energy >= TOWER_ENERGY_COST_REPAIR,
            };
        });
        
        this.towerStatus[roomName] = towerStatus;
    }
    
    // 管理tower
    manageTowers(room) {
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        
        towers.forEach(tower => {
            this.manageSingleTower(tower, room);
        });
    }
    
    // 管理单个tower
    manageSingleTower(tower, room) {
        // 优先攻击敌人
        if (tower.energy >= TOWER_ENERGY_COST_ATTACK) {
            const hostiles = room.find(FIND_HOSTILE_CREEPS);
            if (hostiles.length > 0) {
                this.attackHostiles(tower, hostiles);
                return;
            }
        }
        
        // 然后治疗受伤的友军
        if (tower.energy >= TOWER_ENERGY_COST_HEAL) {
            const creeps = room.find(FIND_MY_CREEPS, {
                filter: creep => creep.hits < creep.hitsMax
            });
            if (creeps.length > 0) {
                this.healCreeps(tower, creeps);
                return;
            }
        }
        
        // 最后维修建筑
        if (tower.energy >= TOWER_ENERGY_COST_REPAIR && tower.energy > tower.energyCapacity * 0.5) {
            const structures = room.find(FIND_STRUCTURES, {
                filter: structure => {
                    return structure.hits < structure.hitsMax * 0.8 &&
                           structure.structureType !== STRUCTURE_WALL &&
                           structure.structureType !== STRUCTURE_RAMPART;
                }
            });
            if (structures.length > 0) {
                this.repairStructures(tower, structures);
                return;
            }
        }
        
        // 维修墙和壁垒（低优先级）
        if (tower.energy >= TOWER_ENERGY_COST_REPAIR * 5 && tower.energy > tower.energyCapacity * 0.8) {
            const walls = room.find(FIND_STRUCTURES, {
                filter: structure => {
                    return (structure.structureType === STRUCTURE_WALL || 
                            structure.structureType === STRUCTURE_RAMPART) &&
                           structure.hits < structure.hitsMax * 0.1;
                }
            });
            if (walls.length > 0) {
                this.repairStructures(tower, walls);
                return;
            }
        }
    }
    
    // 攻击敌人
    attackHostiles(tower, hostiles) {
        // 按威胁程度和距离综合排序
        hostiles.sort((a, b) => {
            const getThreatScore = (creep) => {
                let threat = 0;
                
                // 威胁等级
                threat += creep.getActiveBodyparts(ATTACK) * 3;
                threat += creep.getActiveBodyparts(RANGED_ATTACK) * 2;
                threat += creep.getActiveBodyparts(HEAL) * 2.5;
                threat += creep.getActiveBodyparts(TOUGH) * 0.5;
                
                // 距离因素（越近威胁越大）
                const distance = tower.pos.getRangeTo(creep);
                threat *= Math.max(0.5, 1.5 - (distance / 30));
                
                // 特殊能力
                if (creep.getActiveBodyparts(CLAIM) > 0) {
                    threat += 10; // CLAIM部件威胁很高
                }
                
                return threat;
            };
            
            return getThreatScore(b) - getThreatScore(a);
        });
        
        const target = hostiles[0];
        if (target) {
            // 检查塔的能量是否足够
            if (tower.energy >= TOWER_ENERGY_COST_ATTACK) {
                tower.attack(target);
                logger.debug(`Tower attacking hostile at ${target.pos} with threat level ${this.assessCreepThreat(target)}`, tower.room.name);
            }
        }
    }
    
    // 治疗友军
    healCreeps(tower, creeps) {
        // 按受伤程度排序
        creeps.sort((a, b) => {
            return (a.hits / a.hitsMax) - (b.hits / b.hitsMax);
        });
        
        const target = creeps[0];
        if (target) {
            tower.heal(target);
        }
    }
    
    // 维修建筑
    repairStructures(tower, structures) {
        // 按优先级和损坏程度综合排序
        structures.sort((a, b) => {
            const getRepairPriority = (structure) => {
                const basePriority = {
                    'spawn': 1,
                    'extension': 2,
                    'tower': 3,
                    'storage': 4,
                    'container': 5,
                    'link': 6,
                    'terminal': 7,
                    'lab': 8,
                    'extractor': 9,
                    'nuker': 10,
                    'road': 11,
                    'wall': 12,
                    'rampart': 13,
                };
                
                // 基础优先级
                let priority = basePriority[structure.structureType] || 999;
                
                // 损坏程度（损坏越严重优先级越高）
                const damagePercentage = (structure.hits / structure.hitsMax);
                priority -= (1 - damagePercentage) * 5; // 损坏越严重，优先级越高
                
                // 对于墙和壁垒，考虑当前生命值
                if (structure.structureType === 'wall' || structure.structureType === 'rampart') {
                    // 生命值越低，优先级越高
                    const wallPriority = Math.log10(Math.max(1, structure.hitsMax / Math.max(1, structure.hits)));
                    priority -= wallPriority;
                }
                
                return priority;
            };
            
            return getRepairPriority(a) - getRepairPriority(b);
        });
        
        const target = structures[0];
        if (target) {
            // 检查塔的能量是否足够
            if (tower.energy >= TOWER_ENERGY_COST_REPAIR) {
                tower.repair(target);
                const damagePercentage = Math.round((target.hits / target.hitsMax) * 100);
                logger.debug(`Tower repairing ${target.structureType} at ${target.pos} (${damagePercentage}% health)`, tower.room.name);
            }
        }
    }
    
    // 获取tower状态
    getTowerStatus(room) {
        const roomName = room.name;
        
        if (Game.time - this.lastUpdate[roomName] < config.room.containerCheckInterval) {
            return this.towerStatus[roomName];
        }
        
        this.updateTowerStatus(room);
        return this.towerStatus[roomName];
    }
    
    // 检查tower能量状态
    checkTowerEnergy(room) {
        const towerStatus = this.getTowerStatus(room);
        const lowEnergyTowers = [];
        
        for (const [towerId, status] of Object.entries(towerStatus)) {
            if (status.percentage < 50) {
                lowEnergyTowers.push({
                    id: towerId,
                    pos: status.pos,
                    energy: status.energy,
                    capacity: status.capacity,
                    percentage: status.percentage,
                });
            }
        }
        
        return lowEnergyTowers;
    }
}

// 导出单例
module.exports = new TowerManager;