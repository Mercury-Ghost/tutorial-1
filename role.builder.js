// role.builder.js - 建造者角色
const utils = require('./utils');
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有建造者
     */
    run: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (creep.memory.role === config.ROLES.BUILDER.NAME) {
                this.runBuilder.call(this, creep);
            }
        }
    },
    
    /**
     * 运行单个建造者
     * @param {Creep} creep - 建造者对象
     */
    runBuilder: function(creep) {
        // 使用统一的工具函数判断工作状态
        utils.CREEP.updateWorkingStatus(creep);
        
        if (!creep.memory.working) {
            // 从能量中心获取能量
            utils.CREEP.collectEnergyFromHub(creep, {
                minEnergy: 50
            });
        } else {
            this.executeBuild(creep);
        }
    },
    
    /**
     * 执行建造任务
     * @param {Creep} creep - 建造者对象
     * @returns {boolean} 是否成功执行
     */
    executeBuild: function(creep) {
        // 检查是否有有效的目标锁定
        if (config.GAME.TARGET_LOCKING.ENABLED && utils.CREEP.maintainTargetLock(creep) && creep.memory.lockedAction === 'build') {
            let target = Game.getObjectById(creep.memory.lockedTargetId);
            if (target) {
                let result = creep.build(target);
                if (result === ERR_NOT_IN_RANGE) {
                    utils.CREEP.lockAndMoveToTarget(creep, target, 'build');
                    return true;
                } else if (result === OK) {
                    // 检查工地是否还存在，如果不存在则清除锁定
                    if (target.progress >= target.progressTotal) {
                        utils.CREEP.clearTargetLock(creep);
                    }
                    return true;
                }
            }
        }
        
        // 优先建造Extension
        if (this.priorityBuildExtensions(creep)) {
            return true;
        }
        
        // 普通建造
        if (utils.CREEP.build(creep)) {
            return true;
        }
        
        // 没有工地时，去升级
        if (creep.store.getUsedCapacity() > 0) {
            return utils.CREEP.upgrade(creep);
        }
        
        return false;
    },
    
    /**
     * 优先建造Extension
     * @param {Creep} creep - 建造者对象
     * @returns {boolean} 是否成功执行
     */
    priorityBuildExtensions: function(creep) {
        let room = creep.room;
        let controller = room.controller;
        
        if (!controller) return false;
        
        let maxExtensions = config.STRUCTURES.LIMITS.EXTENSIONS_PER_LEVEL[controller.level] || 0;
        let existingExtensions = room.find(FIND_MY_STRUCTURES, {
            filter: { structureType: STRUCTURE_EXTENSION }
        }).length;
        
        let extensionSites = room.find(FIND_CONSTRUCTION_SITES, {
            filter: function(site) { 
                return site.structureType === STRUCTURE_EXTENSION; 
            }
        }).length;
        
        if (existingExtensions + extensionSites < maxExtensions) {
            let extensionSite = room.find(FIND_CONSTRUCTION_SITES, {
                filter: function(site) { 
                    return site.structureType === STRUCTURE_EXTENSION; 
                }
            })[0];
            
            if (extensionSite) {
                let result = creep.build(extensionSite);
                if (result === ERR_NOT_IN_RANGE) {
                    utils.CREEP.lockAndMoveToTarget(creep, extensionSite, 'build');
                    return true;
                } else if (result === OK) {
                    return true;
                }
            }
        }
        
        return false;
    }
};