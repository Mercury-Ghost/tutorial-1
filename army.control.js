// army.control.js - 军队控制和编队管理
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行军队控制
     */
    run: function() {
        // 每5个tick运行一次军队逻辑
        if (Game.time % 5 === 0) {
            this.manageArmy();
        }
        
        // 运行所有士兵
        this.runSoldiers();
    },
    
    /**
     * 管理军队生成和编队
     */
    manageArmy: function() {
        // 检查是否有进攻目标
        let targetRoom = this.getAttackTarget();
        
        if (!targetRoom) {
            // 没有目标，解散军队或待命
            this.setSoldiersToStandby();
            return;
        }
        
        // 检查军队编队是否完整
        if (!this.isArmyFormed(targetRoom)) {
            // 军队不完整，开始或继续生成
            this.formArmySquad(targetRoom);
        } else {
            // 军队已编队，开始进攻
            this.commandArmyAttack(targetRoom);
        }
        
        // 更新军队状态
        this.updateArmyStatus();
    },
    
    /**
     * 获取进攻目标房间
     * @returns {string|null} 目标房间名称
     */
    getAttackTarget: function() {
        // 优先检查内存中的目标
        if (Memory.army && Memory.army.targetRoom) {
            return Memory.army.targetRoom;
        }
        
        // 检查是否有红色旗帜标记的房间
        for (let flagName in Game.flags) {
            let flag = Game.flags[flagName];
            if (flag.color === config.ARMY.TARGET_FLAG.COLOR && 
                flag.secondaryColor === config.ARMY.TARGET_FLAG.SECONDARY_COLOR) {
                // 将旗帜位置设置为目标房间
                Memory.army = Memory.army || {};
                Memory.army.targetRoom = flag.pos.roomName;
                return flag.pos.roomName;
            }
        }
        
        return null;
    },
    
    /**
     * 设置进攻目标房间
     * @param {string} roomName - 目标房间名称
     */
    setAttackTarget: function(roomName) {
        Memory.army = Memory.army || {};
        Memory.army.targetRoom = roomName;
        Memory.army.attackStarted = false;
        Memory.army.formationComplete = false;
        Memory.army.squads = {};
        
        report.army(`设置进攻目标: ${roomName}`);
    },
    
    /**
     * 清除进攻目标
     */
    clearAttackTarget: function() {
        if (Memory.army) {
            delete Memory.army.targetRoom;
            delete Memory.army.attackStarted;
            delete Memory.army.formationComplete;
            report.army('清除进攻目标');
        }
    },
    
    /**
     * 检查军队编队是否完整
     * @param {string} targetRoom - 目标房间
     * @returns {boolean} 编队是否完整
     */
    isArmyFormed: function(targetRoom) {
        if (!Memory.army || !Memory.army.formationComplete) {
            return false;
        }
        
        // 获取需要的士兵数量
        let needed = this.calculateNeededSoldiers(targetRoom);
        
        // 统计现有士兵数量
        let current = {
            melee: 0,
            ranged: 0,
            healer: 0,
            claimer: 0
        };
        
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            switch(creep.memory.role) {
                case config.ROLES.SOLDIER_MELEE.NAME:
                    current.melee++;
                    break;
                case config.ROLES.SOLDIER_RANGED.NAME:
                    current.ranged++;
                    break;
                case config.ROLES.SOLDIER_HEALER.NAME:
                    current.healer++;
                    break;
                case config.ROLES.SOLDIER_CLAIMER.NAME:
                    current.claimer++;
                    break;
            }
        }
        
        // 检查是否达到需求
        return current.melee >= needed.melee &&
               current.ranged >= needed.ranged &&
               current.healer >= needed.healer &&
               current.claimer >= needed.claimer;
    },
    
    /**
     * 计算需要的士兵数量
     * @param {string} targetRoom - 目标房间
     * @returns {Object} 需要的士兵数量
     */
    calculateNeededSoldiers: function(targetRoom) {
        // 根据目标房间的控制器等级决定兵力
        let room = Game.rooms[targetRoom];
        let controllerLevel = 0;
        
        if (room && room.controller) {
            controllerLevel = room.controller.level;
        }
        
        // 使用配置中的基础数量
        let needed = {
            melee: config.ARMY.CALCULATION.BASE.MELEE,
            ranged: config.ARMY.CALCULATION.BASE.RANGED,
            healer: config.ARMY.CALCULATION.BASE.HEALER,
            claimer: config.ARMY.CALCULATION.BASE.CLAIMER
        };
        
        // 根据控制器等级调整兵力
        if (controllerLevel >= 3) {
            const adjustment = config.ARMY.CALCULATION.CONTROLLER_LEVEL_ADJUSTMENT.LEVEL_3;
            needed.melee += adjustment.melee;
            needed.ranged += adjustment.ranged;
            needed.healer += adjustment.healer;
        }
        
        if (controllerLevel >= 5) {
            const adjustment = config.ARMY.CALCULATION.CONTROLLER_LEVEL_ADJUSTMENT.LEVEL_5;
            needed.melee += adjustment.melee;
            needed.ranged += adjustment.ranged;
            needed.healer += adjustment.healer;
        }
        
        return needed;
    },
    
    /**
     * 组建军队小队
     * @param {string} targetRoom - 目标房间
     */
    formArmySquad: function(targetRoom) {
        // 计算需要的士兵
        let needed = this.calculateNeededSoldiers(targetRoom);
        
        // 统计现有士兵
        let current = {
            melee: 0,
            ranged: 0,
            healer: 0,
            claimer: 0
        };
        
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            switch(creep.memory.role) {
                case config.ROLES.SOLDIER_MELEE.NAME:
                    current.melee++;
                    break;
                case config.ROLES.SOLDIER_RANGED.NAME:
                    current.ranged++;
                    break;
                case config.ROLES.SOLDIER_HEALER.NAME:
                    current.healer++;
                    break;
                case config.ROLES.SOLDIER_CLAIMER.NAME:
                    current.claimer++;
                    break;
            }
        }
        
        // 检查需要生成哪些士兵
        let toSpawn = {
            melee: Math.max(0, needed.melee - current.melee),
            ranged: Math.max(0, needed.ranged - current.ranged),
            healer: Math.max(0, needed.healer - current.healer),
            claimer: Math.max(0, needed.claimer - current.claimer)
        };
        
        // 生成士兵（这里只是标记需要生成，实际生成由spawn.manager处理）
        Memory.army = Memory.army || {};
        Memory.army.toSpawn = toSpawn;
        
        // 检查是否完成编队
        if (toSpawn.melee === 0 && toSpawn.ranged === 0 && 
            toSpawn.healer === 0 && toSpawn.claimer === 0) {
            Memory.army.formationComplete = true;
            report.army(`编队完成，准备进攻 ${targetRoom}`);
        } else {
            report.army(`正在编队: 近战${current.melee}/${needed.melee}, 远程${current.ranged}/${needed.ranged}, 治疗${current.healer}/${needed.healer}, 刺客${current.claimer}/${needed.claimer}`);
        }
    },
    
    /**
     * 命令军队进攻
     * @param {string} targetRoom - 目标房间
     */
    commandArmyAttack: function(targetRoom) {
        if (!Memory.army.attackStarted) {
            report.army(`开始进攻 ${targetRoom}!`);
            Memory.army.attackStarted = true;
        }
        
        // 将目标房间信息传递给所有士兵
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (this.isSoldier(creep)) {
                creep.memory.targetRoom = targetRoom;
                creep.memory.mission = 'attack';
            }
        }
    },
    
    /**
     * 设置士兵为待命状态
     */
    setSoldiersToStandby: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (this.isSoldier(creep)) {
                creep.memory.mission = 'standby';
                delete creep.memory.targetRoom;
                
                // 待命时返回基地
                if (creep.room.name !== creep.memory.homeRoom) {
                    const utils = require('utils');
                    utils.CREEP.returnToBase(creep, creep.memory.homeRoom);
                }
            }
        }
    },
    
    /**
     * 检查是否是士兵
     * @param {Creep} creep - 单位
     * @returns {boolean} 是否是士兵
     */
    isSoldier: function(creep) {
        return creep.memory.role === config.ROLES.SOLDIER_MELEE.NAME ||
               creep.memory.role === config.ROLES.SOLDIER_RANGED.NAME ||
               creep.memory.role === config.ROLES.SOLDIER_HEALER.NAME ||
               creep.memory.role === config.ROLES.SOLDIER_CLAIMER.NAME;
    },
    
    /**
     * 运行所有士兵
     */
    runSoldiers: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            switch(creep.memory.role) {
                case config.ROLES.SOLDIER_MELEE.NAME:
                    require('soldier.melee').runSoldier(creep);
                    break;
                case config.ROLES.SOLDIER_RANGED.NAME:
                    require('soldier.ranged').runSoldier(creep);
                    break;
                case config.ROLES.SOLDIER_HEALER.NAME:
                    require('soldier.healer').runSoldier(creep);
                    break;
                case config.ROLES.SOLDIER_CLAIMER.NAME:
                    require('soldier.claimer').runSoldier(creep);
                    break;
            }
        }
    },
    
    /**
     * 更新军队状态
     */
    updateArmyStatus: function() {
        let stats = {
            total: 0,
            melee: 0,
            ranged: 0,
            healer: 0,
            claimer: 0
        };
        
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (this.isSoldier(creep)) {
                stats.total++;
                switch(creep.memory.role) {
                    case config.ROLES.SOLDIER_MELEE.NAME:
                        stats.melee++;
                        break;
                    case config.ROLES.SOLDIER_RANGED.NAME:
                        stats.ranged++;
                        break;
                    case config.ROLES.SOLDIER_HEALER.NAME:
                        stats.healer++;
                        break;
                    case config.ROLES.SOLDIER_CLAIMER.NAME:
                        stats.claimer++;
                        break;
                }
            }
        }
        
        // 每100ticks报告一次
        if (Game.time % 100 === 0) {
            report.debug(`军队状态: 总数: ${stats.total}, 近战: ${stats.melee}, 远程: ${stats.ranged}, 治疗: ${stats.healer}, 刺客: ${stats.claimer}`, 'army.control');
        }
        
        Memory.armyStats = {
            lastUpdate: Game.time,
            stats: stats
        };
    }
};