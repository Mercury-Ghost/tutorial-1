// 建筑规划和建造管理

const config = require('./config.index');
const logger = require('./system.logger');
const roomUtils = require('./utils.room');

// 地形掩码常量
const TERRAIN_MASK_PLAIN = 0;
const TERRAIN_MASK_SWAMP = 1;
const TERRAIN_MASK_WALL = 2;

class ConstructionManager {
    constructor() {
        this.constructionQueues = {};
        this.lastCheckTick = {};
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        this.constructionQueues[roomName] = [];
        this.lastCheckTick[roomName] = 0;
        logger.info(`Initialized construction manager for ${roomName}`, roomName);
    }
    
    // 运行
    run(room) {
        this.update(room);
        this.processConstructionQueue(room);
    }
    
    // 更新
    update(room) {
        const roomName = room.name;
        
        // 检查是否需要更新
        if (Game.time - this.lastCheckTick[roomName] < config.room.containerCheckInterval) {
            return;
        }
        
        this.lastCheckTick[roomName] = Game.time;
        
        // 检查建筑需求
        this.checkConstructionNeeds(room);
    }
    
    // 检查建筑需求
    checkConstructionNeeds(room) {
        const roomName = room.name;
        const controllerLevel = room.controller ? room.controller.level : 0;
        
        // 智能布局规划
        this.planRoomLayout(room, controllerLevel);
        
        // 检查extension
        this.checkExtensions(room, controllerLevel);
        
        // 检查tower
        this.checkTowers(room, controllerLevel);
        
        // 检查container
        this.checkContainers(room);
        
        // 检查road
        this.checkRoads(room);
        
        // 检查storage
        this.checkStorage(room, controllerLevel);
        
        // 检查link
        this.checkLinks(room, controllerLevel);
    }
    
    // 智能房间布局规划
    planRoomLayout(room, controllerLevel) {
        const roomName = room.name;
        
        // 检查是否需要更新布局
        if (Memory.rooms && Memory.rooms[roomName] && Memory.rooms[roomName].layout && 
            Memory.rooms[roomName].layout.lastUpdate && 
            Game.time - Memory.rooms[roomName].layout.lastUpdate < 1000) {
            return; // 布局最近已更新
        }
        
        // 分析房间地形
        const terrainAnalysis = this.analyzeTerrain(room);
        
        // 划分功能区域
        const zones = this.divideZones(room, terrainAnalysis, controllerLevel);
        
        // 存储布局信息
        if (!Memory.rooms) {
            Memory.rooms = {};
        }
        if (!Memory.rooms[roomName]) {
            Memory.rooms[roomName] = {};
        }
        
        Memory.rooms[roomName].layout = {
            terrainAnalysis: terrainAnalysis,
            zones: zones,
            lastUpdate: Game.time,
            controllerLevel: controllerLevel
        };
        
        logger.info(`Planned room layout for ${roomName} with ${zones.length} zones`, roomName);
    }
    
    // 分析房间地形
    analyzeTerrain(room) {
        const terrain = room.getTerrain();
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        const controller = room.controller;
        const spawns = room.find(FIND_MY_SPAWNS);
        
        const analysis = {
            walkable: 0,
            swamp: 0,
            wall: 0,
            sources: sources.map(source => ({ pos: source.pos, id: source.id })),
            minerals: minerals.map(mineral => ({ pos: mineral.pos, id: mineral.id })),
            controller: controller ? { pos: controller.pos, id: controller.id } : null,
            spawns: spawns.map(spawn => ({ pos: spawn.pos, id: spawn.id })),
            obstacles: [],
            optimalBuildLocations: []
        };
        
        // 分析每个格子
        for (let x = 0; x < 50; x++) {
            for (let y = 0; y < 50; y++) {
                const tile = terrain.get(x, y);
                switch (tile) {
                    case TERRAIN_MASK_PLAIN:
                        analysis.walkable++;
                        break;
                    case TERRAIN_MASK_SWAMP:
                        analysis.swamp++;
                        break;
                    case TERRAIN_MASK_WALL:
                        analysis.wall++;
                        break;
                }
            }
        }
        
        // 寻找最佳建造位置
        for (let x = 1; x < 49; x++) {
            for (let y = 1; y < 49; y++) {
                const pos = new RoomPosition(x, y, room.name);
                const tile = terrain.get(x, y);
                
                // 跳过墙壁
                if (tile === TERRAIN_MASK_WALL) continue;
                
                // 检查周围环境
                let isOptimal = true;
                let adjacentObstacles = 0;
                
                for (let dx = -1; dx <= 1; dx++) {
                    for (let dy = -1; dy <= 1; dy++) {
                        if (dx === 0 && dy === 0) continue;
                        const nx = x + dx;
                        const ny = y + dy;
                        if (nx >= 0 && nx < 50 && ny >= 0 && ny < 50) {
                            if (terrain.get(nx, ny) === TERRAIN_MASK_WALL) {
                                adjacentObstacles++;
                            }
                        }
                    }
                }
                
                // 如果周围障碍物少于2个，认为是好的建造位置
                if (adjacentObstacles < 2) {
                    analysis.optimalBuildLocations.push(pos);
                }
            }
        }
        
        return analysis;
    }
    
