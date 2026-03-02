// 物流系统管理，处理container和link识别与分配

const config = require('./config.index');
const logger = require('./system.logger');
const logisticsUtils = require('./utils.logistics');

class LogisticsManager {
    constructor() {
        this.roomLogistics = {};
        this.lastUpdate = {};
    }
    
    // 初始化物流系统
    init(room) {
        const roomName = room.name;
        this.roomLogistics[roomName] = {};
        this.lastUpdate[roomName] = 0;
        
        this.update(room);
        logger.info(`Initialized logistics system for ${roomName}`, roomName);
    }
    
    // 更新物流系统
    update(room) {
        const roomName = room.name;
        
        // 检查是否需要更新
        if (Game.time - this.lastUpdate[roomName] < config.room.logisticsUpdateInterval) {
            return;
        }
        
        // 更新物流信息
        const logisticsInfo = logisticsUtils.getRoomLogisticsInfo(room);
        this.roomLogistics[roomName] = logisticsInfo;
        this.lastUpdate[roomName] = Game.time;
        
        // 处理link转运
        this.processLinkTransfers(room);
    }
    
    // 处理link转运
    processLinkTransfers(room) {
        const logisticsInfo = this.roomLogistics[room.name] || logisticsUtils.getRoomLogisticsInfo(room);
        
        if (logisticsInfo.linkRoutes && logisticsInfo.linkRoutes.length > 0) {
            logisticsInfo.linkRoutes.forEach(route => {
                if (route.useLink) {
                    if (route.linkTo) {
                        const fromLink = Game.getObjectById(route.from.id);
                        const toLink = Game.getObjectById(route.linkTo);
                        
                        if (fromLink && toLink) {
                            logisticsUtils.transferEnergyByLink(fromLink, toLink);
                        }
                    } else if (route.linkFrom) {
                        const fromLink = Game.getObjectById(route.linkFrom);
                        const toLink = Game.getObjectById(route.to.id);
                        
                        if (fromLink && toLink) {
                            logisticsUtils.transferEnergyByLink(fromLink, toLink);
                        }
                    }
                }
            });
        }
    }
    
    // 为采集者分配矿点
    assignSourceToHarvester(room, creep) {
        const sourceId = logisticsUtils.assignSourceToHarvester(room);
        if (sourceId) {
            creep.memory.targetSource = sourceId;
            
            // 查找对应的container
            const logisticsInfo = this.roomLogistics[room.name] || logisticsUtils.getRoomLogisticsInfo(room);
            const container = logisticsInfo.sourceContainers.find(c => c.targetId === sourceId);
            if (container) {
                creep.memory.targetContainer = container.id;
            }
            
            logger.debug(`Assigned source ${sourceId} to harvester ${creep.name}`, room.name);
        }
    }
    
    // 为转运者分配物流线路
    assignRouteToCarrier(room, creep) {
        const route = logisticsUtils.assignRouteToCarrier(room);
        if (route) {
            creep.memory.routeId = route.id;
            creep.memory.route = route;
            
            logger.debug(`Assigned route ${route.id} to carrier ${creep.name}`, room.name);
        }
    }
    
    // 为供给者分配任务
    assignTaskToSupplier(room, creep) {
        const logisticsInfo = this.roomLogistics[room.name] || logisticsUtils.getRoomLogisticsInfo(room);
        const centralStorage = logisticsInfo.centralStorage;
        
        if (centralStorage) {
            creep.memory.centralStorage = centralStorage.id;
            
            // 查找需要能量的建筑
            const structuresNeedingEnergy = this.findStructuresNeedingEnergy(room);
            if (structuresNeedingEnergy.length > 0) {
                creep.memory.targetStructures = structuresNeedingEnergy.map(s => s.id);
            }
            
            logger.debug(`Assigned supplier task to ${creep.name}`, room.name);
        }
    }
    
