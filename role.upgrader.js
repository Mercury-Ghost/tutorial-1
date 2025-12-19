// role.upgrader.js - 升级者角色
const utils = require('./utils');
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有升级者
     */
    run: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (creep.memory.role === config.ROLES.UPGRADER.NAME) {
                this.runUpgrader.call(this, creep);
            }
        }
    },
    
    /**
     * 运行单个升级者
     * @param {Creep} creep - 升级者对象
     */
    runUpgrader: function(creep) {
        // 使用统一的工具函数判断工作状态
        utils.CREEP.updateWorkingStatus(creep);
        
        if (!creep.memory.working) {
            // 优先从Link获取能量，如果Link系统就绪
            if (config.ENERGY.FEATURES.LINK_SYSTEM) {
                // 尝试从控制器Link获取能量
                const controllerLink = utils.FIND.controllerLink(creep.room);
                if (controllerLink && controllerLink.store && 
                    controllerLink.store[RESOURCE_ENERGY] >= config.ROLES.UPGRADER.CONFIG.LINK_PRIORITY_ENERGY) {
                    
                    if (this.collectFromLink(creep, controllerLink)) {
                        return;
                    }
                }
                
                // 如果控制器Link能量不足，尝试从基地Link获取
                const baseLink = utils.FIND.baseLink(creep.room);
                if (baseLink && baseLink.store && 
                    baseLink.store[RESOURCE_ENERGY] >= config.ROLES.UPGRADER.CONFIG.LINK_PRIORITY_ENERGY) {
                    
                    if (this.collectFromLink(creep, baseLink)) {
                        return;
                    }
                }
            }
            
            // 如果Link系统不可用或能量不足，从能量中心获取能量
            utils.CREEP.collectEnergyFromHub(creep, {
                minEnergy: 50
            });
        } else {
            utils.CREEP.upgrade(creep);
        }
    },
    
    /**
     * 从Link收集能量
     * @param {Creep} creep - 升级者对象
     * @param {StructureLink} link - Link建筑
     * @returns {boolean} 是否成功执行
     */
    collectFromLink: function(creep, link) {
        if (!link || !link.store) return false;
        
        const result = creep.withdraw(link, RESOURCE_ENERGY);
        
        if (result === ERR_NOT_IN_RANGE) {
            utils.CREEP.lockAndMoveToTarget(creep, link, 'withdraw');
            return true;
        } else if (result === OK) {
            utils.CREEP.clearTargetLock(creep);
            return true;
        } else if (result === ERR_NOT_ENOUGH_RESOURCES) {
            // Link能量不足
            report.debug(`Link能量不足: ${link.id.substring(0, 8)}...`, 'role.upgrader', creep.name);
            return false;
        }
        
        return false;
    }
};