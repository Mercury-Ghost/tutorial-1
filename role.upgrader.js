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
            // 从能量中心获取能量
            utils.CREEP.collectEnergyFromHub(creep, {
                minEnergy: 50
            });
        } else {
            utils.CREEP.upgrade(creep);
        }
    }
};