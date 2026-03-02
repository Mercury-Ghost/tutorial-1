// 物流相关工具模块，处理container和link识别

const config = require('./config.index');
const logger = require('./system.logger');

class LogisticsUtils {
    // 路径缓存，减少重复路径计算
    static get pathCache() {
        if (!LogisticsUtils._pathCache) {
            LogisticsUtils._pathCache = {};
        }
        return LogisticsUtils._pathCache;
    }
    
    static get cacheExpiry() {
        return 100;
    }
    
    static get pathQualityThreshold() {
        return 0.7; // 路径质量阈值
    }
    
    // 清理路径缓存
    static cleanupPathCache() {
        const now = Game.time;
        let cleanedCount = 0;
        
        // 确保pathCache存在
        if (!this.pathCache) {
            return;
        }
        
        for (const key in this.pathCache) {
            if (this.pathCache[key] && this.pathCache[key].expiry < now) {
                delete this.pathCache[key];
                cleanedCount++;
            }
        }
        
        if (cleanedCount > 0 && config.global.debug) {
            logger.debug(`Cleaned up ${cleanedCount} expired path caches`, 'global');
        }
        
        // 限制缓存大小
        const cacheSize = Object.keys(this.pathCache).length;
        const maxCacheSize = config.logistics.maxPathCacheSize || 1000;
        
        if (cacheSize > maxCacheSize) {
            // 按过期时间排序，删除最早的缓存
            const sortedKeys = Object.keys(this.pathCache).filter(key => this.pathCache[key]).sort((a, b) => {
                const expiryA = this.pathCache[a] ? this.pathCache[a].expiry : 0;
                const expiryB = this.pathCache[b] ? this.pathCache[b].expiry : 0;
                return expiryA - expiryB;
            });
            
            const keysToDelete = sortedKeys.slice(0, cacheSize - maxCacheSize);
            keysToDelete.forEach(key => {
                delete this.pathCache[key];
                cleanedCount++;
            });
            
            if (keysToDelete.length > 0 && config.global.debug) {
                logger.debug(`Cleaned up ${keysToDelete.length} extra path caches to maintain size limit`, 'global');
            }
        }
    }
    
    // 获取缓存的路径
    static getCachedPath(fromPos, toPos, opts = {}) {
        try {
            if (!fromPos || !toPos || !fromPos.x || !fromPos.y || !toPos.x || !toPos.y) {
                return null;
            }
            
            const key = this.generatePathKey(fromPos, toPos, opts);
            
            if (this.pathCache[key]) {
                const cachedPath = this.pathCache[key];
                
                // 检查是否过期
                if (cachedPath.expiry > Game.time) {
                    // 检查路径质量
                    if (cachedPath.quality >= this.pathQualityThreshold) {
                        return cachedPath.path;
                    }
                }
            }
            return null;
        } catch (error) {
            logger.error(`getCachedPath error: ${error}`, 'global');
            return null;
        }
    }
    
    // 缓存路径
    static cachePath(fromPos, toPos, path, opts = {}) {
        try {
            if (!fromPos || !toPos || !fromPos.x || !fromPos.y || !toPos.x || !toPos.y || !path) {
                return;
            }
            
            const key = this.generatePathKey(fromPos, toPos, opts);
            const quality = this.calculatePathQuality(path, fromPos, toPos, opts);
            
            this.pathCache[key] = {
                path: path,
                expiry: Game.time + (config.logistics.pathCacheExpiry || this.cacheExpiry),
                quality: quality,
                timestamp: Game.time,
                from: { x: fromPos.x, y: fromPos.y, roomName: fromPos.roomName },
                to: { x: toPos.x, y: toPos.y, roomName: toPos.roomName },
                options: opts
            };
            
            if (config.global.debug) {
                logger.debug(`Cached path with quality ${quality.toFixed(2)}`, 'global');
            }
        } catch (error) {
            logger.error(`cachePath error: ${error}`, 'global');
        }
    }
    