    // 划分功能区域
    divideZones(room, terrainAnalysis, controllerLevel) {
        const zones = [];
        const sources = terrainAnalysis.sources;
        const controller = terrainAnalysis.controller;
        const spawns = terrainAnalysis.spawns;
        
        // 生产区（spawn周围）
        if (spawns.length > 0) {
            const spawn = spawns[0];
            zones.push({
                type: 'production',
                center: spawn.pos,
                radius: 10,
                priority: 1,
                structures: [STRUCTURE_SPAWN, STRUCTURE_EXTENSION, STRUCTURE_TOWER]
            });
        }
        
        // 存储区
        if (controllerLevel >= 4) {
            let storageCenter;
            if (spawns.length > 0) {
                storageCenter = spawns[0].pos;
            } else if (controller) {
                storageCenter = controller.pos;
            } else {
                storageCenter = new RoomPosition(25, 25, room.name);
            }
            
            zones.push({
                type: 'storage',
                center: storageCenter,
                radius: 8,
                priority: 2,
                structures: [STRUCTURE_STORAGE, STRUCTURE_LINK, STRUCTURE_TERMINAL]
            });
        }
        
        // 矿区（每个矿点周围）
        sources.forEach(source => {
            zones.push({
                type: 'mining',
                center: source.pos,
                radius: 5,
                priority: 3,
                structures: [STRUCTURE_CONTAINER, STRUCTURE_LINK]
            });
        });
        
        // 控制器区
        if (controller) {
            zones.push({
                type: 'controller',
                center: controller.pos,
                radius: 6,
                priority: 4,
                structures: [STRUCTURE_CONTAINER, STRUCTURE_LINK]
            });
        }
        
        // 防御区
        zones.push({
            type: 'defense',
            center: new RoomPosition(25, 25, room.name),
            radius: 15,
            priority: 5,
            structures: [STRUCTURE_TOWER, STRUCTURE_RAMPART, STRUCTURE_WALL]
        });
        
        return zones;
    }
    
    // 获取区域内的最佳位置
    getBestPositionInZone(room, zone, structureType) {
        const positions = [];
        
        // 遍历区域内的位置
        for (let x = Math.max(0, zone.center.x - zone.radius); x <= Math.min(49, zone.center.x + zone.radius); x++) {
            for (let y = Math.max(0, zone.center.y - zone.radius); y <= Math.min(49, zone.center.y + zone.radius); y++) {
                const pos = new RoomPosition(x, y, room.name);
                const distance = zone.center.getRangeTo(pos);
                
                // 检查是否在区域内
                if (distance <= zone.radius) {
                    // 检查是否可以建造
                    if (this._canBuild(room, pos, structureType)) {
                        // 计算位置评分
                        const score = this.calculatePositionScore(pos, room, structureType, zone);
                        positions.push({ pos, score });
                    }
                }
            }
        }
        
        // 按评分排序
        positions.sort((a, b) => b.score - a.score);
        
        return positions.length > 0 ? positions[0].pos : null;
    }
    
