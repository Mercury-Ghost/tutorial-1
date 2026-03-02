// 集中化日志输出管理系统，状态报告

const config = require('./config.index');
const logger = require('./system.logger');
const model = require('./system.model');

class Report {
    constructor() {
        this.reports = {};
        this.lastReportTick = 0;
        this.reportInterval = 100;
    }
    
    // 生成房间状态报告
    generateRoomReport(room) {
        if (!room) return null;
        
        const roomName = room.name;
        const controller = room.controller;
        const spawns = room.find(FIND_MY_SPAWNS);
        const extensions = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } });
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
        const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        const creeps = room.find(FIND_MY_CREEPS);
        
        // 统计角色数量
        const roleCounts = {};
        creeps.forEach(creep => {
            const role = creep.memory.role || 'unknown';
            roleCounts[role] = (roleCounts[role] || 0) + 1;
        });
        
        // 计算能量状态
        const energyAvailable = room.energyAvailable;
        const energyCapacity = room.energyCapacityAvailable;
        const energyPercentage = energyCapacity > 0 ? Math.round((energyAvailable / energyCapacity) * 100) : 0;
        
        // 计算控制器状态
        const controllerLevel = controller ? controller.level : 0;
        const controllerProgress = controller ? controller.progress : 0;
        const controllerProgressTotal = controller ? controller.progressTotal : 1;
        const controllerProgressPercentage = Math.round((controllerProgress / controllerProgressTotal) * 100);
        
        // 计算存储状态
        let storageEnergy = 0;
        let storageTotal = 0;
        if (storages.length > 0) {
            const storage = storages[0];
            storageEnergy = storage.store.getUsedCapacity(RESOURCE_ENERGY);
            storageTotal = storage.store.getCapacity();
        }
        
        // 生成报告
        const report = {
            roomName: roomName,
            tick: Game.time,
            controller: {
                level: controllerLevel,
                progress: controllerProgress,
                progressTotal: controllerProgressTotal,
                progressPercentage: controllerProgressPercentage,
                ticksToDowngrade: controller ? controller.ticksToDowngrade : 0,
                upgradeBlocked: controller ? controller.upgradeBlocked : 0,
            },
            energy: {
                available: energyAvailable,
                capacity: energyCapacity,
                percentage: energyPercentage,
                storageEnergy: storageEnergy,
                storageCapacity: storageTotal,
                storagePercentage: storageTotal > 0 ? Math.round((storageEnergy / storageTotal) * 100) : 0,
            },
            structures: {
                spawns: spawns.length,
                extensions: extensions.length,
                towers: towers.length,
                storages: storages.length,
                containers: containers.length,
                links: links.length,
                sources: sources.length,
                minerals: minerals.length,
                constructionSites: constructionSites.length,
            },
            creeps: {
                total: creeps.length,
                byRole: roleCounts,
            },
            hostiles: {
                total: hostiles.length,
                strongest: hostiles.length > 0 ? this._getStrongestHostile(hostiles) : null,
            },
            logistics: {
                containerLinks: this._analyzeContainerLinks(room),
                linkRoutes: this._analyzeLinkRoutes(room),
            },
            status: this._getStatus(room),
        };
        
        this.reports[roomName] = report;
        
        return report;
    }
    
    // 分析容器链接
    _analyzeContainerLinks(room) {
        const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        
        const containerLinks = [];
        
        containers.forEach(container => {
            // 检查是否靠近资源
            const isNearSource = sources.some(source => {
                return source.pos.inRangeTo(container.pos, config.logistics.containerCheckRadius);
            });
            
            const isNearMineral = minerals.some(mineral => {
                return mineral.pos.inRangeTo(container.pos, config.logistics.containerCheckRadius);
            });
            
            containerLinks.push({
                id: container.id,
                pos: container.pos,
                isNearSource: isNearSource,
                isNearMineral: isNearMineral,
                energy: container.store.getUsedCapacity(RESOURCE_ENERGY),
                capacity: container.store.getCapacity(),
            });
        });
        
        return containerLinks;
    }
    
    // 分析链接路线
    _analyzeLinkRoutes(room) {
        const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
        const sources = room.find(FIND_SOURCES);
        const controller = room.controller;
        
        const linkRoutes = [];
        
        if (links.length >= 2) {
            // 检查矿点-中央链接
            sources.forEach(source => {
                const sourceLink = links.find(link => link.pos.inRangeTo(source.pos, 2));
                if (sourceLink) {
                    const centralLink = links.find(link => !link.pos.inRangeTo(source.pos, 5));
                    if (centralLink) {
                        linkRoutes.push({
                            type: 'source-central',
                            from: sourceLink.id,
                            to: centralLink.id,
                            distance: sourceLink.pos.getRangeTo(centralLink.pos),
                        });
                    }
                }
            });
            
            // 检查控制器-中央链接
            if (controller) {
                const controllerLink = links.find(link => link.pos.inRangeTo(controller.pos, 3));
                if (controllerLink) {
                    const centralLink = links.find(link => !link.pos.inRangeTo(controller.pos, 5));
                    if (centralLink) {
                        linkRoutes.push({
                            type: 'controller-central',
                            from: centralLink.id,
                            to: controllerLink.id,
                            distance: centralLink.pos.getRangeTo(controllerLink.pos),
                        });
                    }
                }
            }
        }
        
        return linkRoutes;
    }
    
    // 获取最强敌人
    _getStrongestHostile(hostiles) {
        let strongest = hostiles[0];
        let maxAttack = 0;
        
        hostiles.forEach(hostile => {
            const attack = hostile.getActiveBodyparts(ATTACK) + hostile.getActiveBodyparts(RANGED_ATTACK);
            if (attack > maxAttack) {
                maxAttack = attack;
                strongest = hostile;
            }
        });
        
        return {
            id: strongest.id,
            body: strongest.body,
            hits: strongest.hits,
            hitsMax: strongest.hitsMax,
            pos: strongest.pos,
        };
    }
    
    // 获取房间状态
    _getStatus(room) {
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        const spawns = room.find(FIND_MY_SPAWNS);
        const energyAvailable = room.energyAvailable;
        const energyCapacity = room.energyCapacityAvailable;
        
        if (hostiles.length > 0) {
            return 'under_attack';
        }
        
        if (spawns.length === 0) {
            return 'no_spawn';
        }
        
        if (energyAvailable < energyCapacity * 0.1) {
            return 'low_energy';
        }
        
        return 'normal';
    }
    
    // 生成全局报告
    generateGlobalReport() {
        const rooms = Object.values(Game.rooms).filter(room => room.controller && room.controller.my);
        const globalReport = {
            tick: Game.time,
            cpu: {
                used: Game.cpu.getUsed(),
                limit: Game.cpu.limit,
                bucket: Game.cpu.bucket,
            },
            memory: {
                used: JSON.stringify(Memory).length,
                limit: Game.memoryLimit,
            },
            rooms: rooms.length,
            creeps: Object.keys(Game.creeps).length,
            spawns: Object.keys(Game.spawns).length,
            roomReports: {},
        };
        
        rooms.forEach(room => {
            globalReport.roomReports[room.name] = this.generateRoomReport(room);
        });
        
        return globalReport;
    }
    
    // 输出报告
    outputReport() {
        if (Game.time - this.lastReportTick < this.reportInterval) {
            return;
        }
        
        this.lastReportTick = Game.time;
        
        const globalReport = this.generateGlobalReport();
        
        // 控制台输出
        console.log('\n=== GLOBAL REPORT ===');
        console.log(`Tick: ${globalReport.tick}`);
        console.log(`CPU: ${globalReport.cpu.used.toFixed(2)}/${globalReport.cpu.limit} (Bucket: ${globalReport.cpu.bucket})`);
        console.log(`Memory: ${(globalReport.memory.used / 1024).toFixed(2)}KB/${(globalReport.memory.limit / 1024).toFixed(2)}KB`);
        console.log(`Rooms: ${globalReport.rooms}, Creeps: ${globalReport.creeps}, Spawns: ${globalReport.spawns}`);
        
        // 房间报告
        for (const roomName in globalReport.roomReports) {
            const report = globalReport.roomReports[roomName];
            console.log(`\n--- ROOM: ${roomName} ---`);
            console.log(`Status: ${report.status}`);
            console.log(`Controller: L${report.controller.level} (${report.controller.progressPercentage}%)`);
            console.log(`Energy: ${report.energy.available}/${report.energy.capacity} (${report.energy.percentage}%)`);
            console.log(`Storage: ${report.energy.storageEnergy}/${report.energy.storageCapacity} (${report.energy.storagePercentage}%)`);
            console.log(`Structures: S:${report.structures.spawns}, E:${report.structures.extensions}, T:${report.structures.towers}`);
            console.log(`Creeps: ${report.creeps.total} - ${JSON.stringify(report.creeps.byRole)}`);
            console.log(`Hostiles: ${report.hostiles.total}`);
            console.log(`Construction: ${report.structures.constructionSites} sites`);
        }
    }
    
    // 获取报告
    getReport(roomName = null) {
        if (roomName) {
            return this.reports[roomName] || this.generateRoomReport(Game.rooms[roomName]);
        }
        return this.generateGlobalReport();
    }
}

// 导出单例
module.exports = new Report();