    // 生成路径缓存键
    static generatePathKey(fromPos, toPos, opts = {}) {
        const avoidHostiles = opts.avoidHostiles ? '1' : '0';
        const swampCost = opts.swampCost || 1;
        const roomName = fromPos.roomName || 'unknown';
        return `${roomName}-${fromPos.x},${fromPos.y}-${toPos.x},${toPos.y}-${avoidHostiles}-${swampCost}`;
    }
    
    // 计算路径质量
    static calculatePathQuality(path, fromPos, toPos, opts = {}) {
        if (!path || path.length === 0) return 0;
        
        // 计算实际路径长度
        let pathLength = 0;
        for (let i = 1; i < path.length; i++) {
            pathLength += 1; // 每个步骤距离为1
        }
        
        // 计算直线距离
        const straightDistance = fromPos.getRangeTo(toPos);
        
        // 计算路径效率（越接近1越好）
        const efficiency = straightDistance / Math.max(pathLength, 1);
        
        // 检查路径安全性
        let safetyScore = 1.0;
        if (opts.avoidHostiles) {
            // 简单的安全性评估，实际实现可能需要更复杂的逻辑
            safetyScore = 0.9; // 假设避开敌人的路径更安全
        }
        
        // 综合质量评分
        const quality = (efficiency * 0.7) + (safetyScore * 0.3);
        
        return Math.max(0, Math.min(1, quality));
    }
    
    // 智能缓存更新
    static updatePathCache(fromPos, toPos, newPath, opts = {}) {
        try {
            if (!fromPos || !toPos || !newPath) return;
            
            const key = this.generatePathKey(fromPos, toPos, opts);
            const existingPath = this.pathCache[key];
            
            if (existingPath) {
                const newQuality = this.calculatePathQuality(newPath, fromPos, toPos, opts);
                const oldQuality = existingPath.quality || 0;
                
                // 只有当新路径质量更高时才更新
                if (newQuality > oldQuality) {
                    this.cachePath(fromPos, toPos, newPath, opts);
                    if (config.global.debug) {
                        logger.debug(`Updated path cache with higher quality path (${newQuality.toFixed(2)} > ${oldQuality.toFixed(2)})`, 'global');
                    }
                }
            } else {
                // 新路径，直接缓存
                this.cachePath(fromPos, toPos, newPath, opts);
            }
        } catch (error) {
            logger.error(`updatePathCache error: ${error}`, 'global');
        }
    }
    
    // 批量更新路径缓存
    static batchUpdatePathCache(paths) {
        paths.forEach(pathInfo => {
            if (pathInfo.fromPos && pathInfo.toPos && pathInfo.path) {
                this.updatePathCache(pathInfo.fromPos, pathInfo.toPos, pathInfo.path, pathInfo.opts || {});
            }
        });
    }
    
    // 获取路径缓存状态
    static getPathCacheStatus() {
        // 确保pathCache存在
        if (!this.pathCache) {
            return {
                totalCacheSize: 0,
                validCacheSize: 0,
                averageQuality: '0.00',
                lastCleanup: Game.time
            };
        }
        
        const cacheSize = Object.keys(this.pathCache).length;
        const now = Game.time;
        let validCount = 0;
        let totalQuality = 0;
        
        for (const key in this.pathCache) {
            if (this.pathCache[key] && this.pathCache[key].expiry > now) {
                validCount++;
                totalQuality += this.pathCache[key].quality || 0;
            }
        }
        
        const averageQuality = validCount > 0 ? totalQuality / validCount : 0;
        
        return {
            totalCacheSize: cacheSize,
            validCacheSize: validCount,
            averageQuality: averageQuality.toFixed(2),
            lastCleanup: Game.time
        };
    }
    
