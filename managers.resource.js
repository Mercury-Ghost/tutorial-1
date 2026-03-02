// 资源管理和分配

const config = require('./config.index');
const logger = require('./system.logger');

class ResourceManager {
    constructor() {
        this.resourceStatus = {};
        this.lastUpdate = {};
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        this.resourceStatus[roomName] = {};
        this.lastUpdate[roomName] = 0;
        logger.info(`Initialized resource manager for ${roomName}`, roomName);
    }
    
    // 运行
    run(room) {
        this.update(room);
        this.manageResources(room);
    }
    
    // 更新
    update(room) {
        const roomName = room.name;
        
        // 检查是否需要更新
        if (Game.time - this.lastUpdate[roomName] < config.room.containerCheckInterval) {
            return;
        }
        
        this.lastUpdate[roomName] = Game.time;
        
        // 更新资源状态
        this.updateResourceStatus(room);
    }
    
    // 更新资源状态
    updateResourceStatus(room) {
        const roomName = room.name;
        
        // 检查能量
        const energyStatus = this.checkEnergy(room);
        
        // 检查矿物
        const mineralStatus = this.checkMinerals(room);
        
        // 检查其他资源
        const otherResourcesStatus = this.checkOtherResources(room);
        
        this.resourceStatus[roomName] = {
            energy: energyStatus,
            minerals: mineralStatus,
            other: otherResourcesStatus,
            lastUpdate: Game.time,
        };
    }
    
