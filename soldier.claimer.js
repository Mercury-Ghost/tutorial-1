// soldier.claimer.js - 刺客士兵角色
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行单个刺客士兵
     * @param {Creep} creep - 刺客士兵对象
     */
    runSoldier: function(creep) {
        // 初始化记忆
        if (!creep.memory.homeRoom) {
            creep.memory.homeRoom = creep.room.name;
        }
        
        // 根据任务执行不同行为
        switch(creep.memory.mission) {
            case 'attack':
                this.executeAttackMission(creep);
                break;
            case 'claim':
                this.executeClaimMission(creep);
                break;
            case 'standby':
                this.executeStandby(creep);
                break;
            default:
                creep.memory.mission = 'standby';
                this.executeStandby(creep);
        }
    },
    
    /**
     * 执行进攻任务（攻击敌方控制器）
     * @param {Creep} creep - 刺客士兵对象
     */
    executeAttackMission: function(creep) {
        let targetRoom = creep.memory.targetRoom;
        
        if (!targetRoom) {
            creep.memory.mission = 'standby';
            return;
        }
        
        // 如果不在目标房间，移动到目标房间
        if (creep.room.name !== targetRoom) {
            utils.CREEP.moveToTargetRoom(creep, targetRoom, config.FLAGS.PATH_COLORS.CLAIM);
            return;
        }
        
        // 在目标房间，执行攻击控制器逻辑
        this.attackController(creep);
    },
    
    /**
     * 执行占领任务
     * @param {Creep} creep - 刺客士兵对象
     */
    executeClaimMission: function(creep) {
        let targetRoom = creep.memory.targetRoom;
        
        if (!targetRoom) {
            creep.memory.mission = 'standby';
            return;
        }
        
        // 如果不在目标房间，移动到目标房间
        if (creep.room.name !== targetRoom) {
            utils.CREEP.moveToTargetRoom(creep, targetRoom, config.FLAGS.PATH_COLORS.CLAIM);
            return;
        }
        
        // 在目标房间，执行占领逻辑
        this.claimController(creep);
    },
    
    /**
     * 攻击控制器
     * @param {Creep} creep - 刺客士兵对象
     */
    attackController: function(creep) {
        let room = creep.room;
        let controller = room.controller;
        
        if (!controller) {
            // 没有控制器，移动到房间中心
            let center = new RoomPosition(25, 25, room.name);
            if (creep.pos.getRangeTo(center) > 5) {
                creep.moveTo(center, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.CLAIM },
                    maxOps: 1000,
                    reusePath: 5
                });
            }
            return;
        }
        
        // 检查控制器是否可攻击
        if (controller.my) {
            // 已经是自己的控制器，切换到占领任务
            creep.memory.mission = 'claim';
            return;
        }
        
        // 攻击控制器
        if (creep.attackController(controller) === ERR_NOT_IN_RANGE) {
            creep.moveTo(controller, {
                visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.CLAIM },
                maxOps: 1000,
                reusePath: 5
            });
        }
    },
    
    /**
     * 占领控制器
     * @param {Creep} creep - 刺客士兵对象
     */
    claimController: function(creep) {
        let room = creep.room;
        let controller = room.controller;
        
        if (!controller) {
            return;
        }
        
        // 尝试占领控制器
        let result = creep.claimController(controller);
        
        if (result === ERR_NOT_IN_RANGE) {
            creep.moveTo(controller, {
                visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.CLAIM },
                maxOps: 1000,
                reusePath: 5
            });
        } else if (result === OK) {
            report.info(`成功占领控制器！`, 'soldier.claimer', creep.name);
            // 占领成功后，可以执行其他任务
            creep.memory.mission = 'attack';
        } else if (result === ERR_GCL_NOT_ENOUGH) {
            // GCL不足，尝试攻击控制器降低等级
            if (creep.attackController(controller) === ERR_NOT_IN_RANGE) {
                creep.moveTo(controller, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.CLAIM },
                    maxOps: 1000,
                    reusePath: 5
                });
            }
        }
    },
    
    /**
     * 执行待命任务
     * @param {Creep} creep - 刺客士兵对象
     */
    executeStandby: function(creep) {
        let homeRoom = creep.memory.homeRoom;
        
        // 如果不在家，返回家
        if (creep.room.name !== homeRoom) {
            utils.CREEP.returnToBase(creep, homeRoom);
            return;
        }
        
        // 在家，移动到集结区域（使用utils中的函数）
        let rallyPoint = utils.CREEP.getRallyPoint(creep.room);
        if (creep.pos.getRangeTo(rallyPoint) > 3) {
            creep.moveTo(rallyPoint, {
                visualizePathStyle: { stroke: '#ff9900' },
                maxOps: 1000,
                reusePath: 10
            });
        }
    }
};