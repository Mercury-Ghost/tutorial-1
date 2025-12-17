// spawn.manager.js - 单位生成管理器
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');
const model = require('./model');

module.exports = {
    /**
     * 运行生成管理器
     */
    run: function() {
        for (let spawnName in Game.spawns) {
            let spawn = Game.spawns[spawnName];
            if (!spawn.spawning) {
                this.manageCreepGeneration(spawn);
            }
        }
    },

    /**
     * 管理单位生成
     * @param {StructureSpawn} spawn - Spawn对象
     */
    manageCreepGeneration: function(spawn) {
        let room = spawn.room;
        let roleCounts = utils.GAME.countRoles();
        
        // 紧急情况：如果没有Carrier，立即生成一个
        let currentCarriers = roleCounts[config.ROLES.CARRIER.NAME] || 0;
        if (currentCarriers === 0 && spawn.energy >= config.ROLES.CARRIER.CONFIG.MIN_ENERGY_EMERGENCY) {
            report.warn('检测到Carrier数量为0，立即生成应急Carrier', 'spawn.manager', room.name);
            let body = [CARRY, CARRY, MOVE];
            this.spawnCreep(spawn, config.ROLES.CARRIER.NAME, body);
            return;
        }
        
        // 检查军队生成需求
        if (Memory.army && Memory.army.toSpawn) {
            let spawnedArmy = this.spawnArmyUnits(spawn, Memory.army.toSpawn);
            if (spawnedArmy) {
                return; // 已生成军队单位，本次tick不再生成其他单位
            }
        }
        
        // 检查顺序按优先级
        const checkOrder = [
            config.ROLES.HARVESTER,
            config.ROLES.CARRIER,
            config.ROLES.SUPPLIER,
            config.ROLES.UPGRADER,
            config.ROLES.BUILDER,
            config.ROLES.REPAIRER
        ];
        
        for (let i = 0; i < checkOrder.length; i++) {
            let roleConfig = checkOrder[i];
            let currentCount = roleCounts[roleConfig.NAME] || 0;
            let needed = this.calculateRoleNeeded(room, roleConfig, currentCount);
            
            // 应用MAX限制
            let targetCount = Math.min(needed, roleConfig.MAX);
            
            if (currentCount < targetCount) {
                report.debug(`需要${roleConfig.NAME}: ${targetCount}名 (现有${currentCount}, 上限${roleConfig.MAX})`, 'spawn.manager', room.name);
                let body = this.selectOptimalBody(spawn, roleConfig);
                if (body) {
                    this.spawnCreep(spawn, roleConfig.NAME, body);
                    break; // 一次只生成一个
                }
            }
        }
    },
    
    /**
     * 生成军队单位
     * @param {StructureSpawn} spawn - Spawn对象
     * @param {Object} toSpawn - 需要生成的军队单位
     * @returns {boolean} 是否成功生成
     */
    spawnArmyUnits: function(spawn, toSpawn) {
        let room = spawn.room;
        let availableEnergy = room.energyAvailable;
        
        // 定义生成优先级：治疗 > 近战 > 远程 > 刺客
        const armyPriority = [
            { type: 'healer', config: config.ROLES.SOLDIER_HEALER, key: 'healer' },
            { type: 'melee', config: config.ROLES.SOLDIER_MELEE, key: 'melee' },
            { type: 'ranged', config: config.ROLES.SOLDIER_RANGED, key: 'ranged' },
            { type: 'claimer', config: config.ROLES.SOLDIER_CLAIMER, key: 'claimer' }
        ];
        
        // 按优先级生成
        for (let i = 0; i < armyPriority.length; i++) {
            let armyType = armyPriority[i];
            let needed = toSpawn[armyType.key] || 0;
            
            if (needed > 0) {
                report.debug(`需要${armyType.config.NAME}: ${needed}名`, 'spawn.manager', room.name);
                let body = this.selectOptimalBody(spawn, armyType.config);
                
                if (body && availableEnergy >= utils.GAME.calculateBodyCost(body)) {
                    let name = this.spawnCreep(spawn, armyType.config.NAME, body);
                    if (name) {
                        // 减少需要生成的数量
                        toSpawn[armyType.key]--;
                        return true;
                    }
                }
            }
        }
        
        return false;
    },

    /**
     * 选择最优身体部件
     * @param {StructureSpawn} spawn - Spawn对象
     * @param {Object} roleConfig - 角色配置
     * @returns {Array} 身体部件数组
     */
    selectOptimalBody: function(spawn, roleConfig) {
        // 如果不启用动态身体，使用第一个方案
        if (!config.ENERGY.FEATURES.DYNAMIC_BODIES) {
            return roleConfig.BODY_SCHEMAS[0].body;
        }
        
        let room = spawn.room;
        let availableEnergy = room.energyAvailable;
        
        if (roleConfig.BODY_SCHEMAS && roleConfig.BODY_SCHEMAS.length > 0) {
            // 找到能负担得起的最好的方案
            let bestSchema = null;
            for (let i = 0; i < roleConfig.BODY_SCHEMAS.length; i++) {
                let schema = roleConfig.BODY_SCHEMAS[i];
                let bodyCost = utils.GAME.calculateBodyCost(schema.body);
                if (availableEnergy >= bodyCost) {
                    bestSchema = schema;
                } else {
                    break; // 方案按minEnergy排序，遇到第一个负担不起的就停止
                }
            }
            
            if (bestSchema) {
                return bestSchema.body;
            }
        }
        
        // 回退到第一个方案
        return roleConfig.BODY_SCHEMAS[0].body;
    },

    /**
     * 计算角色需求数量
     * @param {Room} room - 房间对象
     * @param {Object} roleConfig - 角色配置
     * @param {number} currentCount - 当前数量
     * @returns {number} 需求数量
     */
    calculateRoleNeeded: function(room, roleConfig, currentCount) {
        switch(roleConfig.NAME) {
            case config.ROLES.HARVESTER.NAME:
                return model.calculateHarvestersNeeded(room);
            case config.ROLES.UPGRADER.NAME:
                return model.calculateUpgradersNeeded(room);
            case config.ROLES.BUILDER.NAME:
                return model.calculateBuildersNeeded(room);
            case config.ROLES.REPAIRER.NAME:
                return model.calculateRepairersNeeded(room);
            case config.ROLES.CARRIER.NAME:
                return model.calculateCarriersNeeded(room);
            case config.ROLES.SUPPLIER.NAME:
                return model.calculateSuppliersNeeded(room);
            default:
                return 1; // 默认至少需要1个
        }
    },

    /**
     * 检查是否需要维修者
     * @param {Room} room - 房间对象
     * @returns {boolean} 是否需要维修者
     */
    needRepairer: function(room) {
        if (!config.ENERGY.FEATURES.REPAIRER_BACKUP) {
            return false;
        }
        
        return model.calculateRepairersNeeded(room) > 0;
    },

    /**
     * 生成单位
     * @param {StructureSpawn} spawn - Spawn对象
     * @param {string} role - 角色名称
     * @param {Array} bodyParts - 身体部件数组
     * @returns {string|null} 生成的单位名称
     */
    spawnCreep: function(spawn, role, bodyParts) {
        let timestamp = Game.time.toString().slice(-4);
        let name = role.substring(0, 3) + config.GAME.MEMORY.NAME_SEPARATOR + timestamp;

        let memory = {
            role: role,
            working: false
        };

        // 如果是采集者，分配矿点和容器
        if (role === config.ROLES.HARVESTER.NAME) {
            const assignment = this.assignSourceAndContainers(spawn.room);
            if (assignment) {
                memory.assignedSourceId = assignment.sourceId;
                memory.assignedContainerIds = assignment.containerIds;
                report.info(`采集者${name}分配：矿点${assignment.sourceId.substring(0, 8)}...，容器${assignment.containerIds.length}个`, 'spawn.manager');
            }
        }
        
        // 如果是士兵，设置homeRoom
        if (role === config.ROLES.SOLDIER_MELEE.NAME ||
            role === config.ROLES.SOLDIER_RANGED.NAME ||
            role === config.ROLES.SOLDIER_HEALER.NAME ||
            role === config.ROLES.SOLDIER_CLAIMER.NAME) {
            memory.homeRoom = spawn.room.name;
            memory.mission = 'standby';
        }

        let result = spawn.spawnCreep(bodyParts, name, { memory: memory });

        if (result === OK) {
            let cost = utils.GAME.calculateBodyCost(bodyParts);
            report.spawn(`新单位：${role} - ${name}，部件：${bodyParts.length}个，成本：${cost}`, name);
            return name;
        } else if (result !== ERR_NOT_ENOUGH_ENERGY) {
            report.warn(`${role}生成失败，错误码：${result}`, 'spawn.manager', spawn.room.name);
        }
        return null;
    },

    /**
     * 为采集者分配矿点和容器
     * @param {Room} room - 房间对象
     * @returns {Object|null} 分配结果 {sourceId: string, containerIds: Array}
     */
    assignSourceAndContainers: function(room) {
        let sources = room.find(FIND_SOURCES);
        if (sources.length === 0) return null;
        
        let harvesters = _.filter(Game.creeps, function(creep) { 
            return creep.memory.role === config.ROLES.HARVESTER.NAME;
        });
        
        // 统计每个矿点的采集者数量
        let sourceAssignments = {};
        for (let i = 0; i < sources.length; i++) {
            sourceAssignments[sources[i].id] = {
                source: sources[i],
                harvesterCount: 0,
                // 预先计算该矿点附近的容器
                containers: this.findContainersNearSource(sources[i])
            };
        }
        
        // 统计已有分配
        for (let i = 0; i < harvesters.length; i++) {
            let harvester = harvesters[i];
            if (harvester.memory.assignedSourceId && sourceAssignments[harvester.memory.assignedSourceId]) {
                sourceAssignments[harvester.memory.assignedSourceId].harvesterCount++;
            }
        }
        
        // 找出采集者数量最少的矿点
        let minCount = Infinity;
        let bestSource = null;
        
        for (let sourceId in sourceAssignments) {
            let assignment = sourceAssignments[sourceId];
            if (assignment.harvesterCount < minCount) {
                minCount = assignment.harvesterCount;
                bestSource = assignment;
            }
        }
        
        if (!bestSource) return null;
        
        // 返回分配结果
        return {
            sourceId: bestSource.source.id,
            containerIds: bestSource.containers.map(c => c.id)
        };
    },
    
    /**
     * 查找矿点附近的容器（曼哈顿距离≤2）
     * @param {Source} source - 能量源
     * @returns {Array} 容器数组
     */
    findContainersNearSource: function(source) {
        const containers = source.room.find(FIND_STRUCTURES, {
            filter: function(structure) {
                if (structure.structureType !== STRUCTURE_CONTAINER) return false;
                // 计算曼哈顿距离
                const dx = Math.abs(structure.pos.x - source.pos.x);
                const dy = Math.abs(structure.pos.y - source.pos.y);
                return dx + dy <= 2;
            }
        });
        
        return containers;
    },
    
    /**
     * 为采集者分配矿点 - 确保每个矿点的采集者数量相同（旧函数，兼容用）
     * @param {Room} room - 房间对象
     * @returns {string|null} 矿点ID
     */
    assignSourceToHarvester: function(room) {
        // 使用新的分配函数，但只返回sourceId
        const assignment = this.assignSourceAndContainers(room);
        return assignment ? assignment.sourceId : null;
    }
};