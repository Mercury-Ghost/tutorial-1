// model.js - 动态生成模型
const config = require('./config');
const utils = require('./utils');

module.exports = {
    // 计算采集者需求数量
    calculateHarvestersNeeded: function(room) {
        const sources = utils.FIND.findEnergySources(room);
        let basePerSource = config.ROLES.HARVESTER.CONFIG.BASE_PER_SOURCE;
        
        // 早期阶段限制
        if (utils.ROOM.isEarlyStage(room)) {
            basePerSource = config.ROLES.HARVESTER.CONFIG.EARLY_STAGE_PER_SOURCE;
        }
        
        // 计算需要的采集者数量 - 确保每个矿点有相同数量的采集者
        let needed = Math.max(2, sources.length * basePerSource); // 至少每个矿点2个
        
        // 考虑能量富余情况
        const energyStatus = utils.ROOM.getRoomEnergyStatus(room);
        if (energyStatus.ratio > 0.8) {
            needed = Math.ceil(needed * config.ROLES.HARVESTER.CONFIG.ENERGY_SURPLUS_FACTOR);
        }
        
        // 控制器等级越高，需要的采集者越少（因为扩展设施增多）
        const controller = room.controller;
        if (controller && controller.level > 3) {
            needed = Math.max(sources.length * 2, needed - (controller.level - 3) * config.ROLES.HARVESTER.CONFIG.CONTROLLER_LEVEL_REDUCTION);
        }
        
        // 确保采集者数量是矿点数量的整数倍，以便平均分配
        if (sources.length > 0) {
            const perSource = Math.ceil(needed / sources.length);
            needed = perSource * sources.length;
        }
        
        return Math.min(needed, config.ROLES.HARVESTER.MAX);
    },
    
    // 计算升级者需求数量
    calculateUpgradersNeeded: function(room) {
        const controller = room.controller;
        if (!controller) return 0;
        
        let base = config.ROLES.UPGRADER.CONFIG.BASE;
        
        // 早期阶段限制
        if (utils.ROOM.isEarlyStage(room)) {
            return config.ROLES.UPGRADER.CONFIG.EARLY_STAGE;
        }
        
        // 能量富余程度
        const energyStatus = utils.ROOM.getRoomEnergyStatus(room);
        const energySurplus = Math.min(1, energyStatus.ratio * config.ROLES.UPGRADER.CONFIG.ENERGY_SURPLUS_MULTIPLIER);
        
        // 升级进度压力
        let progressPressure = 0;
        if (controller.progressTotal) {
            progressPressure = (controller.progressTotal - controller.progress) / controller.progressTotal;
        }
        
        // 动态公式
        base += Math.ceil(energySurplus * progressPressure * config.ROLES.UPGRADER.CONFIG.PROGRESS_PRESSURE_MULTIPLIER);
        
        // 控制器等级影响
        base += controller.level * config.ROLES.UPGRADER.CONFIG.CONTROLLER_LEVEL_FACTOR;
        
        // 有能量中心时适当增加升级者
        if (utils.ROOM.hasEnergyHub(room) && energyStatus.storage > config.ROLES.UPGRADER.CONFIG.STORAGE_ENERGY_THRESHOLD) {
            base += 1;
        }
        
        return Math.max(1, Math.min(base, config.ROLES.UPGRADER.MAX));
    },
    
    // 计算建造者需求数量
    calculateBuildersNeeded: function(room) {
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        
        if (constructionSites.length === 0) {
            return 0; // 没有工地就不要建造者
        }
        
        let base = Math.ceil(constructionSites.length / config.ROLES.BUILDER.CONFIG.SITES_PER_BUILDER);
        
        // 早期阶段限制
        if (utils.ROOM.isEarlyStage(room)) {
            base = Math.min(config.ROLES.BUILDER.CONFIG.EARLY_STAGE_MAX, base);
        }
        
        return Math.min(base, config.ROLES.BUILDER.MAX);
    },
    
    // 计算维修者需求数量
    calculateRepairersNeeded: function(room) {
        const towers = room.find(FIND_MY_STRUCTURES, {
            filter: s => s.structureType === STRUCTURE_TOWER
        });
        
        // 早期没有Tower时需要维修者
        if (towers.length === 0) {
            // 检查是否有损坏建筑
            const damagedStructures = utils.FIND.findDamagedStructures(room);
            if (damagedStructures.length > 0) {
                return Math.min(
                    config.ROLES.REPAIRER.CONFIG.EARLY_STAGE_MAX,
                    Math.ceil(damagedStructures.length / config.ROLES.REPAIRER.CONFIG.DAMAGED_STRUCTURES_PER_REPAIRER)
                );
            }
            return 0;
        }
        
        // 有Tower但能量不足时需要维修者
        let effectiveTowers = 0;
        for (let tower of towers) {
            if (tower.store && tower.store[RESOURCE_ENERGY] >= config.TOWER.THRESHOLDS.REPAIR_ENERGY) {
                effectiveTowers++;
            }
        }
        
        if (effectiveTowers === 0) {
            const damagedStructures = utils.FIND.findDamagedStructures(room);
            return Math.min(config.ROLES.REPAIRER.CONFIG.EARLY_STAGE_MAX, 
                          Math.ceil(damagedStructures.length / config.ROLES.REPAIRER.CONFIG.DAMAGED_STRUCTURES_PER_REPAIRER));
        }
        
        // Tower能工作，不需要维修者
        return 0;
    },
    
    // 计算搬运者需求数量
    calculateCarriersNeeded: function(room) {
        // 检查是否有能量中心
        if (!utils.ROOM.hasEnergyHub(room)) {
            return 0; // 没有能量中心就不需要搬运者
        }
        
        const energyStatus = utils.ROOM.getRoomEnergyStatus(room);
        const sources = utils.FIND.findEnergySources(room);
        const containers = utils.FIND.findEnergyContainers(room, true); // 排除能量中心容器
        
        // 基础搬运者数量 - 每个矿点至少1个搬运者
        let base = sources.length * 2;
        
        // 容器饱和程度影响
        let containerUrgency = 0;
        for (let container of containers) {
            const ratio = container.store[RESOURCE_ENERGY] / container.store.getCapacity(RESOURCE_ENERGY);
            if (ratio > config.ENERGY.THRESHOLDS.CONTAINER_FULL) {
                containerUrgency += 2;
            } else if (ratio > 0.5) {
                containerUrgency += 1;
            }
        }
        
        base += Math.floor(containerUrgency * config.ROLES.CARRIER.CONFIG.CONTAINER_URGENCY_FACTOR);
        
        // 能量中心需求程度
        const hubStructures = utils.FIND.findEnergyHubStructures(room);
        if (hubStructures.length > 0) {
            base += hubStructures.length * config.ROLES.CARRIER.CONFIG.HUB_STRUCTURES_FACTOR;
        }
        
        // 房间能量水平影响
        if (energyStatus.ratio > 0.7) {
            base += 2;
        } else if (energyStatus.ratio > 0.4) {
            base += 1;
        }
        
        // 早期阶段限制
        if (utils.ROOM.isEarlyStage(room)) {
            base = Math.min(config.ROLES.CARRIER.CONFIG.EARLY_STAGE_MAX, base);
        }
        
        // 应用最大值限制
        return Math.max(sources.length, Math.min(Math.ceil(base), config.ROLES.CARRIER.MAX));
    },
    
    // 计算供给者需求数量
    calculateSuppliersNeeded: function(room) {
        let baseNeeded = 0;
        
        // 根据建筑数量调整
        let extensions = room.find(FIND_MY_STRUCTURES, {
            filter: { structureType: STRUCTURE_EXTENSION }
        });
        
        let towers = room.find(FIND_STRUCTURES, {
            filter: { structureType: STRUCTURE_TOWER }
        });
        
        // 每10个扩展或每3个塔增加1个供给者
        baseNeeded += Math.floor(extensions.length / config.ROLES.SUPPLIER.CONFIG.EXTENSIONS_PER_SUPPLIER);
        baseNeeded += Math.floor(towers.length / config.ROLES.SUPPLIER.CONFIG.TOWERS_PER_SUPPLIER);
        
        // 限制范围
        return Math.max(config.ROLES.SUPPLIER.CONFIG.MIN_COUNT, 
                       Math.min(baseNeeded, config.ROLES.SUPPLIER.MAX));
    },
    
    // 获取最优身体部件
    getOptimalBody: function(role, room) {
        const energyAvailable = room.energyAvailable;
        const earlyStage = utils.ROOM.isEarlyStage(room);
        
        switch(role) {
            case config.ROLES.HARVESTER.NAME:
                return this._selectBodyForEnergy(
                    earlyStage ? config.BODY_PARTS.HARVESTER_EARLY : config.BODY_PARTS.HARVESTER_LATE, 
                    energyAvailable
                );
                
            case config.ROLES.UPGRADER.NAME:
                return this._selectBodyForEnergy(
                    earlyStage ? config.BODY_PARTS.UPGRADER_EARLY : config.BODY_PARTS.UPGRADER_LATE, 
                    energyAvailable
                );
                
            case config.ROLES.BUILDER.NAME:
                return this._selectBodyForEnergy(config.BODY_PARTS.BUILDER, energyAvailable);
                
            case config.ROLES.REPAIRER.NAME:
                return this._selectBodyForEnergy(config.BODY_PARTS.REPAIRER, energyAvailable);
                
            case config.ROLES.CARRIER.NAME:
                return this._selectBodyForEnergy(config.BODY_PARTS.CARRIER, energyAvailable);
                
            default:
                return [WORK, CARRY, MOVE];
        }
    },
    
    // 根据可用能量选择身体部件
    _selectBodyForEnergy: function(bodyConfigs, energyAvailable) {
        for (let config of bodyConfigs) {
            if (energyAvailable >= config.energy) {
                return config.body;
            }
        }
        return bodyConfigs[bodyConfigs.length - 1].body;
    }
};