    // 计算位置评分
    calculatePositionScore(pos, room, structureType, zone) {
        let score = 0;
        const terrain = room.getTerrain();
        const tile = terrain.get(pos.x, pos.y);
        
        // 地形评分
        if (tile === TERRAIN_MASK_PLAIN) {
            score += 10;
        } else if (tile === TERRAIN_MASK_SWAMP) {
            score += 5;
        }
        
        // 距离区域中心评分
        const distanceToCenter = zone.center.getRangeTo(pos);
        score += Math.max(0, 10 - distanceToCenter);
        
        // 结构类型特定评分
        switch (structureType) {
            case STRUCTURE_EXTENSION:
                // 靠近spawn
                const spawns = room.find(FIND_MY_SPAWNS);
                if (spawns.length > 0) {
                    const distanceToSpawn = spawns[0].pos.getRangeTo(pos);
                    score += Math.max(0, 15 - distanceToSpawn);
                }
                break;
            case STRUCTURE_TOWER:
                // 视野开阔，能覆盖更多区域
                score += 15;
                break;
            case STRUCTURE_CONTAINER:
                // 靠近矿点或控制器
                const sources = room.find(FIND_SOURCES);
                const controller = room.controller;
                let nearResource = false;
                
                sources.forEach(source => {
                    if (source.pos.getRangeTo(pos) <= 2) {
                        score += 20;
                        nearResource = true;
                    }
                });
                
                if (controller && controller.pos.getRangeTo(pos) <= 3) {
                    score += 20;
                    nearResource = true;
                }
                
                if (nearResource) {
                    score += 10;
                }
                break;
            case STRUCTURE_STORAGE:
                // 靠近spawn和center
                const spawnsNear = room.find(FIND_MY_SPAWNS);
                if (spawnsNear.length > 0) {
                    const distanceToSpawn = spawnsNear[0].pos.getRangeTo(pos);
                    score += Math.max(0, 20 - distanceToSpawn);
                }
                score += 15; // 存储区优先级
                break;
        }
        
        // 避免过于靠近其他建筑
        const nearbyStructures = room.find(FIND_STRUCTURES, {
            filter: structure => structure.pos.getRangeTo(pos) <= 1
        });
        
        if (nearbyStructures.length === 0) {
            score += 5; // 周围有空间
        }
        
        return score;
    }
    
    // 计算最优容器位置
    calculateOptimalContainerPositions(room) {
        const containerPositions = [];
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        const controller = room.controller;
        
        // 为每个矿点计算最优容器位置
        sources.forEach(source => {
            const bestPosition = this.findBestContainerPositionForSource(room, source);
            if (bestPosition) {
                containerPositions.push({
                    pos: bestPosition,
                    type: 'source',
                    targetId: source.id,
                    priority: 1
                });
            }
        });
        
        // 为每个矿物计算最优容器位置
        minerals.forEach(mineral => {
            const bestPosition = this.findBestContainerPositionForSource(room, mineral);
            if (bestPosition) {
                containerPositions.push({
                    pos: bestPosition,
                    type: 'mineral',
                    targetId: mineral.id,
                    priority: 2
                });
            }
        });
        
        // 为控制器计算最优容器位置
        if (controller) {
            const bestPosition = this.findBestContainerPositionForController(room, controller);
            if (bestPosition) {
                containerPositions.push({
                    pos: bestPosition,
                    type: 'controller',
                    targetId: controller.id,
                    priority: 3
                });
            }
        }
        
        // 按优先级排序
        containerPositions.sort((a, b) => a.priority - b.priority);
        
        return containerPositions;
    }
    