    // 多路径计算
    static calculateMultiplePaths(fromPos, toPos, options = {}) {
        try {
            if (!fromPos || !toPos) return [];
            
            const paths = [];
            const room = fromPos.roomName ? Game.rooms[fromPos.roomName] : null;
            
            if (!room) return [];
            
            // 基础路径选项
            const baseOptions = {
                ignoreCreeps: options.ignoreCreeps || false,
                ignoreDestructibleStructures: options.ignoreDestructibleStructures || false,
                swampCost: options.swampCost || 1,
                plainCost: options.plainCost || 1
            };
            
            // 计算主路径（最短路径）
            const mainPath = room.findPath(fromPos, toPos, baseOptions);
            if (mainPath.length > 0) {
                paths.push({
                    path: mainPath,
                    type: 'shortest',
                    priority: 1,
                    quality: this.calculatePathQuality(mainPath, fromPos, toPos, baseOptions)
                });
            }
            
            // 计算安全路径（避开敌人）
            if (options.avoidHostiles !== false) {
                const safeOptions = {
                    ...baseOptions,
                    costCallback: (roomName, costMatrix) => {
                        const room = Game.rooms[roomName];
                        if (room) {
                            // 标记敌人位置
                            const hostiles = room.find(FIND_HOSTILE_CREEPS);
                            hostiles.forEach(hostile => {
                                costMatrix.set(hostile.pos.x, hostile.pos.y, 255);
                                // 标记敌人周围1格也为危险区域
                                for (let dx = -1; dx <= 1; dx++) {
                                    for (let dy = -1; dy <= 1; dy++) {
                                        if (dx === 0 && dy === 0) continue;
                                        const x = hostile.pos.x + dx;
                                        const y = hostile.pos.y + dy;
                                        if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                                            costMatrix.set(x, y, 100);
                                        }
                                    }
                                }
                            });
                        }
                        return costMatrix;
                    }
                };
                
                const safePath = room.findPath(fromPos, toPos, safeOptions);
                if (safePath.length > 0) {
                    paths.push({
                        path: safePath,
                        type: 'safe',
                        priority: 2,
                        quality: this.calculatePathQuality(safePath, fromPos, toPos, safeOptions)
                    });
                }
            }
            
            // 计算避障路径（避开拥堵）
            if (options.avoidCreeps !== false) {
                const avoidOptions = {
                    ...baseOptions,
                    ignoreCreeps: false,
                    costCallback: (roomName, costMatrix) => {
                        const room = Game.rooms[roomName];
                        if (room) {
                            // 标记 creep 位置
                            const creeps = room.find(FIND_CREEPS);
                            creeps.forEach(creep => {
                                if (!creep.my) {
                                    // 敌人更危险
                                    costMatrix.set(creep.pos.x, creep.pos.y, 255);
                                } else {
                                    // 友军稍微危险
                                    costMatrix.set(creep.pos.x, creep.pos.y, 50);
                                }
                            });
                        }
                        return costMatrix;
                    }
                };
                
                const avoidPath = room.findPath(fromPos, toPos, avoidOptions);
                if (avoidPath.length > 0) {
                    paths.push({
                        path: avoidPath,
                        type: 'avoid',
                        priority: 3,
                        quality: this.calculatePathQuality(avoidPath, fromPos, toPos, avoidOptions)
                    });
                }
            }
            
            // 路径排序
            return this.sortPaths(paths);
            
        } catch (error) {
            logger.error(`calculateMultiplePaths error: ${error}`, 'global');
            return [];
        }
    }
    
    // 路径排序
    static sortPaths(paths) {
        if (!paths || paths.length === 0) return [];
        
        // 按优先级和质量排序
        return paths.sort((a, b) => {
            if (a.priority !== b.priority) {
                return a.priority - b.priority;
            }
            return b.quality - a.quality;
        });
    }
    
    // 动态避障
    static dynamicAvoidance(creep, path) {
        try {
            if (!creep || !path || path.length === 0) return path;
            
            const room = creep.room;
            if (!room) return path;
            
            // 检查下一步是否有障碍物
            const nextStep = path[0];
            if (!nextStep) return path;
            
            const nextPos = new RoomPosition(nextStep.x, nextStep.y, room.name);
            
            // 检查是否有敌人
            const hostiles = nextPos.findInRange(FIND_HOSTILE_CREEPS, 1);
            if (hostiles.length > 0) {
                // 发现敌人，重新计算路径
                logger.debug(`Dynamic avoidance: Hostile detected at ${nextPos.x},${nextPos.y}`, room.name);
                const paths = this.calculateMultiplePaths(creep.pos, new RoomPosition(path[path.length-1].x, path[path.length-1].y, room.name), {
                    avoidHostiles: true
                });
                return paths.length > 0 && paths[0] && paths[0].path ? paths[0].path : path;
            }
            
            // 检查是否有拥堵
            const creeps = nextPos.lookFor(LOOK_CREEPS);
            if (creeps.length > 1) { // 超过1个creep认为拥堵
                // 发现拥堵，重新计算路径
                logger.debug(`Dynamic avoidance: Congestion detected at ${nextPos.x},${nextPos.y}`, room.name);
                const paths = this.calculateMultiplePaths(creep.pos, new RoomPosition(path[path.length-1].x, path[path.length-1].y, room.name), {
                    avoidCreeps: true
                });
                return paths.length > 0 && paths[0] && paths[0].path ? paths[0].path : path;
            }
            
            // 检查是否有危险结构
            const structures = nextPos.lookFor(LOOK_STRUCTURES);
            const dangerousStructure = structures.find(structure => 
                structure.structureType === STRUCTURE_KEEPER_LAIR ||
                structure.structureType === STRUCTURE_PORTAL
            );
            
            if (dangerousStructure) {
                // 发现危险结构，重新计算路径
                logger.debug(`Dynamic avoidance: Dangerous structure detected at ${nextPos.x},${nextPos.y}`, room.name);
                const paths = this.calculateMultiplePaths(creep.pos, new RoomPosition(path[path.length-1].x, path[path.length-1].y, room.name));
                return paths.length > 0 && paths[0] && paths[0].path ? paths[0].path : path;
            }
            
            return path;
            
        } catch (error) {
            logger.error(`dynamicAvoidance error: ${error}`, 'global');
            return path;
        }
    }
    
    // 长距离移动优化
    static optimizeLongDistanceMove(creep, targetPos, maxRange = 50) {
        try {
            if (!creep || !targetPos) return null;
            
            const distance = creep.pos.getRangeTo(targetPos);
            
            if (distance <= maxRange) {
                // 短距离直接移动
                return targetPos;
            }
            
            // 长距离分段移动
            const direction = creep.pos.getDirectionTo(targetPos);
            const stepDistance = Math.min(maxRange, distance);
            
            // 计算中间点
            let x = creep.pos.x;
            let y = creep.pos.y;
            
            for (let i = 0; i < stepDistance; i++) {
                const nextPos = creep.pos.getAdjacentPosition(direction);
                if (nextPos && this.isWalkable(nextPos)) {
                    x = nextPos.x;
                    y = nextPos.y;
                } else {
                    break;
                }
            }
            
            return new RoomPosition(x, y, creep.room.name);
            
        } catch (error) {
            logger.error(`optimizeLongDistanceMove error: ${error}`, 'global');
            return targetPos;
        }
    }
    
    // 检查位置是否可通行
    static isWalkable(pos) {
        if (!pos) return false;
        
        const room = Game.rooms[pos.roomName];
        if (!room) return false;
        
        const look = pos.look();
        
        // 检查是否有不可通行的结构
        const hasImpassableStructure = look.some(item => {
            if (item.type === 'structure') {
                const structure = item.structure;
                // 检查结构类型是否为不可通行
                return structure.structureType !== STRUCTURE_ROAD &&
                       structure.structureType !== STRUCTURE_CONTAINER &&
                       structure.structureType !== STRUCTURE_RAMPART;
            }
            return false;
        });
        
        // 检查是否有 creep
        const hasCreep = look.some(item => item.type === 'creep');
        
        return !hasImpassableStructure && !hasCreep;
    }
    // 识别矿点旁边的container
    static identifySourceContainers(room) {
        try {
            if (!room) {
                return {
                    sourceContainers: [],
                    centralContainers: [],
                };
            }
            
            const containers = room.find(Game.FIND_STRUCTURES, { filter: { structureType: Game.STRUCTURE_CONTAINER } });
            const sources = room.find(Game.FIND_SOURCES);
            const minerals = room.find(Game.FIND_MINERALS);
            
            const sourceContainers = [];
            const centralContainers = [];
            
            containers.forEach(container => {
                try {
                    // 检查是否靠近资源
                    const isNearSource = sources.some(source => {
                        return source && source.pos && container.pos && source.pos.inRangeTo(container.pos, config.logistics.containerCheckRadius);
                    });
                    
                    const isNearMineral = minerals.some(mineral => {
                        return mineral && mineral.pos && container.pos && mineral.pos.inRangeTo(container.pos, config.logistics.containerCheckRadius);
                    });
                    
                    if (isNearSource || isNearMineral) {
                        let targetId = null;
                        if (isNearSource) {
                            const source = sources.find(source => source && source.pos && container.pos && source.pos.inRangeTo(container.pos, config.logistics.containerCheckRadius));
                            targetId = source ? source.id : null;
                        } else {
                            const mineral = minerals.find(mineral => mineral && mineral.pos && container.pos && mineral.pos.inRangeTo(container.pos, config.logistics.containerCheckRadius));
                            targetId = mineral ? mineral.id : null;
                        }
                        
                        if (targetId) {
                            sourceContainers.push({
                                id: container.id,
                                pos: container.pos,
                                type: isNearSource ? 'source' : 'mineral',
                                targetId: targetId,
                            });
                        }
                    } else {
                        centralContainers.push({
                            id: container.id,
                            pos: container.pos,
                            type: 'central',
                        });
                    }
                } catch (error) {
                    logger.error(`Container processing error: ${error}`, room.name);
                }
            });
            
            return {
                sourceContainers: sourceContainers,
                centralContainers: centralContainers,
            };
        } catch (error) {
            logger.error(`identifySourceContainers error: ${error}`, 'global');
            return {
                sourceContainers: [],
                centralContainers: [],
            };
        }
    }
    
    // 识别中央存储结构
    static identifyCentralStorage(room) {
        try {
            if (!room) {
                return null;
            }
            
            // 优先使用storage
            const storages = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } });
            if (storages.length > 0 && storages[0]) {
                return {
                    type: 'storage',
                    id: storages[0].id,
                    pos: storages[0].pos,
                    structure: storages[0],
                };
            }
            
            // 然后使用中央container
            const { centralContainers } = this.identifySourceContainers(room);
            if (centralContainers.length > 0) {
                // 选择最靠近中央的container
                const spawns = room.find(FIND_MY_SPAWNS);
                if (spawns.length > 0 && spawns[0]) {
                    const spawn = spawns[0];
                    centralContainers.sort((a, b) => {
                        try {
                            return spawn.pos.getRangeTo(a.pos) - spawn.pos.getRangeTo(b.pos);
                        } catch (error) {
                            return 0;
                        }
                    });
                    const centralContainer = centralContainers[0];
                    if (centralContainer) {
                        return {
                            type: 'container',
                            id: centralContainer.id,
                            pos: centralContainer.pos,
                            structure: Game.getObjectById(centralContainer.id),
                        };
                    }
                }
            }
            
            return null;
        } catch (error) {
            logger.error(`identifyCentralStorage error: ${error}`, room ? room.name : 'global');
            return null;
        }
    }
    
    // 分析link线路
    static analyzeLinkRoutes(room) {
        const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
        const sources = room.find(FIND_SOURCES);
        const minerals = room.find(FIND_MINERALS);
        const controller = room.controller;
        const centralStorage = this.identifyCentralStorage(room);
        
        const linkRoutes = [];
        
        if (links.length >= 2 && centralStorage) {
            // 分析矿点-中央线路
            sources.forEach(source => {
                const sourceLink = links.find(link => link.pos.inRangeTo(source.pos, 2));
                if (sourceLink) {
                    const centralLink = links.find(link => link.pos.inRangeTo(centralStorage.pos, 3));
                    if (centralLink && sourceLink.id !== centralLink.id) {
                        linkRoutes.push({
                            type: 'source-central',
                            from: {
                                type: 'link',
                                id: sourceLink.id,
                                pos: sourceLink.pos,
                            },
                            to: {
                                type: centralStorage.type,
                                id: centralStorage.id,
                                pos: centralStorage.pos,
                            },
                            distance: sourceLink.pos.getRangeTo(centralLink.pos),
                            linkToLink: true,
                            linkTo: centralLink.id,
                        });
                    }
                }
            });
            
            // 分析矿物-中央线路
            minerals.forEach(mineral => {
                const mineralLink = links.find(link => link.pos.inRangeTo(mineral.pos, 2));
                if (mineralLink) {
                    const centralLink = links.find(link => link.pos.inRangeTo(centralStorage.pos, 3));
                    if (centralLink && mineralLink.id !== centralLink.id) {
                        linkRoutes.push({
                            type: 'mineral-central',
                            from: {
                                type: 'link',
                                id: mineralLink.id,
                                pos: mineralLink.pos,
                            },
                            to: {
                                type: centralStorage.type,
                                id: centralStorage.id,
                                pos: centralStorage.pos,
                            },
                            distance: mineralLink.pos.getRangeTo(centralLink.pos),
                            linkToLink: true,
                            linkTo: centralLink.id,
                        });
                    }
                }
            });
            
            // 分析控制器-中央线路
            if (controller) {
                const controllerLink = links.find(link => link.pos.inRangeTo(controller.pos, 3));
                if (controllerLink) {
                    const centralLink = links.find(link => link.pos.inRangeTo(centralStorage.pos, 3));
                    if (centralLink && controllerLink.id !== centralLink.id) {
                        linkRoutes.push({
                            type: 'controller-central',
                            from: {
                                type: centralStorage.type,
                                id: centralStorage.id,
                                pos: centralStorage.pos,
                            },
                            to: {
                                type: 'link',
                                id: controllerLink.id,
                                pos: controllerLink.pos,
                            },
                            distance: centralLink.pos.getRangeTo(controllerLink.pos),
                            linkToLink: true,
                            linkFrom: centralLink.id,
                        });
                    }
                }
            }
        }
        
        return linkRoutes;
    }
    
    // 生成物流线路
    static generateLogisticsRoutes(room) {
        const { sourceContainers } = this.identifySourceContainers(room);
        const centralStorage = this.identifyCentralStorage(room);
        const linkRoutes = this.analyzeLinkRoutes(room);
        
        const logisticsRoutes = [];
        
        // 为每个矿点container生成到中央的线路
        sourceContainers.forEach(container => {
            if (centralStorage) {
                // 检查是否有对应的link线路
                const existingLinkRoute = linkRoutes.find(route => 
                    route.type === `${container.type}-central` && 
                    route.from.id === container.id
                );
                
                if (!existingLinkRoute) {
                    logisticsRoutes.push({
                        id: `${container.id}-${centralStorage.id}`,
                        type: `${container.type}-central`,
                        from: {
                            type: 'container',
                            id: container.id,
                            pos: container.pos,
                            targetId: container.targetId,
                        },
                        to: {
                            type: centralStorage.type,
                            id: centralStorage.id,
                            pos: centralStorage.pos,
                        },
                        distance: Game.getObjectById(container.id).pos.getRangeTo(centralStorage.pos),
                        useLink: false,
                    });
                }
            }
        });
        
        // 添加link线路
        linkRoutes.forEach(route => {
            logisticsRoutes.push({
                id: `${route.from.id}-${route.to.id}`,
                type: route.type,
                from: route.from,
                to: route.to,
                distance: route.distance,
                useLink: true,
                linkTo: route.linkTo,
                linkFrom: route.linkFrom,
            });
        });
        
        return logisticsRoutes;
    }
    
    // 为采集者分配矿点
    static assignSourceToHarvester(room) {
        const sources = room.find(FIND_SOURCES);
        const harvesters = room.find(FIND_MY_CREEPS, { filter: creep => creep.memory.role === 'harvester' });
        
        // 统计每个矿点的采集者数量
        const sourceAssignments = {};
        sources.forEach(source => {
            sourceAssignments[source.id] = 0;
        });
        
        harvesters.forEach(creep => {
            if (creep.memory.targetSource) {
                sourceAssignments[creep.memory.targetSource] = (sourceAssignments[creep.memory.targetSource] || 0) + 1;
            }
        });
        
        // 找到分配最少的矿点
        let leastAssignedSource = null;
        let minCount = Infinity;
        
        for (const [sourceId, count] of Object.entries(sourceAssignments)) {
            if (count < minCount) {
                minCount = count;
                leastAssignedSource = sourceId;
            }
        }
        
        return leastAssignedSource;
    }
    
    // 为转运者分配物流线路
    static assignRouteToCarrier(room) {
        const routes = this.generateLogisticsRoutes(room);
        const carriers = room.find(FIND_MY_CREEPS, { filter: creep => creep.memory.role === 'carrier' });
        
        // 统计每条线路的转运者数量
        const routeAssignments = {};
        routes.forEach(route => {
            routeAssignments[route.id] = 0;
        });
        
        carriers.forEach(creep => {
            if (creep.memory.routeId) {
                routeAssignments[creep.memory.routeId] = (routeAssignments[creep.memory.routeId] || 0) + 1;
            }
        });
        
        // 找到分配最少的线路
        let leastAssignedRoute = null;
        let minCount = Infinity;
        
        for (const [routeId, count] of Object.entries(routeAssignments)) {
            if (count < minCount) {
                minCount = count;
                leastAssignedRoute = routes.find(route => route.id === routeId);
            }
        }
        
        return leastAssignedRoute;
    }
    
    // 更新房间物流内存
    static updateRoomLogisticsMemory(room) {
        if (!Memory.rooms) {
            Memory.rooms = {};
        }
        
        if (!Memory.rooms[room.name]) {
            Memory.rooms[room.name] = {};
        }
        
        if (!Memory.rooms[room.name].logistics) {
            Memory.rooms[room.name].logistics = {};
        }
        
        // 检查是否需要更新
        const lastUpdate = Memory.rooms[room.name].logistics.lastUpdate || 0;
        if (Game.time - lastUpdate < config.room.logisticsUpdateInterval) {
            return Memory.rooms[room.name].logistics;
        }
        
        // 更新物流信息
        const logisticsInfo = {
            sourceContainers: this.identifySourceContainers(room).sourceContainers,
            centralStorage: this.identifyCentralStorage(room),
            linkRoutes: this.analyzeLinkRoutes(room),
            logisticsRoutes: this.generateLogisticsRoutes(room),
            lastUpdate: Game.time,
        };
        
        Memory.rooms[room.name].logistics = logisticsInfo;
        
        logger.debug(`Updated logistics info for ${room.name}`, room.name);
        
        return logisticsInfo;
    }
    
    // 获取房间物流信息
    static getRoomLogisticsInfo(room) {
        if (Memory.rooms && Memory.rooms[room.name] && Memory.rooms[room.name].logistics) {
            const logistics = Memory.rooms[room.name].logistics;
            const lastUpdate = logistics.lastUpdate || 0;
            
            if (Game.time - lastUpdate < config.room.logisticsUpdateInterval) {
                return logistics;
            }
        }
        
        return this.updateRoomLogisticsMemory(room);
    }
    
    // 检查link能量状态
    static checkLinkEnergyStatus(link) {
        return {
            energy: link.energy,
            capacity: link.energyCapacity,
            percentage: (link.energy / link.energyCapacity) * 100,
            canSend: link.energy >= config.logistics.linkEnergyThreshold,
            canReceive: link.energy <= link.energyCapacity - config.logistics.linkTransferAmount,
        };
    }
    
    // 执行link转运
    static transferEnergyByLink(fromLink, toLink) {
        if (fromLink && toLink && fromLink.energy >= config.logistics.linkEnergyThreshold) {
            const transferAmount = Math.min(fromLink.energy, config.logistics.linkTransferAmount, toLink.energyCapacity - toLink.energy);
            if (transferAmount > 0) {
                fromLink.transferEnergy(toLink, transferAmount);
                return true;
            }
        }
        return false;
    }
}

module.exports = LogisticsUtils;