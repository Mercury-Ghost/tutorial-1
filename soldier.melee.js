// soldier.melee.js - 近战士兵角色
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行单个近战士兵
     * @param {Creep} creep - 近战士兵对象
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
            case 'standby':
                this.executeStandby(creep);
                break;
            default:
                creep.memory.mission = 'standby';
                this.executeStandby(creep);
        }
    },
    
    /**
     * 执行进攻任务
     * @param {Creep} creep - 近战士兵对象
     */
    executeAttackMission: function(creep) {
        let targetRoom = creep.memory.targetRoom;
        
        if (!targetRoom) {
            creep.memory.mission = 'standby';
            return;
        }
        
        // 如果不在目标房间，移动到目标房间
        if (creep.room.name !== targetRoom) {
            utils.CREEP.moveToTargetRoom(creep, targetRoom, config.FLAGS.PATH_COLORS.ATTACK);
            return;
        }
        
        // 在目标房间，执行攻击逻辑
        this.attackInRoom(creep);
    },
    
    /**
     * 在房间内执行攻击
     * @param {Creep} creep - 近战士兵对象
     */
    attackInRoom: function(creep) {
        let room = creep.room;
        
        // 1. 优先攻击敌方单位
        let hostiles = room.find(FIND_HOSTILE_CREEPS);
        if (hostiles.length > 0) {
            let target = creep.pos.findClosestByRange(hostiles);
            if (target) {
                if (creep.attack(target) === ERR_NOT_IN_RANGE) {
                    creep.moveTo(target, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.ATTACK },
                        maxOps: 1000,
                        reusePath: 5
                    });
                }
                return;
            }
        }
        
        // 2. 攻击敌方建筑（优先攻击Tower）
        let hostileStructures = room.find(FIND_HOSTILE_STRUCTURES, {
            filter: function(structure) {
                return structure.structureType === STRUCTURE_TOWER;
            }
        });
        
        if (hostileStructures.length === 0) {
            hostileStructures = room.find(FIND_HOSTILE_STRUCTURES, {
                filter: function(structure) {
                    return structure.structureType === STRUCTURE_SPAWN ||
                           structure.structureType === STRUCTURE_EXTENSION;
                }
            });
        }
        
        if (hostileStructures.length === 0) {
            hostileStructures = room.find(FIND_HOSTILE_STRUCTURES);
        }
        
        if (hostileStructures.length > 0) {
            let target = creep.pos.findClosestByRange(hostileStructures);
            if (target) {
                if (creep.attack(target) === ERR_NOT_IN_RANGE) {
                    creep.moveTo(target, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.ATTACK },
                        maxOps: 1000,
                        reusePath: 5
                    });
                }
                return;
            }
        }
        
        // 3. 攻击控制器（如果没有其他目标）
        let controller = room.controller;
        if (controller && !controller.my) {
            if (creep.attackController(controller) === ERR_NOT_IN_RANGE) {
                creep.moveTo(controller, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.ATTACK },
                    maxOps: 1000,
                    reusePath: 5
                });
            }
            return;
        }
        
        // 4. 没有目标，移动到房间中心
        let center = new RoomPosition(25, 25, room.name);
        if (creep.pos.getRangeTo(center) > 5) {
            creep.moveTo(center, {
                visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.ATTACK },
                maxOps: 1000,
                reusePath: 5
            });
        }
    },
    
    /**
     * 执行待命任务
     * @param {Creep} creep - 近战士兵对象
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