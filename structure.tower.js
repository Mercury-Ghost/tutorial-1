// structure.tower.js - Tower建筑管理
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有Tower的逻辑
     */
    run: function() {
        for (let structureId in Game.structures) {
            let structure = Game.structures[structureId];
            if (structure.structureType === STRUCTURE_TOWER) {
                this.runTower(structure);
            }
        }
    },
    
    /**
     * 运行单个Tower
     * @param {StructureTower} tower - Tower对象
     */
    runTower: function(tower) {
        // 保留最低能量用于防御
        if (tower.store[RESOURCE_ENERGY] < config.TOWER.THRESHOLDS.ENERGY_RESERVE) {
            return;
        }
        
        // 优先级：防御 > 治疗 > 维修
        if (this.defendRoom(tower)) {
            return;
        }
        
        if (this.healCreeps(tower)) {
            return;
        }
        
        if (config.ENERGY.FEATURES.TOWER_REPAIR) {
            this.repairStructures(tower);
        }
    },
    
    /**
     * 防御房间 - 攻击敌对单位
     * @param {StructureTower} tower - Tower对象
     * @returns {boolean} 是否执行了防御
     */
    defendRoom: function(tower) {
        let room = tower.room;
        let hostiles = room.find(FIND_HOSTILE_CREEPS);
        
        if (hostiles.length > 0) {
            let target = tower.pos.findClosestByRange(hostiles);
            
            if (target) {
                let result = tower.attack(target);
                if (result === OK) {
                    report.security(`${tower.room.name}的Tower攻击${target.name}`);
                    return true;
                }
            }
        }
        
        return false;
    },
    
    /**
     * 治疗友方单位
     * @param {StructureTower} tower - Tower对象
     * @returns {boolean} 是否执行了治疗
     */
    healCreeps: function(tower) {
        let room = tower.room;
        let injuredCreeps = room.find(FIND_MY_CREEPS, {
            filter: function(creep) { 
                return creep.hits < creep.hitsMax; 
            }
        });
        
        if (injuredCreeps.length > 0) {
            let target = tower.pos.findClosestByRange(injuredCreeps);
            
            if (target) {
                let result = tower.heal(target);
                if (result === OK) {
                    return true;
                }
            }
        }
        
        return false;
    },
    
    /**
     * 维修建筑
     * @param {StructureTower} tower - Tower对象
     * @returns {boolean} 是否执行了维修
     */
    repairStructures: function(tower) {
        let room = tower.room;
        
        // 检查Tower是否有足够能量进行维修
        if (tower.store[RESOURCE_ENERGY] < config.TOWER.THRESHOLDS.REPAIR_ENERGY) {
            return false;
        }
        
        let damagedStructures = room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                const importantStructures = [
                    STRUCTURE_TOWER,
                    STRUCTURE_SPAWN,
                    STRUCTURE_EXTENSION,
                    STRUCTURE_STORAGE,
                    STRUCTURE_CONTAINER,
                    STRUCTURE_ROAD
                ];
                
                if (!importantStructures.includes(structure.structureType)) {
                    return false;
                }
                
                return structure.hits < structure.hitsMax * config.STRUCTURES.HITS.REPAIR_THRESHOLD;
            }
        });
        
        if (damagedStructures.length > 0) {
            let target = tower.pos.findClosestByRange(damagedStructures);
            
            if (target) {
                let result = tower.repair(target);
                if (result === OK) {
                    return true;
                }
            }
        }
        
        return false;
    }
};