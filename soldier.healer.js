// soldier.healer.js - 治疗士兵角色
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行单个治疗士兵
     * @param {Creep} creep - 治疗士兵对象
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
     * @param {Creep} creep - 治疗士兵对象
     */
    executeAttackMission: function(creep) {
        let targetRoom = creep.memory.targetRoom;
        
        if (!targetRoom) {
            creep.memory.mission = 'standby';
            return;
        }
        
        // 如果不在目标房间，移动到目标房间
        if (creep.room.name !== targetRoom) {
            utils.CREEP.moveToTargetRoom(creep, targetRoom, config.FLAGS.PATH_COLORS.HEAL);
            return;
        }
        
        // 在目标房间，执行治疗逻辑
        this.healInRoom(creep);
    },
    
    /**
     * 在房间内执行治疗
     * @param {Creep} creep - 治疗士兵对象
     */
    healInRoom: function(creep) {
        let room = creep.room;
        
        // 1. 优先治疗友方受伤士兵
        let injuredAllies = room.find(FIND_MY_CREEPS, {
            filter: function(ally) {
                return ally.hits < ally.hitsMax && 
                       (ally.memory.role === config.ROLES.SOLDIER_MELEE.NAME ||
                        ally.memory.role === config.ROLES.SOLDIER_RANGED.NAME ||
                        ally.memory.role === config.ROLES.SOLDIER_HEALER.NAME ||
                        ally.memory.role === config.ROLES.SOLDIER_CLAIMER.NAME);
            }
        });
        
        if (injuredAllies.length > 0) {
            let target = creep.pos.findClosestByRange(injuredAllies);
            if (target) {
                if (creep.heal(target) === ERR_NOT_IN_RANGE) {
                    creep.moveTo(target, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.HEAL },
                        maxOps: 1000,
                        reusePath: 5
                    });
                }
                return;
            }
        }
        
        // 2. 治疗自己
        if (creep.hits < creep.hitsMax) {
            creep.heal(creep);
            return;
        }
        
        // 3. 跟随近战士兵（保护前线）
        let meleeSoldiers = room.find(FIND_MY_CREEPS, {
            filter: function(soldier) {
                return soldier.memory.role === config.ROLES.SOLDIER_MELEE.NAME;
            }
        });
        
        if (meleeSoldiers.length > 0) {
            let closestMelee = creep.pos.findClosestByRange(meleeSoldiers);
            if (closestMelee && creep.pos.getRangeTo(closestMelee) > 3) {
                creep.moveTo(closestMelee, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.HEAL },
                    maxOps: 1000,
                    reusePath: 5
                });
            }
            return;
        }
        
        // 4. 跟随远程士兵
        let rangedSoldiers = room.find(FIND_MY_CREEPS, {
            filter: function(soldier) {
                return soldier.memory.role === config.ROLES.SOLDIER_RANGED.NAME;
            }
        });
        
        if (rangedSoldiers.length > 0) {
            let closestRanged = creep.pos.findClosestByRange(rangedSoldiers);
            if (closestRanged && creep.pos.getRangeTo(closestRanged) > 3) {
                creep.moveTo(closestRanged, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.HEAL },
                    maxOps: 1000,
                    reusePath: 5
                });
            }
            return;
        }
        
        // 5. 没有目标，移动到房间中心
        let center = new RoomPosition(25, 25, room.name);
        if (creep.pos.getRangeTo(center) > 5) {
            creep.moveTo(center, {
                visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.HEAL },
                maxOps: 1000,
                reusePath: 5
            });
        }
    },
    
    /**
     * 执行待命任务
     * @param {Creep} creep - 治疗士兵对象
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