    // 查找需要能量的建筑
    findStructuresNeedingEnergy(room) {
        const structures = [];
        
        // 查找spawn和extension
        const spawnsAndExtensions = room.find(FIND_MY_STRUCTURES, {
            filter: structure => {
                return (structure.structureType === STRUCTURE_SPAWN || 
                        structure.structureType === STRUCTURE_EXTENSION) && 
                       structure.energy < structure.energyCapacity;
            }
        });
        structures.push(...spawnsAndExtensions);
        
        // 查找tower
        const towers = room.find(FIND_MY_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_TOWER && 
                       structure.energy < structure.energyCapacity * 0.5;
            }
        });
        structures.push(...towers);
        
        // 查找link
        const links = room.find(FIND_STRUCTURES, {
            filter: structure => {
                return structure.structureType === STRUCTURE_LINK && 
                       structure.energy < structure.energyCapacity * 0.5;
            }
        });
        structures.push(...links);
        
        return structures;
    }
    
    // 检查物流状态
    checkStatus(room) {
        const logisticsInfo = this.roomLogistics[room.name] || logisticsUtils.getRoomLogisticsInfo(room);
        
        const status = {
            containerCount: logisticsInfo.sourceContainers ? logisticsInfo.sourceContainers.length : 0,
            linkCount: logisticsInfo.linkRoutes ? logisticsInfo.linkRoutes.length : 0,
            routeCount: logisticsInfo.logisticsRoutes ? logisticsInfo.logisticsRoutes.length : 0,
            centralStorage: logisticsInfo.centralStorage ? 'available' : 'unavailable',
            lastUpdate: this.lastUpdate[room.name] || 0,
        };
        
        return status;
    }
    
    // 优化物流线路
    optimizeRoutes(room) {
        const logisticsInfo = this.roomLogistics[room.name] || logisticsUtils.getRoomLogisticsInfo(room);
        
        // 分析当前物流效率
        const routes = logisticsInfo.logisticsRoutes || [];
        const carriers = room.find(FIND_MY_CREEPS, { filter: creep => creep.memory.role === 'carrier' });
        
        // 检查是否需要调整转运者数量
        const routeCount = routes.filter(route => !route.useLink).length;
        const carrierCount = carriers.length;
        
        if (routeCount > carrierCount) {
            logger.info(`Need more carriers: ${routeCount - carrierCount}`, room.name);
        } else if (carrierCount > routeCount * 1.5) {
            logger.info(`Too many carriers: ${carrierCount - routeCount}`, room.name);
        }
        
        return {
            routeCount: routeCount,
            carrierCount: carrierCount,
            optimalCarrierCount: routeCount,
        };
    }
    
    // 清理无效的物流内存
    cleanupMemory(room) {
        const roomName = room.name;
        
        if (Memory.rooms[roomName] && Memory.rooms[roomName].logistics) {
            const logistics = Memory.rooms[roomName].logistics;
            
            // 清理无效的container
            if (logistics.sourceContainers) {
                logistics.sourceContainers = logistics.sourceContainers.filter(container => {
                    return Game.getObjectById(container.id);
                });
            }
            
            // 清理无效的link线路
            if (logistics.linkRoutes) {
                logistics.linkRoutes = logistics.linkRoutes.filter(route => {
                    return Game.getObjectById(route.from.id) && 
                           (route.to.id ? Game.getObjectById(route.to.id) : true) &&
                           (route.linkTo ? Game.getObjectById(route.linkTo) : true) &&
                           (route.linkFrom ? Game.getObjectById(route.linkFrom) : true);
                });
            }
            
            // 清理无效的物流线路
            if (logistics.logisticsRoutes) {
                logistics.logisticsRoutes = logistics.logisticsRoutes.filter(route => {
                    return Game.getObjectById(route.from.id) && 
                           Game.getObjectById(route.to.id);
                });
            }
        }
    }
    
    // 获取房间物流信息
    getRoomLogisticsInfo(room) {
        return this.roomLogistics[room.name] || logisticsUtils.getRoomLogisticsInfo(room);
    }
    
    // 运行物流管理器
    run(room) {
        // 定期清理路径缓存
        if (Game.time % 100 === 0) {
            require('./utils.logistics').cleanupPathCache();
        }
        
        this.update(room);
        this.processLinkTransfers(room);
        this.cleanupMemory(room);
    }
}

// 导出单例
module.exports = new LogisticsManager();