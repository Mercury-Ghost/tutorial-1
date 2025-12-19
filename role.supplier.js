// role.supplier.js - 供给者角色
const utils = require('./utils');
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有供给者
     */
    run: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (creep.memory.role === config.ROLES.SUPPLIER.NAME) {
                this.runSupplier.call(this, creep);
            }
        }
    },
    
    /**
     * 运行单个供给者
     * @param {Creep} creep - 供给者对象
     */
    runSupplier: function(creep) {
        // 使用统一的工具函数判断工作状态
        utils.CREEP.updateWorkingStatus(creep);
        
        // 根据状态执行相应任务
        if (!creep.memory.working) {
            this.collectFromHub(creep);
        } else {
            this.supplyToStructures(creep);
        }
    },
    
    /**
     * 从能量中心收集能量
     * @param {Creep} creep - 供给者对象
     * @returns {boolean} 是否成功执行
     */
    collectFromHub: function(creep) {
        let room = creep.room;
        let hub = utils.FIND.energyHub(room);
        
        if (!hub) {
            report.error('找不到能量中心', 'role.supplier', creep.name);
            return false;
        }
        
        // 避免从 storage 取能量后立即存回去
        if (creep.memory.lastAction === 'transfer' && creep.memory.lastTarget === hub.id && 
            Game.time - creep.memory.lastActionTime < config.ROLES.SUPPLIER.CONFIG.AVOID_LOOP_TICKS) {
            // 刚存过能量到 hub，等待一会儿再取
            if (!creep.pos.isNearTo(hub)) {
                creep.moveTo(hub, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                    reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE
                });
            }
            return true;
        }
        
        // 检查hub是否有能量
        if (hub.store && hub.store[RESOURCE_ENERGY] < config.ROLES.SUPPLIER.CONFIG.MIN_HUB_ENERGY) {
            // hub能量不足，等待
            if (!creep.pos.isNearTo(hub)) {
                creep.moveTo(hub, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                    reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE
                });
            }
            return true;
        }
        
        // 从hub提取能量
        if (creep.withdraw(hub, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE) {
            utils.CREEP.lockAndMoveToTarget(creep, hub, 'withdraw');
            return true;
        } else if (creep.withdraw(hub, RESOURCE_ENERGY) === OK) {
            utils.CREEP.clearTargetLock(creep);
            creep.memory.lastAction = 'withdraw';
            creep.memory.lastTarget = hub.id;
            creep.memory.lastActionTime = Game.time;
            return true;
        }
        
        return false;
    },
    
    /**
     * 向建筑供给能量
     * @param {Creep} creep - 供给者对象
     * @returns {boolean} 是否成功执行
     */
    supplyToStructures: function(creep) {
        let room = creep.room;
        let hub = utils.FIND.energyHub(room);
        
        // 检查是否需要补充基地Link（在所有模式下都需要）
        if (config.ENERGY.FEATURES.LINK_SYSTEM) {
            const baseLink = utils.FIND.baseLink(room);
            if (baseLink && baseLink.store) {
                const linkEnergy = baseLink.store[RESOURCE_ENERGY] || 0;
                const freeCapacity = baseLink.store.getFreeCapacity(RESOURCE_ENERGY) || 0;
                
                // 如果基地Link能量低于阈值且有容量，优先补充
                if (linkEnergy < config.ROLES.SUPPLIER.CONFIG.BASE_LINK_ENERGY_THRESHOLD && freeCapacity > 0) {
                    if (this.transferEnergy(creep, baseLink)) {
                        return true;
                    }
                }
            }
        }
        
        // 每N ticks评估一次优先级模式，避免频繁切换
        if (!room.memory.priorityMode || Game.time - room.memory.priorityMode.lastUpdate > 
            config.ROLES.SUPPLIER.CONFIG.PRIORITY_UPDATE_INTERVAL) {
            // 使用utils中的函数获取优先级模式
            let priorityMode = utils.PRIORITY_SYSTEM.calculateRoomPriority(room);
            let safetyInfo = utils.ROOM.assessRoomSafety(room);
            
            room.memory.priorityMode = {
                mode: priorityMode,
                lastUpdate: Game.time,
                safety: safetyInfo
            };
        }
        
        let priorityMode = room.memory.priorityMode.mode;
        
        // 执行相应的供给逻辑
        switch(priorityMode) {
            case 'DEFENSE_CRITICAL':
                return this.supplyDefenseCritical(creep, room, hub);
            case 'DEFENSE_HIGH':
                return this.supplyDefenseHigh(creep, room, hub);
            case 'BALANCED':
                return this.supplyBalanced(creep, room, hub);
            case 'ECONOMY':
                return this.supplyEconomy(creep, room, hub);
            default:
                return this.supplyBalanced(creep, room, hub);
        }
    },
    
    /**
     * 防御临界模式 - 最高防御优先级
     * @param {Creep} creep - 供给者对象
     * @param {Room} room - 房间对象
     * @param {Structure} hub - 能量中心
     * @returns {boolean} 是否成功执行
     */
    supplyDefenseCritical: function(creep, room, hub) {
        // 1. 优先补充临界能量的Tower
        let criticalTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_TOWER) return false;
                let energy = structure.store ? structure.store[RESOURCE_ENERGY] || 0 : 0;
                return energy < config.TOWER.THRESHOLDS.CRITICAL_ENERGY &&
                       structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (criticalTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, criticalTowers, true);
            if (target && target.id !== hub.id) { // 避免向hub自己供给
                return this.transferEnergy(creep, target);
            }
        }
        
        // 2. 补充低能量的Tower
        let lowTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_TOWER) return false;
                let energy = structure.store ? structure.store[RESOURCE_ENERGY] || 0 : 0;
                return energy < config.TOWER.THRESHOLDS.LOW_ENERGY &&
                       structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (lowTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, lowTowers, true);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 3. 补充所有未满的Tower
        let notFullTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_TOWER &&
                       structure.store && structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (notFullTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, notFullTowers, true);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 4. 其他建筑（如果有余力）
        return this.supplyStandardPriorities(creep, room, hub);
    },
    
    /**
     * 防御高优先级模式 - 高防御优先级
     * @param {Creep} creep - 供给者对象
     * @param {Room} room - 房间对象
     * @param {Structure} hub - 能量中心
     * @returns {boolean} 是否成功执行
     */
    supplyDefenseHigh: function(creep, room, hub) {
        // 1. 优先补充低能量的Tower
        let lowTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_TOWER) return false;
                let energy = structure.store ? structure.store[RESOURCE_ENERGY] || 0 : 0;
                return energy < config.TOWER.THRESHOLDS.LOW_ENERGY &&
                       structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (lowTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, lowTowers, true);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 2. 补充所有未满的Tower
        let notFullTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_TOWER &&
                       structure.store && structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (notFullTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, notFullTowers, false);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 3. 其他建筑
        return this.supplyStandardPriorities(creep, room, hub);
    },
    
    /**
     * 平衡模式 - 标准优先级
     * @param {Creep} creep - 供给者对象
     * @param {Room} room - 房间对象
     * @param {Structure} hub - 能量中心
     * @returns {boolean} 是否成功执行
     */
    supplyBalanced: function(creep, room, hub) {
        return this.supplyStandardPriorities(creep, room, hub);
    },
    
    /**
     * 经济模式 - 优先发展经济
     * @param {Creep} creep - 供给者对象
     * @param {Room} room - 房间对象
     * @param {Structure} hub - 能量中心
     * @returns {boolean} 是否成功执行
     */
    supplyEconomy: function(creep, room, hub) {
        // 1. 优先补充空的Extension（经济发展优先）
        let emptyExtensions = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_EXTENSION &&
                       structure.store && structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (emptyExtensions.length > 0) {
            let target = creep.pos.findClosestByPath(emptyExtensions);
            if (target && this.transferEnergy(creep, target)) {
                return true;
            }
        }
        
        // 2. 补充空的Spawn
        let emptySpawns = room.find(FIND_MY_SPAWNS, {
            filter: function(spawn) { 
                return spawn.store && spawn.store.getFreeCapacity(RESOURCE_ENERGY) > 0; 
            }
        });
        
        if (emptySpawns.length > 0) {
            let target = creep.pos.findClosestByPath(emptySpawns);
            if (target && this.transferEnergy(creep, target)) {
                return true;
            }
        }
        
        // 3. 补充未满的Tower（防御型Tower优先）
        let defensiveTowers = this.findDefensiveTowers(room, creep);
        if (defensiveTowers.length > 0) {
            for (let i = 0; i < defensiveTowers.length; i++) {
                let tower = defensiveTowers[i];
                let energy = tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
                
                // 防御型Tower要优先保持高能量
                if (energy < config.TOWER.THRESHOLDS.LOW_ENERGY * 
                    config.ROLES.SUPPLIER.CONFIG.LOW_ENERGY_MULTIPLIER) {
                    if (this.transferEnergy(creep, tower)) {
                        return true;
                    }
                }
            }
        }
        
        // 4. 升级控制器（经济模式下优先升级）
        if (creep.store.getUsedCapacity() > 0) {
            if (creep.room.controller) {
                if (creep.upgradeController(creep.room.controller) === ERR_NOT_IN_RANGE) {
                    creep.moveTo(creep.room.controller, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.UPGRADE },
                        reusePath: 5
                    });
                    return true;
                } else {
                    return true;
                }
            }
        }
        
        // 5. 不要补充能量中心，避免循环
        return false;
    },
    
    /**
     * 标准优先级逻辑
     * @param {Creep} creep - 供给者对象
     * @param {Room} room - 房间对象
     * @param {Structure} hub - 能量中心
     * @returns {boolean} 是否成功执行
     */
    supplyStandardPriorities: function(creep, room, hub) {
        // 1. 优先补充防御型Tower（靠近入口的）
        let defensiveTowers = this.findDefensiveTowers(room, creep);
        if (defensiveTowers.length > 0) {
            for (let i = 0; i < defensiveTowers.length; i++) {
                let tower = defensiveTowers[i];
                let energy = tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
                
                // 防御型Tower要优先保持高能量
                if (energy < config.TOWER.THRESHOLDS.LOW_ENERGY * 
                    config.ROLES.SUPPLIER.CONFIG.LOW_ENERGY_MULTIPLIER) {
                    if (this.transferEnergy(creep, tower)) {
                        return true;
                    }
                }
            }
        }
        
        // 2. 补充临界能量的Tower
        let criticalTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_TOWER) return false;
                let energy = structure.store ? structure.store[RESOURCE_ENERGY] || 0 : 0;
                return energy < config.TOWER.THRESHOLDS.CRITICAL_ENERGY &&
                       structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (criticalTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, criticalTowers, true);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 3. 补充低能量的Tower
        let lowTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_TOWER) return false;
                let energy = structure.store ? structure.store[RESOURCE_ENERGY] || 0 : 0;
                return energy < config.TOWER.THRESHOLDS.LOW_ENERGY &&
                       structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (lowTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, lowTowers, false);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 4. 补充所有未满的Tower
        let notFullTowers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_TOWER &&
                       structure.store && structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (notFullTowers.length > 0) {
            let target = this.selectBestTowerTarget(creep, notFullTowers, false);
            if (target && target.id !== hub.id) {
                return this.transferEnergy(creep, target);
            }
        }
        
        // 5. 补充基地Link（如果Link系统启用）
        if (config.ENERGY.FEATURES.LINK_SYSTEM) {
            const baseLink = utils.FIND.baseLink(room);
            if (baseLink && baseLink.store) {
                const linkEnergy = baseLink.store[RESOURCE_ENERGY] || 0;
                const freeCapacity = baseLink.store.getFreeCapacity(RESOURCE_ENERGY) || 0;
                
                // 如果基地Link能量低于阈值且有容量，补充
                if (linkEnergy < config.LINK.THRESHOLDS.BASE_LINK_ENERGY_TARGET && freeCapacity > 0) {
                    if (this.transferEnergy(creep, baseLink)) {
                        return true;
                    }
                }
            }
        }
        
        // 6. 补充空的Extension
        let emptyExtensions = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_EXTENSION &&
                       structure.store && structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
            }
        });
        
        if (emptyExtensions.length > 0) {
            let target = creep.pos.findClosestByPath(emptyExtensions);
            if (target && this.transferEnergy(creep, target)) {
                return true;
            }
        }
        
        // 7. 补充空的Spawn
        let emptySpawns = room.find(FIND_MY_SPAWNS, {
            filter: function(spawn) { 
                return spawn.store && spawn.store.getFreeCapacity(RESOURCE_ENERGY) > 0; 
            }
        });
        
        if (emptySpawns.length > 0) {
            let target = creep.pos.findClosestByPath(emptySpawns);
            if (target && this.transferEnergy(creep, target)) {
                return true;
            }
        }
        
        // 8. 如果还有能量且没有其他目标，升级控制器
        if (creep.store.getUsedCapacity() > 0) {
            if (creep.room.controller) {
                if (creep.upgradeController(creep.room.controller) === ERR_NOT_IN_RANGE) {
                    creep.moveTo(creep.room.controller, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.UPGRADE },
                        reusePath: 5
                    });
                }
                return true;
            }
        }
        
        return false;
    },
    
    /**
     * 转移能量到目标
     * @param {Creep} creep - 供给者对象
     * @param {Structure} target - 目标建筑
     * @returns {boolean} 是否成功执行
     */
    transferEnergy: function(creep, target) {
        if (!target) return false;
        
        // 检查是否有有效的目标锁定
        if (config.GAME.TARGET_LOCKING.ENABLED && utils.CREEP.maintainTargetLock(creep) && creep.memory.lockedAction === 'transfer') {
            let lockedTarget = Game.getObjectById(creep.memory.lockedTargetId);
            if (lockedTarget && lockedTarget.id === target.id) {
                let result = creep.transfer(lockedTarget, RESOURCE_ENERGY);
                if (result === ERR_NOT_IN_RANGE) {
                    utils.CREEP.lockAndMoveToTarget(creep, lockedTarget, 'transfer');
                    return true;
                } else if (result === OK) {
                    utils.CREEP.clearTargetLock(creep);
                    creep.memory.lastAction = 'transfer';
                    creep.memory.lastTarget = target.id;
                    creep.memory.lastActionTime = Game.time;
                    return true;
                }
            }
        }
        
        // 没有锁定或锁定无效，创建新锁定
        let result = creep.transfer(target, RESOURCE_ENERGY);
        
        if (result === ERR_NOT_IN_RANGE) {
            utils.CREEP.lockAndMoveToTarget(creep, target, 'transfer');
            return true;
        } else if (result === OK) {
            utils.CREEP.clearTargetLock(creep);
            creep.memory.lastAction = 'transfer';
            creep.memory.lastTarget = target.id;
            creep.memory.lastActionTime = Game.time;
            return true;
        }
        
        return false;
    },
    
    /**
     * 选择最佳的Tower目标
     * @param {Creep} creep - 供给者对象
     * @param {Array} towers - Tower数组
     * @param {boolean} critical - 是否紧急情况
     * @returns {StructureTower|null} 最佳目标
     */
    selectBestTowerTarget: function(creep, towers, critical) {
        if (towers.length === 0) return null;
        
        // 过滤出需要补充的Tower
        let needReplenishTowers = [];
        for (let i = 0; i < towers.length; i++) {
            let tower = towers[i];
            let currentEnergy = tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
            let freeCapacity = tower.store ? tower.store.getFreeCapacity(RESOURCE_ENERGY) : 0;
            
            // 如果启用了补满机制，只选择能量低于阈值的Tower
            if (config.ENERGY.FEATURES.TOWER_FULL_REPLENISH) {
                if (currentEnergy < config.TOWER.THRESHOLDS.FULL_ENERGY && freeCapacity > 0) {
                    needReplenishTowers.push(tower);
                }
            } else {
                // 旧的逻辑：根据紧急程度选择
                if (freeCapacity > 0) {
                    needReplenishTowers.push(tower);
                }
            }
        }
        
        if (needReplenishTowers.length === 0) return null;
        
        // 按能量从低到高排序（紧急情况下），或按距离排序（非紧急）
        if (critical) {
            needReplenishTowers.sort(function(a, b) {
                let aEnergy = a.store ? a.store[RESOURCE_ENERGY] || 0 : 0;
                let bEnergy = b.store ? b.store[RESOURCE_ENERGY] || 0 : 0;
                return aEnergy - bEnergy;
            });
        } else {
            // 按距离排序
            needReplenishTowers.sort(function(a, b) {
                let aDistance = creep.pos.getRangeTo(a);
                let bDistance = creep.pos.getRangeTo(b);
                return aDistance - bDistance;
            });
        }
        
        return needReplenishTowers[0];
    },
    
    /**
     * 查找防御型Tower
     * @param {Room} room - 房间对象
     * @param {Creep} creep - 供给者对象
     * @returns {Array} 防御型Tower数组
     */
    findDefensiveTowers: function(room, creep) {
        let towers = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_TOWER;
            }
        });
        
        let defensiveTowers = [];
        
        for (let i = 0; i < towers.length; i++) {
            let tower = towers[i];
            
            // 检查是否是防御型Tower（靠近入口）
            let exits = room.find(FIND_EXIT);
            if (exits.length > 0) {
                let minExitDistance = Infinity;
                for (let j = 0; j < exits.length; j++) {
                    let distance = tower.pos.getRangeTo(exits[j]);
                    if (distance < minExitDistance) {
                        minExitDistance = distance;
                    }
                }
                if (minExitDistance <= config.ROLES.SUPPLIER.CONFIG.DEFENSIVE_TOWER_RANGE) {
                    defensiveTowers.push(tower);
                }
            }
        }
        
        // 按能量从低到高排序
        defensiveTowers.sort(function(a, b) {
            let aEnergy = a.store ? a.store[RESOURCE_ENERGY] || 0 : 0;
            let bEnergy = b.store ? b.store[RESOURCE_ENERGY] || 0 : 0;
            return aEnergy - bEnergy;
        });
        
        return defensiveTowers;
    }
};