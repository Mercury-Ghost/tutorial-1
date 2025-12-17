// role.repairer.js - 维修者角色
const utils = require('./utils');
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有维修者
     */
    run: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (creep.memory.role === config.ROLES.REPAIRER.NAME) {
                this.runRepairer.call(this, creep);
            }
        }
    },
    
    /**
     * 运行单个维修者
     * @param {Creep} creep - 维修者对象
     */
    runRepairer: function(creep) {
        // 检查是否需要工作
        if (!this.shouldRepairerWork(creep.room)) {
            // 充当升级者
            this.runAsUpgrader(creep);
            return;
        }
        
        // 使用统一的工具函数判断工作状态
        utils.CREEP.updateWorkingStatus(creep);
        
        if (!creep.memory.working) {
            // 从能量中心获取能量
            utils.CREEP.collectEnergyFromHub(creep, {
                minEnergy: config.CREEP.MIN_ENERGY.COLLECT_FROM_HUB
            });
        } else {
            this.executeRepair(creep);
        }
    },
    
    /**
     * 检查维修者是否需要工作
     * @param {Room} room - 房间对象
     * @returns {boolean} 是否需要维修者工作
     */
    shouldRepairerWork: function(room) {
        if (!config.ENERGY.FEATURES.REPAIRER_BACKUP) {
            return false;
        }
        
        let towers = room.find(FIND_MY_STRUCTURES, {
            filter: { structureType: STRUCTURE_TOWER }
        });
        
        if (towers.length === 0) {
            return true; // 没有Tower，需要维修者
        }
        
        // 检查Tower是否有足够能量
        let effectiveTowers = 0;
        for (let i = 0; i < towers.length; i++) {
            let tower = towers[i];
            if (tower.store && tower.store[RESOURCE_ENERGY] >= config.TOWER.THRESHOLDS.REPAIR_ENERGY) {
                effectiveTowers++;
            }
        }
        
        // 没有有效Tower或者损坏建筑过多
        if (effectiveTowers === 0) {
            return true;
        }
        
        return false;
    },
    
    /**
     * 充当升级者
     * @param {Creep} creep - 维修者对象
     */
    runAsUpgrader: function(creep) {
        // 使用统一的工具函数判断工作状态
        utils.CREEP.updateWorkingStatus(creep);
        
        if (!creep.memory.working) {
            // 从能量中心获取能量
            utils.CREEP.collectEnergyFromHub(creep, {
                minEnergy: 50
            });
        } else {
            utils.CREEP.upgrade(creep);
        }
    },
    
    /**
     * 执行维修
     * @param {Creep} creep - 维修者对象
     * @returns {boolean} 是否成功执行
     */
    executeRepair: function(creep) {
        let room = creep.room;
        
        // 检查是否有有效的目标锁定
        if (config.GAME.TARGET_LOCKING.ENABLED && utils.CREEP.maintainTargetLock(creep) && creep.memory.lockedAction === 'repair') {
            let target = Game.getObjectById(creep.memory.lockedTargetId);
            if (target) {
                // 检查目标是否还需要维修
                if (target.hits < target.hitsMax * config.STRUCTURES.HITS.REPAIR_THRESHOLD) {
                    let result = creep.repair(target);
                    if (result === ERR_NOT_IN_RANGE) {
                        utils.CREEP.lockAndMoveToTarget(creep, target, 'repair');
                        return true;
                    } else if (result === OK) {
                        return true;
                    }
                } else {
                    // 目标已修好，清除锁定
                    utils.CREEP.clearTargetLock(creep);
                }
            }
        }
        
        // 查找需要维修的建筑，排除墙和Rampart
        let damagedStructures = room.find(FIND_STRUCTURES, {
            filter: function(s) {
                if (s.structureType === STRUCTURE_WALL || 
                    s.structureType === STRUCTURE_RAMPART) {
                    return false;
                }
                
                return s.hits < s.hitsMax * config.STRUCTURES.HITS.REPAIR_THRESHOLD;
            }
        });
        
        if (damagedStructures.length === 0) {
            // 没有需要维修的，去升级
            return utils.CREEP.upgrade(creep);
        }
        
        // 选择损坏最严重的
        let target = damagedStructures.reduce(function(lowest, structure) {
            return (structure.hits / structure.hitsMax) < (lowest.hits / lowest.hitsMax) ? structure : lowest;
        });
        
        if (target) {
            let result = creep.repair(target);
            if (result === ERR_NOT_IN_RANGE) {
                utils.CREEP.lockAndMoveToTarget(creep, target, 'repair');
                return true;
            } else if (result === OK) {
                return true;
            }
        }
        
        return false;
    }
};