    // 为矿点找到最佳容器位置
    findBestContainerPositionForSource(room, source) {
        const positions = [];
        
        // 检查矿点周围1格范围内的所有位置
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (dx === 0 && dy === 0) continue; // 跳过矿点本身
                
                const x = source.pos.x + dx;
                const y = source.pos.y + dy;
                
                // 检查位置是否有效
                if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                    const pos = new RoomPosition(x, y, room.name);
                    const terrain = room.getTerrain();
                    const tile = terrain.get(x, y);
                    
                    // 跳过墙壁
                    if (tile === TERRAIN_MASK_WALL) continue;
                    
                    // 检查是否可以建造
                    if (this._canBuild(room, pos, STRUCTURE_CONTAINER)) {
                        // 计算位置评分
                        const score = this.calculateContainerPositionScore(pos, room, source);
                        positions.push({ pos, score });
                    }
                }
            }
        }
        
        // 按评分排序
        positions.sort((a, b) => b.score - a.score);
        
        return positions.length > 0 ? positions[0].pos : null;
    }
    
    // 为控制器找到最佳容器位置
    findBestContainerPositionForController(room, controller) {
        const positions = [];
        
        // 检查控制器周围3格范围内的所有位置
        for (let dx = -3; dx <= 3; dx++) {
            for (let dy = -3; dy <= 3; dy++) {
                if (dx === 0 && dy === 0) continue; // 跳过控制器本身
                
                const x = controller.pos.x + dx;
                const y = controller.pos.y + dy;
                
                // 检查位置是否有效
                if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                    const pos = new RoomPosition(x, y, room.name);
                    const terrain = room.getTerrain();
                    const tile = terrain.get(x, y);
                    
                    // 跳过墙壁
                    if (tile === TERRAIN_MASK_WALL) continue;
                    
                    // 检查是否可以建造
                    if (this._canBuild(room, pos, STRUCTURE_CONTAINER)) {
                        // 计算位置评分
                        const score = this.calculateContainerPositionScore(pos, room, controller);
                        positions.push({ pos, score });
                    }
                }
            }
        }
        
        // 按评分排序
        positions.sort((a, b) => b.score - a.score);
        
        return positions.length > 0 ? positions[0].pos : null;
    }
    
    // 计算容器位置评分
    calculateContainerPositionScore(pos, room, target) {
        let score = 0;
        const terrain = room.getTerrain();
        const tile = terrain.get(pos.x, pos.y);
        
        // 地形评分
        if (tile === TERRAIN_MASK_PLAIN) {
            score += 10;
        } else if (tile === TERRAIN_MASK_SWAMP) {
            score += 5;
        }
        
        // 距离目标的距离评分
        const distance = pos.getRangeTo(target.pos);
        score += Math.max(0, 20 - (distance * 5));
        
        // 周围空间评分
        let adjacentSpaces = 0;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (dx === 0 && dy === 0) continue;
                
                const x = pos.x + dx;
                const y = pos.y + dy;
                
                if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                    const adjacentTile = terrain.get(x, y);
                    if (adjacentTile !== TERRAIN_MASK_WALL) {
                        adjacentSpaces++;
                    }
                }
            }
        }
        score += adjacentSpaces * 2;
        
        // 避免过于靠近其他建筑
        const nearbyStructures = room.find(FIND_STRUCTURES, {
            filter: structure => structure.pos.getRangeTo(pos) <= 1
        });
        
        if (nearbyStructures.length === 0) {
            score += 10;
        }
        
        return score;
    }
    
    // 计算最优链接位置
    calculateOptimalLinkPositions(room, controllerLevel) {
        const linkPositions = [];
        const sources = room.find(FIND_SOURCES);
        const controller = room.controller;
        const centralStorage = this.findCentralStorage(room);
        
        // 检查控制器等级是否允许建造链接
        if (controllerLevel < 5) return linkPositions;
        
        // 计算最大链接数量
        const maxLinks = CONTROLLER_STRUCTURES[STRUCTURE_LINK][controllerLevel] || 0;
        let linksPlanned = 0;
        
        // 为中央存储计算最优链接位置
        if (centralStorage && linksPlanned < maxLinks) {
            const bestPosition = this.findBestLinkPositionForStorage(room, centralStorage);
            if (bestPosition) {
                linkPositions.push({
                    pos: bestPosition,
                    type: 'central',
                    targetId: centralStorage.id,
                    priority: 1
                });
                linksPlanned++;
            }
        }
        
        // 为每个矿点计算最优链接位置
        sources.forEach(source => {
            if (linksPlanned >= maxLinks) return;
            
            const bestPosition = this.findBestLinkPositionForSource(room, source);
            if (bestPosition) {
                linkPositions.push({
                    pos: bestPosition,
                    type: 'source',
                    targetId: source.id,
                    priority: 2
                });
                linksPlanned++;
            }
        });
        
        // 为控制器计算最优链接位置
        if (controller && linksPlanned < maxLinks) {
            const bestPosition = this.findBestLinkPositionForController(room, controller);
            if (bestPosition) {
                linkPositions.push({
                    pos: bestPosition,
                    type: 'controller',
                    targetId: controller.id,
                    priority: 3
                });
                linksPlanned++;
            }
        }
        
        // 按优先级排序
        linkPositions.sort((a, b) => a.priority - b.priority);
        
        return linkPositions;
    }
    
    // 为存储找到最佳链接位置
    findBestLinkPositionForStorage(room, storage) {
        const positions = [];
        
        // 检查存储周围3格范围内的所有位置
        for (let dx = -3; dx <= 3; dx++) {
            for (let dy = -3; dy <= 3; dy++) {
                if (dx === 0 && dy === 0) continue; // 跳过存储本身
                
                const x = storage.pos.x + dx;
                const y = storage.pos.y + dy;
                
                // 检查位置是否有效
                if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                    const pos = new RoomPosition(x, y, room.name);
                    const terrain = room.getTerrain();
                    const tile = terrain.get(x, y);
                    
                    // 跳过墙壁
                    if (tile === TERRAIN_MASK_WALL) continue;
                    
                    // 检查是否可以建造
                    if (this._canBuild(room, pos, STRUCTURE_LINK)) {
                        // 计算位置评分
                        const score = this.calculateLinkPositionScore(pos, room, storage);
                        positions.push({ pos, score });
                    }
                }
            }
        }
        
        // 按评分排序
        positions.sort((a, b) => b.score - a.score);
        
        return positions.length > 0 ? positions[0].pos : null;
    }
    
    // 为矿点找到最佳链接位置
    findBestLinkPositionForSource(room, source) {
        const positions = [];
        
        // 检查矿点周围2格范围内的所有位置
        for (let dx = -2; dx <= 2; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
                if (dx === 0 && dy === 0) continue; // 跳过矿点本身
                
                const x = source.pos.x + dx;
                const y = source.pos.y + dy;
                
                // 检查位置是否有效
                if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                    const pos = new RoomPosition(x, y, room.name);
                    const terrain = room.getTerrain();
                    const tile = terrain.get(x, y);
                    
                    // 跳过墙壁
                    if (tile === TERRAIN_MASK_WALL) continue;
                    
                    // 检查是否可以建造
                    if (this._canBuild(room, pos, STRUCTURE_LINK)) {
                        // 计算位置评分
                        const score = this.calculateLinkPositionScore(pos, room, source);
                        positions.push({ pos, score });
                    }
                }
            }
        }
        
        // 按评分排序
        positions.sort((a, b) => b.score - a.score);
        
        return positions.length > 0 ? positions[0].pos : null;
    }
    
    // 为控制器找到最佳链接位置
    findBestLinkPositionForController(room, controller) {
        const positions = [];
        
        // 检查控制器周围3格范围内的所有位置
        for (let dx = -3; dx <= 3; dx++) {
            for (let dy = -3; dy <= 3; dy++) {
                if (dx === 0 && dy === 0) continue; // 跳过控制器本身
                
                const x = controller.pos.x + dx;
                const y = controller.pos.y + dy;
                
                // 检查位置是否有效
                if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                    const pos = new RoomPosition(x, y, room.name);
                    const terrain = room.getTerrain();
                    const tile = terrain.get(x, y);
                    
                    // 跳过墙壁
                    if (tile === TERRAIN_MASK_WALL) continue;
                    
                    // 检查是否可以建造
                    if (this._canBuild(room, pos, STRUCTURE_LINK)) {
                        // 计算位置评分
                        const score = this.calculateLinkPositionScore(pos, room, controller);
                        positions.push({ pos, score });
                    }
                }
            }
        }
        
        // 按评分排序
        positions.sort((a, b) => b.score - a.score);
        
        return positions.length > 0 ? positions[0].pos : null;
    }
    
    // 计算链接位置评分
    calculateLinkPositionScore(pos, room, target) {
        let score = 0;
        const terrain = room.getTerrain();
        const tile = terrain.get(pos.x, pos.y);
        
        // 地形评分
        if (tile === TERRAIN_MASK_PLAIN) {
            score += 10;
        } else if (tile === TERRAIN_MASK_SWAMP) {
            score += 5;
        }
        
        // 距离目标的距离评分
        const distance = pos.getRangeTo(target.pos);
        score += Math.max(0, 25 - (distance * 5));
        
        // 与其他链接的距离评分
        const otherLinks = room.find(FIND_MY_STRUCTURES, {
            filter: structure => structure.structureType === STRUCTURE_LINK
        });
        
        otherLinks.forEach(link => {
            const linkDistance = pos.getRangeTo(link.pos);
            if (linkDistance > 0) {
                score += Math.min(10, 20 / linkDistance);
            }
        });
        
        // 避免过于靠近其他建筑
        const nearbyStructures = room.find(FIND_STRUCTURES, {
            filter: structure => structure.pos.getRangeTo(pos) <= 1
        });
        
        if (nearbyStructures.length === 0) {
            score += 10;
        }
        
        return score;
    }
    
    // 找到中央存储
    findCentralStorage(room) {
        // 优先返回storage
        const storages = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
        if (storages.length > 0) {
            return storages[0];
        }
        
        // 然后返回spawn
        const spawns = room.find(FIND_MY_SPAWNS);
        if (spawns.length > 0) {
            return spawns[0];
        }
        
        return null;
    }
    
    // 检查extension
    checkExtensions(room, level) {
        const extensions = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } });
        const maxExtensions = CONTROLLER_STRUCTURES[STRUCTURE_EXTENSION][level] || 0;
        
        if (extensions.length < maxExtensions) {
            this.planExtensions(room, maxExtensions - extensions.length);
        }
    }
    
    // 检查tower
    checkTowers(room, level) {
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        const maxTowers = CONTROLLER_STRUCTURES[STRUCTURE_TOWER][level] || 0;
        
        if (towers.length < maxTowers) {
            this.planTowers(room, maxTowers - towers.length);
        }
    }
    
    // 检查container
    checkContainers(room) {
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
        
        // 检查矿点container
        sources.forEach(source => {
            const nearbyContainers = containers.filter(container => {
                return container.pos.inRangeTo(source.pos, config.logistics.containerCheckRadius);
            });
            
            if (nearbyContainers.length === 0) {
                this.planContainer(room, source.pos);
            }
        });
        
        // 检查矿物container
        minerals.forEach(mineral => {
            const nearbyContainers = containers.filter(container => {
                return container.pos.inRangeTo(mineral.pos, config.logistics.containerCheckRadius);
            });
            
            if (nearbyContainers.length === 0) {
                this.planContainer(room, mineral.pos);
            }
        });
    }
    
    // 检查road
    checkRoads(room) {
        const sources = room.find(FIND_SOURCES);
        const controller = room.controller;
        const spawns = room.find(FIND_MY_SPAWNS);
        
        if (spawns.length > 0) {
            const spawn = spawns[0];
            
            // 从spawn到controller
            if (controller) {
                this.planRoad(room, spawn.pos, controller.pos);
            }
            
            // 从spawn到每个矿点
            sources.forEach(source => {
                this.planRoad(room, spawn.pos, source.pos);
            });
        }
    }
    
    // 检查storage
    checkStorage(room, level) {
        if (level >= 4) {
            const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
            if (storages.length === 0) {
                this.planStorage(room);
            }
        }
    }
    
    // 检查link
    checkLinks(room, level) {
        if (level >= 5) {
            const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
            const maxLinks = CONTROLLER_STRUCTURES[STRUCTURE_LINK][level] || 0;
            
            if (links.length < maxLinks) {
                this.planLinks(room, maxLinks - links.length);
            }
        }
    }
    
    // 规划extension
    planExtensions(room, count) {
        const spawns = room.find(FIND_MY_SPAWNS);
        
        if (spawns.length > 0) {
            // 获取布局信息
            const layout = Memory.rooms[room.name] && Memory.rooms[room.name].layout ? Memory.rooms[room.name].layout : null;
            let productionZone = null;
            
            if (layout && layout.zones) {
                productionZone = layout.zones.find(zone => zone.type === 'production');
            }
            
            let planned = 0;
            
            if (productionZone) {
                // 使用智能布局找到最佳位置
                while (planned < count) {
                    const pos = this.getBestPositionInZone(room, productionZone, STRUCTURE_EXTENSION);
                    if (pos) {
                        this.addToConstructionQueue(room, pos, STRUCTURE_EXTENSION);
                        planned++;
                    } else {
                        break; // 没有找到合适位置
                    }
                }
            } else {
                // 回退到原来的方法
                const spawn = spawns[0];
                const positions = this._getPositionsAround(spawn.pos, 3, 5);
                
                for (const pos of positions) {
                    if (planned >= count) {
                        break;
                    }
                    
                    if (this._canBuild(room, pos, STRUCTURE_EXTENSION)) {
                        this.addToConstructionQueue(room, pos, STRUCTURE_EXTENSION);
                        planned++;
                    }
                }
            }
        }
    }
    
    // 规划tower
    planTowers(room, count) {
        const spawns = room.find(FIND_MY_SPAWNS);
        const controller = room.controller;
        
        if (spawns.length > 0) {
            // 获取布局信息
            const layout = Memory.rooms[room.name] && Memory.rooms[room.name].layout ? Memory.rooms[room.name].layout : null;
            let defenseZone = null;
            
            if (layout && layout.zones) {
                defenseZone = layout.zones.find(zone => zone.type === 'defense');
            }
            
            let planned = 0;
            
            if (defenseZone) {
                // 使用智能布局找到最佳位置
                while (planned < count) {
                    const pos = this.getBestPositionInZone(room, defenseZone, STRUCTURE_TOWER);
                    if (pos) {
                        this.addToConstructionQueue(room, pos, STRUCTURE_TOWER);
                        planned++;
                    } else {
                        break; // 没有找到合适位置
                    }
                }
            } else {
                // 回退到原来的方法
                const spawn = spawns[0];
                const positions = this._getPositionsBetween(spawn.pos, controller ? controller.pos : spawn.pos, 3);
                
                for (const pos of positions) {
                    if (planned >= count) {
                        break;
                    }
                    
                    if (this._canBuild(room, pos, STRUCTURE_TOWER)) {
                        this.addToConstructionQueue(room, pos, STRUCTURE_TOWER);
                        planned++;
                    }
                }
            }
        }
    }
    
    // 规划container
    planContainer(room, sourcePos) {
        // 使用最优位置计算
        const optimalPositions = this.calculateOptimalContainerPositions(room);
        
        optimalPositions.forEach(containerInfo => {
            if (containerInfo.pos.getRangeTo(sourcePos) <= 2) { // 只处理靠近指定矿点的容器位置
                if (this._canBuild(room, containerInfo.pos, STRUCTURE_CONTAINER)) {
                    this.addToConstructionQueue(room, containerInfo.pos, STRUCTURE_CONTAINER);
                }
            }
        });
    }
    
    // 规划road
    planRoad(room, fromPos, toPos) {
        // 使用PathFinder找到路径
        const path = PathFinder.search(fromPos, {
            pos: toPos,
            range: 1
        }, {
            plainCost: 1,
            swampCost: 5,
            roomCallback: (roomName) => {
                const room = Game.rooms[roomName];
                if (!room) return;
                
                const costs = new PathFinder.CostMatrix();
                
                // 避免障碍物
                room.find(FIND_STRUCTURES).forEach(structure => {
                    if (structure.structureType !== STRUCTURE_ROAD && 
                        structure.structureType !== STRUCTURE_CONTAINER &&
                        structure.structureType !== STRUCTURE_RAMPART) {
                        costs.set(structure.pos.x, structure.pos.y, 255);
                    }
                });
                
                return costs;
            }
        });
        
        // 为路径创建road
        path.path.forEach(pos => {
            if (this._canBuild(room, pos, STRUCTURE_ROAD)) {
                this.addToConstructionQueue(room, pos, STRUCTURE_ROAD);
            }
        });
    }
    
    // 规划storage
    planStorage(room) {
        const spawns = room.find(FIND_MY_SPAWNS);
        
        if (spawns.length > 0) {
            const spawn = spawns[0];
            
            // 在spawn周围找到合适的位置
            const positions = this._getPositionsAround(spawn.pos, 4, 4);
            
            for (const pos of positions) {
                if (this._canBuild(room, pos, STRUCTURE_STORAGE)) {
                    this.addToConstructionQueue(room, pos, STRUCTURE_STORAGE);
                    break;
                }
            }
        }
    }
    
    // 规划link
    planLinks(room, level) {
        // 使用最优位置计算
        const optimalPositions = this.calculateOptimalLinkPositions(room, level);
        
        optimalPositions.forEach(linkInfo => {
            if (this._canBuild(room, linkInfo.pos, STRUCTURE_LINK)) {
                this.addToConstructionQueue(room, linkInfo.pos, STRUCTURE_LINK);
            }
        });
    }
    
    // 添加到建造队列
    addToConstructionQueue(room, pos, structureType) {
        const roomName = room.name;
        
        // 检查是否已经有建造站点
        const existingSite = room.find(FIND_CONSTRUCTION_SITES, {
            filter: site => {
                return site.pos.isEqualTo(pos) && site.structureType === structureType;
            }
        });
        
        if (existingSite.length === 0) {
            const result = room.createConstructionSite(pos, structureType);
            
            if (result === OK) {
                logger.info(`Added construction site: ${structureType} at ${pos}`, roomName);
            } else {
                logger.warn(`Failed to create construction site: ${result}`, roomName);
            }
        }
    }
    
    // 处理建造队列
    processConstructionQueue(room) {
        // 建造队列由builder角色处理
    }
    
    // 检查是否可以建造
    _canBuild(room, pos, structureType) {
        // 检查位置是否有效
        if (!pos || !roomUtils.isValidPosition(pos)) {
            return false;
        }
        
        // 检查是否有障碍物
        const look = room.lookAt(pos);
        
        for (const item of look) {
            if (item.type === 'terrain' && item.terrain === 'wall') {
                return false;
            }
            
            if (item.type === 'structure' && 
                item.structure.structureType !== STRUCTURE_ROAD &&
                item.structure.structureType !== STRUCTURE_CONTAINER) {
                return false;
            }
            
            if (item.type === 'constructionSite') {
                return false;
            }
        }
        
        return true;
    }
    
    // 获取周围位置
    _getPositionsAround(center, minRadius, maxRadius) {
        const positions = [];
        
        for (let x = center.x - maxRadius; x <= center.x + maxRadius; x++) {
            for (let y = center.y - maxRadius; y <= center.y + maxRadius; y++) {
                const pos = new RoomPosition(x, y, center.roomName);
                const distance = center.getRangeTo(pos);
                
                if (distance >= minRadius && distance <= maxRadius && roomUtils.isValidPosition(pos)) {
                    positions.push(pos);
                }
            }
        }
        
        return positions;
    }
    
    // 获取两点之间的位置
    _getPositionsBetween(from, to, count) {
        const positions = [];
        const path = from.findPathTo(to, {
            ignoreCreeps: true,
            ignoreRoads: true
        });
        
        // 取中间位置
        const step = Math.floor(path.length / (count + 1));
        
        for (let i = 1; i <= count; i++) {
            const index = step * i;
            if (index < path.length) {
                const pos = new RoomPosition(
                    from.x + path[index].x - from.x,
                    from.y + path[index].y - from.y,
                    from.roomName
                );
                positions.push(pos);
            }
        }
        
        return positions;
    }
}

// 导出单例
module.exports = new ConstructionManager;