    // 检查能量
    checkEnergy(room) {
        // 检查spawn和extension
        const spawns = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_SPAWN } });
        const extensions = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } });
        
        let spawnEnergy = 0;
        let extensionEnergy = 0;
        let spawnCapacity = 0;
        let extensionCapacity = 0;
        
        spawns.forEach(spawn => {
            spawnEnergy += spawn.energy;
            spawnCapacity += spawn.energyCapacity;
        });
        
        extensions.forEach(extension => {
            extensionEnergy += extension.energy;
            extensionCapacity += extension.energyCapacity;
        });
        
        // 检查storage
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        let storageEnergy = 0;
        let storageCapacity = 0;
        
        storages.forEach(storage => {
            storageEnergy += storage.store.getUsedCapacity(RESOURCE_ENERGY);
            storageCapacity += storage.store.getCapacity(RESOURCE_ENERGY);
        });
        
        // 检查container
        const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
        let containerEnergy = 0;
        let containerCapacity = 0;
        
        containers.forEach(container => {
            containerEnergy += container.store.getUsedCapacity(RESOURCE_ENERGY);
            containerCapacity += container.store.getCapacity(RESOURCE_ENERGY);
        });
        
        // 检查link
        const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
        let linkEnergy = 0;
        let linkCapacity = 0;
        
        links.forEach(link => {
            linkEnergy += link.energy;
            linkCapacity += link.energyCapacity;
        });
        
        // 计算总量
        const totalEnergy = spawnEnergy + extensionEnergy + storageEnergy + containerEnergy + linkEnergy;
        const totalCapacity = spawnCapacity + extensionCapacity + storageCapacity + containerCapacity + linkCapacity;
        const totalPercentage = totalCapacity > 0 ? (totalEnergy / totalCapacity) * 100 : 0;
        
        return {
            spawn: {
                energy: spawnEnergy,
                capacity: spawnCapacity,
                percentage: spawnCapacity > 0 ? (spawnEnergy / spawnCapacity) * 100 : 0,
            },
            extension: {
                energy: extensionEnergy,
                capacity: extensionCapacity,
                percentage: extensionCapacity > 0 ? (extensionEnergy / extensionCapacity) * 100 : 0,
            },
            storage: {
                energy: storageEnergy,
                capacity: storageCapacity,
                percentage: storageCapacity > 0 ? (storageEnergy / storageCapacity) * 100 : 0,
            },
            container: {
                energy: containerEnergy,
                capacity: containerCapacity,
                percentage: containerCapacity > 0 ? (containerEnergy / containerCapacity) * 100 : 0,
            },
            link: {
                energy: linkEnergy,
                capacity: linkCapacity,
                percentage: linkCapacity > 0 ? (linkEnergy / linkCapacity) * 100 : 0,
            },
            total: {
                energy: totalEnergy,
                capacity: totalCapacity,
                percentage: totalPercentage,
            },
        };
    }
    
    // 检查矿物
    checkMinerals(room) {
        const minerals = room.find(FIND_MINERALS);
        const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        
        const mineralStatus = {};
        
        minerals.forEach(mineral => {
            const mineralType = mineral.mineralType;
            let storedAmount = 0;
            
            // 检查storage
            storages.forEach(storage => {
                storedAmount += storage.store.getUsedCapacity(mineralType) || 0;
            });
            
            // 检查container
            containers.forEach(container => {
                storedAmount += container.store.getUsedCapacity(mineralType) || 0;
            });
            
            mineralStatus[mineralType] = {
                amount: storedAmount,
                density: mineral.density,
                pos: mineral.pos,
            };
        });
        
        return mineralStatus;
    }
    
    // 检查其他资源
    checkOtherResources(room) {
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        const terminals = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_TERMINAL } });
        
        const otherResources = {};
        
        // 检查storage中的其他资源
        storages.forEach(storage => {
            for (const [resourceType, amount] of Object.entries(storage.store)) {
                if (resourceType !== RESOURCE_ENERGY) {
                    otherResources[resourceType] = (otherResources[resourceType] || 0) + amount;
                }
            }
        });
        
        // 检查terminal中的资源
        terminals.forEach(terminal => {
            for (const [resourceType, amount] of Object.entries(terminal.store)) {
                otherResources[resourceType] = (otherResources[resourceType] || 0) + amount;
            }
        });
        
        return otherResources;
    }
    
    // 管理资源
    manageResources(room) {
        const roomName = room.name;
        const resourceStatus = this.resourceStatus[roomName] || this.updateResourceStatus(room);
        
        // 检查能量状态
        this.manageEnergy(room, resourceStatus.energy);
        
        // 检查矿物状态
        this.manageMinerals(room, resourceStatus.minerals);
        
        // 实现能量预算系统
        this.energyBudgetSystem(room, resourceStatus.energy);
    }
    
    // 管理能量
    manageEnergy(room, energyStatus) {
        const spawnEnergy = energyStatus.spawn.energy;
        const spawnCapacity = energyStatus.spawn.capacity;
        const storageEnergy = energyStatus.storage.energy;
        const totalEnergy = energyStatus.total.energy;
        const totalCapacity = energyStatus.total.capacity;
        
        // 检查spawn能量是否充足
        if (spawnEnergy < spawnCapacity * 0.5) {
            // 需要补充能量到spawn
            logger.debug(`Spawn energy low: ${spawnEnergy}/${spawnCapacity}`, room.name);
        }
        
        // 检查storage能量是否充足
        if (storageEnergy < config.resource.energyThreshold.storage) {
            // 需要增加采集
            logger.debug(`Storage energy low: ${storageEnergy}/${config.resource.energyThreshold.storage}`, room.name);
        }
        
        // 检查总体能量状态
        if (totalEnergy < totalCapacity * 0.3) {
            // 能量严重不足
            logger.warn(`Total energy low: ${totalEnergy}/${totalCapacity} (${Math.round(totalEnergy/totalCapacity*100)}%)`, room.name);
        } else if (totalEnergy > totalCapacity * 0.8) {
            // 能量充足
            logger.debug(`Total energy sufficient: ${totalEnergy}/${totalCapacity} (${Math.round(totalEnergy/totalCapacity*100)}%)`, room.name);
        }
    }
    
    // 能量预算系统
    energyBudgetSystem(room, energyStatus) {
        const roomName = room.name;
        const controllerLevel = room.controller ? room.controller.level : 0;
        const totalEnergy = energyStatus.total.energy;
        const storageEnergy = energyStatus.storage.energy;
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        const damagedStructures = room.find(FIND_MY_STRUCTURES, {
            filter: structure => structure.hits < structure.hitsMax * 0.8 && 
                                structure.structureType !== STRUCTURE_WALL && 
                                structure.structureType !== STRUCTURE_RAMPART
        });
        
        // 计算能量预算
        const budget = {
            spawn: 0,
            extension: 0,
            tower: 0,
            upgrader: 0,
            builder: 0,
            repair: 0
        };
        
        // 基础预算分配
        budget.spawn = room.find(FIND_MY_SPAWNS).length * 300;
        budget.extension = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } }).length * 50;
        budget.tower = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } }).length * 1000;
        
        // 根据房间状态调整预算
        if (controllerLevel < 4) {
            // 低等级房间优先升级
            budget.upgrader = Math.min(storageEnergy * 0.5, 10000);
        } else if (controllerLevel >= 6) {
            // 高等级房间平衡发展
            budget.upgrader = Math.min(storageEnergy * 0.3, 20000);
        }
        
        // 根据建造需求调整预算
        if (constructionSites.length > 0) {
            budget.builder = Math.min(storageEnergy * 0.3, 15000);
        }
        
        // 根据维修需求调整预算
        if (damagedStructures.length > 0) {
            budget.repair = Math.min(storageEnergy * 0.2, 10000);
        }
        
        // 存储预算
        if (!Memory.rooms) {
            Memory.rooms = {};
        }
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        
        Memory.rooms[roomName].energyBudget = budget;
        
        logger.debug(`Energy budget for ${roomName}: ${JSON.stringify(budget)}`, roomName);
    }
    
    // 智能升级策略
    calculateUpgradeStrategy(room) {
        const roomName = room.name;
        const controller = room.controller;
        if (!controller) return;
        
        const energyStatus = this.resourceStatus[roomName] ? this.resourceStatus[roomName].energy : this.updateResourceStatus(room).energy;
        const storageEnergy = energyStatus.storage.energy;
        const controllerLevel = controller.level;
        const progress = controller.progress;
        const progressTotal = controller.progressTotal;
        
        // 计算升级所需时间和能量
        const estimatedEnergyNeeded = progressTotal - progress;
        const upgradeRate = 100; // 假设每个升级者每秒提供100能量
        const estimatedTime = Math.ceil(estimatedEnergyNeeded / upgradeRate);
        
        // 制定升级策略
        let strategy = 'normal';
        if (storageEnergy > 50000 && controllerLevel < 6) {
            // 能量充足，加速升级
            strategy = 'accelerated';
        } else if (storageEnergy < 5000) {
            // 能量不足，减缓升级
            strategy = 'conservative';
        }
        
        // 存储升级策略
        if (!Memory.rooms) {
            Memory.rooms = {};
        }
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        
        Memory.rooms[roomName].upgradeStrategy = {
            strategy: strategy,
            estimatedEnergyNeeded: estimatedEnergyNeeded,
            estimatedTime: estimatedTime,
            storageEnergy: storageEnergy,
            lastUpdate: Game.time
        };
        
        logger.debug(`Upgrade strategy for ${roomName}: ${strategy} (${estimatedEnergyNeeded} energy needed)`, roomName);
        
        return strategy;
    }
    
    // 建筑能量优先级
    getBuildingEnergyPriority(room, structure) {
        if (!structure) return 999;
        
        // 基础优先级
        const basePriority = {
            'spawn': 1,
            'extension': 2,
            'tower': 3,
            'storage': 4,
            'link': 5,
            'container': 6,
            'road': 7,
            'wall': 8,
            'rampart': 8
        };
        
        let priority = basePriority[structure.structureType] || 9;
        
        // 根据建筑状态调整优先级
        if (structure.hits < structure.hitsMax * 0.3) {
            // 严重损坏，提高优先级
            priority -= 2;
        } else if (structure.hits < structure.hitsMax * 0.6) {
            // 中度损坏，提高优先级
            priority -= 1;
        }
        
        // 根据建筑重要性调整优先级
        if (structure.structureType === 'tower') {
            const energy = structure.energy;
            if (energy < structure.energyCapacity * 0.2) {
                // Tower能量不足，提高优先级
                priority = 2;
            }
        }
        
        return Math.max(1, priority);
    }
    
    // 管理矿物
    manageMinerals(room, mineralStatus) {
        // 暂时只记录矿物状态
        for (const [mineralType, status] of Object.entries(mineralStatus)) {
            if (status.amount > 1000) {
                logger.debug(`Mineral ${mineralType} stored: ${status.amount}`, room.name);
            }
        }
    }
    
    // 获取资源状态
    getResourceStatus(room) {
        const roomName = room.name;
        
        if (Game.time - this.lastUpdate[roomName] < config.room.containerCheckInterval) {
            return this.resourceStatus[roomName];
        }
        
        return this.updateResourceStatus(room);
    }
    
    // 分配资源
    allocateResources(room, request) {
        const roomName = room.name;
        const resourceStatus = this.resourceStatus[roomName] || this.updateResourceStatus(room);
        
        const { resourceType, amount, purpose } = request;
        
        // 检查资源是否足够
        if (resourceType === RESOURCE_ENERGY) {
            const totalEnergy = resourceStatus.energy.total.energy;
            
            if (totalEnergy >= amount) {
                logger.debug(`Allocated ${amount} energy for ${purpose}`, room.name);
                return true;
            } else {
                logger.warn(`Insufficient energy for ${purpose}: ${totalEnergy}/${amount}`, room.name);
                return false;
            }
        } else {
            // 检查其他资源
            const storedAmount = resourceStatus.other[resourceType] || 0;
            
            if (storedAmount >= amount) {
                logger.debug(`Allocated ${amount} ${resourceType} for ${purpose}`, room.name);
                return true;
            } else {
                logger.warn(`Insufficient ${resourceType} for ${purpose}: ${storedAmount}/${amount}`, room.name);
                return false;
            }
        }
    }
    
    // 紧急资源请求
    emergencyResourceRequest(room, resourceType, amount) {
        return this.allocateResources(room, {
            resourceType: resourceType,
            amount: amount,
            purpose: 'emergency',
            priority: 1,
        });
    }
}

// 导出单例
module.exports = new ResourceManager;