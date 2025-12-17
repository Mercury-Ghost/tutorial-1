// utils.js - 通用工具函数库
const config = require('./config');
const report = require('./combined.report');

// ==================== 全局错误处理器 ====================
const ErrorHandler = {
    /**
     * 处理模块加载错误
     * @param {Error} error - 错误对象
     * @param {string} moduleName - 模块名称
     * @param {string} functionName - 函数名称
     */
    handleModuleLoadError: function(error, moduleName, functionName) {
        const message = `模块加载失败: ${moduleName} -> ${functionName} - ${error.message}`;
        report.error(message, 'error.handler');
        
        if (!Memory.errorLogs) Memory.errorLogs = [];
        Memory.errorLogs.push({
            tick: Game.time,
            type: 'module_load',
            module: moduleName,
            function: functionName,
            message: error.message
        });
        
        if (Memory.errorLogs.length > 100) {
            Memory.errorLogs = Memory.errorLogs.slice(-50);
        }
    },
    
    /**
     * 处理运行时错误
     * @param {Error} error - 错误对象
     * @param {Creep} creep - 单位对象
     * @param {string} context - 上下文信息
     */
    handleRuntimeError: function(error, creep, context) {
        const creepInfo = creep ? `${creep.name}(${creep.memory.role})` : '未知单位';
        const message = `运行时错误: ${context} - ${creepInfo} - ${error.message}`;
        report.error(message, 'error.handler');
        
        if (!Memory.errorLogs) Memory.errorLogs = [];
        Memory.errorLogs.push({
            tick: Game.time,
            type: 'runtime',
            context: context,
            creep: creep ? creep.name : null,
            role: creep ? creep.memory.role : null,
            message: error.message
        });
    },
    
    /**
     * 获取错误统计
     * @returns {Object} 错误统计
     */
    getErrorStats: function() {
        if (!Memory.errorLogs) return { total: 0, byType: {}, recent: [] };
        
        const recentErrors = Memory.errorLogs.slice(-20);
        const byType = {};
        
        Memory.errorLogs.forEach(error => {
            byType[error.type] = (byType[error.type] || 0) + 1;
        });
        
        return {
            total: Memory.errorLogs.length,
            byType: byType,
            recent: recentErrors
        };
    }
};

// ==================== 缓存管理器 ====================
const CACHE = {
    TTL: {
        ENERGY_HUB: 5,  // 减少缓存时间，避免对象序列化问题
        PATH: 50,
        FIND: 10,       // 减少查找缓存时间
        ROOM_STATUS: 10,
        CREEP_STATS: 20
    },
    
    /**
     * 设置缓存
     * @param {string} key - 缓存键
     * @param {*} value - 缓存值
     * @param {number} ttl - 生存时间
     */
    set: function(key, value, ttl) {
        if (!Memory.cache) Memory.cache = {};
        
        // 确保不缓存游戏对象，只缓存ID或简单数据
        let safeValue = value;
        if (value && value.id) {
            // 如果是游戏对象，只缓存ID
            safeValue = { type: 'objectId', id: value.id };
        } else if (value instanceof RoomPosition) {
            // 如果是RoomPosition，转换为简单对象
            safeValue = { 
                type: 'pos', 
                x: value.x, 
                y: value.y, 
                roomName: value.roomName 
            };
        }
        
        Memory.cache[key] = {
            value: safeValue,
            expiry: Game.time + ttl
        };
    },
    
    /**
     * 获取缓存
     * @param {string} key - 缓存键
     * @returns {*} 缓存值或null
     */
    get: function(key) {
        if (!Memory.cache || !Memory.cache[key]) return null;
        
        const entry = Memory.cache[key];
        if (Game.time > entry.expiry) {
            delete Memory.cache[key];
            return null;
        }
        
        let value = entry.value;
        
        // 如果缓存的是对象ID，重新获取对象
        if (value && value.type === 'objectId' && value.id) {
            return Game.getObjectById(value.id);
        }
        // 如果缓存的是位置，恢复为RoomPosition
        else if (value && value.type === 'pos') {
            return new RoomPosition(value.x, value.y, value.roomName);
        }
        
        return value;
    },
    
    /**
     * 清理过期缓存
     */
    clearExpired: function() {
        if (!Memory.cache) return;
        
        for (const key in Memory.cache) {
            if (Game.time > Memory.cache[key].expiry) {
                delete Memory.cache[key];
            }
        }
    },
    
    /**
     * 获取缓存统计
     * @returns {Object} 缓存统计
     */
    getStats: function() {
        if (!Memory.cache) return { entries: 0, memory: 0 };
        
        let entries = 0;
        let memory = 0;
        
        for (const key in Memory.cache) {
            entries++;
            memory += JSON.stringify(Memory.cache[key]).length;
        }
        
        return { entries: entries, memory: memory };
    }
};

// ==================== 查找工具函数 ====================
const FIND = {
    /**
     * 查找能量中心
     * @param {Room} room - 房间对象
     * @returns {StructureContainer|StructureStorage|null} 能量中心
     */
    energyHub: function(room) {
        try {
            // 每次tick都重新查找，避免序列化问题
            // 1. 检查Storage
            if (room.storage) {
                return room.storage;
            }
            
            // 2. 查找带标志的容器
            const hubFlags = room.find(FIND_FLAGS, {
                filter: flag => flag.color === config.FLAGS.ENERGY_HUB_FLAG.COLOR &&
                              flag.secondaryColor === config.FLAGS.ENERGY_HUB_FLAG.SECONDARY_COLOR
            });
            
            if (hubFlags.length > 0 && room.controller) {
                hubFlags.sort((a, b) => 
                    a.pos.getRangeTo(room.controller) - b.pos.getRangeTo(room.controller)
                );
                
                for (const flag of hubFlags) {
                    const structures = flag.pos.lookFor(LOOK_STRUCTURES);
                    const container = structures.find(s => s.structureType === STRUCTURE_CONTAINER);
                    if (container) {
                        return container;
                    }
                }
            }
            
            // 3. 查找离控制器最近的容器
            if (room.controller) {
                const containers = room.find(FIND_STRUCTURES, {
                    filter: s => s.structureType === STRUCTURE_CONTAINER
                });
                
                if (containers.length > 0) {
                    return containers.reduce((closest, container) => {
                        const closestDist = closest.pos.getRangeTo(room.controller);
                        const containerDist = container.pos.getRangeTo(room.controller);
                        return containerDist < closestDist ? container : closest;
                    });
                }
            }
            
            return null;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'FIND.energyHub');
            return null;
        }
    },
    
    /**
     * 查找能量源
     * @param {Room} room - 房间对象
     * @returns {Array} 能量源数组
     */
    findEnergySources: function(room) {
        try {
            return room.find(FIND_SOURCES);
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'FIND.findEnergySources');
            return [];
        }
    },
    
    /**
     * 查找能量容器
     * @param {Room} room - 房间对象
     * @param {boolean} excludeHub - 是否排除能量中心
     * @returns {Array} 能量容器数组
     */
    findEnergyContainers: function(room, excludeHub) {
        try {
            const hub = this.energyHub(room);
            const containers = room.find(FIND_STRUCTURES, {
                filter: s => s.structureType === STRUCTURE_CONTAINER
            });
            
            if (excludeHub && hub) {
                return containers.filter(container => container.id !== hub.id);
            }
            
            return containers;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'FIND.findEnergyContainers');
            return [];
        }
    },
    
    /**
     * 查找损坏建筑
     * @param {Room} room - 房间对象
     * @returns {Array} 损坏建筑数组
     */
    findDamagedStructures: function(room) {
        try {
            return room.find(FIND_STRUCTURES, {
                filter: s => s.hits < s.hitsMax * config.STRUCTURES.HITS.REPAIR_THRESHOLD
            });
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'FIND.findDamagedStructures');
            return [];
        }
    },
    
    /**
     * 查找矿点附近的容器（曼哈顿距离≤2）
     * @param {Source} source - 能量源
     * @returns {Array} 容器数组
     */
    findContainersNearSource: function(source) {
        try {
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
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'FIND.findContainersNearSource');
            return [];
        }
    },
    
    /**
     * 查找能量中心周围的建筑
     * @param {Room} room - 房间对象
     * @returns {Array} 能量中心周围的建筑数组
     */
    findEnergyHubStructures: function(room) {
        try {
            const hub = this.energyHub(room);
            if (!hub) return [];
            
            // 查找能量中心周围的建筑（扩展、塔等）
            const hubStructures = room.find(FIND_MY_STRUCTURES, {
                filter: function(structure) {
                    // 只包括需要能量的建筑
                    const energyNeedingStructures = [
                        STRUCTURE_EXTENSION,
                        STRUCTURE_SPAWN,
                        STRUCTURE_TOWER
                    ];
                    
                    return energyNeedingStructures.includes(structure.structureType) && 
                           structure.pos.getRangeTo(hub) <= 10;
                }
            });
            
            return hubStructures;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'FIND.findEnergyHubStructures');
            return [];
        }
    }
};

// ==================== 房间工具函数 ====================
const ROOM = {
    /**
     * 获取房间能量状态
     * @param {Room} room - 房间对象
     * @returns {Object} 能量状态
     */
    getRoomEnergyStatus: function(room) {
        try {
            const status = {
                available: room.energyAvailable,
                capacity: room.energyCapacityAvailable,
                ratio: 0,
                storage: 0,
                containers: 0,
                total: 0
            };
            
            if (status.capacity > 0) {
                status.ratio = status.available / status.capacity;
            }
            
            if (room.storage && room.storage.store) {
                status.storage = room.storage.store[RESOURCE_ENERGY] || 0;
            }
            
            const containers = FIND.findEnergyContainers(room, false);
            containers.forEach(container => {
                if (container.store) {
                    status.containers += container.store[RESOURCE_ENERGY] || 0;
                }
            });
            
            status.total = status.available + status.storage + status.containers;
            return status;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'ROOM.getRoomEnergyStatus');
            return { available: 0, capacity: 0, ratio: 0, storage: 0, containers: 0, total: 0 };
        }
    },
    
    /**
     * 检查是否早期阶段
     * @param {Room} room - 房间对象
     * @returns {boolean} 是否早期阶段
     */
    isEarlyStage: function(room) {
        try {
            if (!room.controller) return false;
            
            const controller = room.controller;
            const extensions = room.find(FIND_MY_STRUCTURES, {
                filter: s => s.structureType === STRUCTURE_EXTENSION
            }).length;
            
            return controller.level < 3 || extensions < 10;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'ROOM.isEarlyStage');
            return true;
        }
    },
    
    /**
     * 检查是否有能量中心
     * @param {Room} room - 房间对象
     * @returns {boolean} 是否有能量中心
     */
    hasEnergyHub: function(room) {
        try {
            return FIND.energyHub(room) !== null;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'ROOM.hasEnergyHub');
            return false;
        }
    },
    
    /**
     * 评估房间安全状态
     * @param {Room} room - 房间对象
     * @returns {Object} 安全状态
     */
    assessRoomSafety: function(room) {
        try {
            const safety = {
                hasHostiles: false,
                hostileCount: 0,
                towerStatus: 'normal',
                lowEnergyTowers: 0,
                criticalEnergyTowers: 0,
                totalTowers: 0
            };
            
            const hostiles = room.find(FIND_HOSTILE_CREEPS);
            safety.hasHostiles = hostiles.length > 0;
            safety.hostileCount = hostiles.length;
            
            const towers = room.find(FIND_STRUCTURES, {
                filter: s => s.structureType === STRUCTURE_TOWER
            });
            
            safety.totalTowers = towers.length;
            
            towers.forEach(tower => {
                const energy = tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
                
                if (energy < config.TOWER.THRESHOLDS.CRITICAL_ENERGY) {
                    safety.criticalEnergyTowers++;
                } else if (energy < config.TOWER.THRESHOLDS.LOW_ENERGY) {
                    safety.lowEnergyTowers++;
                }
            });
            
            if (safety.criticalEnergyTowers > 0) {
                safety.towerStatus = 'critical';
            } else if (safety.lowEnergyTowers > 0) {
                safety.towerStatus = 'low';
            }
            
            return safety;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'ROOM.assessRoomSafety');
            return {
                hasHostiles: false,
                hostileCount: 0,
                towerStatus: 'normal',
                lowEnergyTowers: 0,
                criticalEnergyTowers: 0,
                totalTowers: 0
            };
        }
    }
};

// ==================== 单位工具函数 ====================
const CREEP = {
    /**
     * 更新单位工作状态
     * @param {Creep} creep - 单位对象
     */
    updateWorkingStatus: function(creep) {
        try {
            if (creep.store.getFreeCapacity() === 0) {
                creep.memory.working = true;
            } else if (creep.store.getUsedCapacity() === 0) {
                creep.memory.working = false;
            }
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.updateWorkingStatus');
        }
    },
    
    /**
     * 从能量中心收集能量
     * @param {Creep} creep - 单位对象
     * @param {Object} options - 选项
     * @returns {boolean} 是否成功执行
     */
    collectEnergyFromHub: function(creep, options) {
        try {
            options = options || {};
            const minEnergy = options.minEnergy || config.CREEP.MIN_ENERGY.COLLECT_FROM_HUB;
            
            // 每次tick都重新获取hub，避免序列化问题
            const hub = FIND.energyHub(creep.room);
            if (!hub) {
                // 没有能量中心，尝试普通收集
                return this.collectEnergy(creep, { preferStorage: false, minEnergy: minEnergy });
            }
            
            // 检查hub是否有store属性
            if (!hub.store) {
                report.warn(`能量中心没有store属性: ${hub.structureType}`, 'CREEP.collectEnergyFromHub', creep.name);
                return false;
            }
            
            if (hub.store[RESOURCE_ENERGY] < minEnergy) {
                // hub能量不足，等待
                if (!creep.pos.isNearTo(hub)) {
                    creep.moveTo(hub, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                        reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE
                    });
                }
                return true;
            }
            
            const result = creep.withdraw(hub, RESOURCE_ENERGY);
            if (result === ERR_NOT_IN_RANGE) {
                this.lockAndMoveToTarget(creep, hub, 'withdraw');
                return true;
            } else if (result === OK) {
                this.clearTargetLock(creep);
                return true;
            }
            
            return false;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.collectEnergyFromHub');
            return false;
        }
    },
    
    /**
     * 收集能量（通用）
     * @param {Creep} creep - 单位对象
     * @param {Object} options - 选项
     * @returns {boolean} 是否成功执行
     */
    collectEnergy: function(creep, options) {
        try {
            options = options || {};
            const minEnergy = options.minEnergy || config.CREEP.MIN_ENERGY.CONTAINER_WITHDRAW;
            const preferStorage = options.preferStorage || true;
            
            let sources = [];
            
            if (preferStorage) {
                // 优先从Storage获取
                if (creep.room.storage && creep.room.storage.store && 
                    creep.room.storage.store[RESOURCE_ENERGY] >= minEnergy) {
                    sources.push(creep.room.storage);
                }
            }
            
            // 从容器获取
            const containers = creep.room.find(FIND_STRUCTURES, {
                filter: s => s.structureType === STRUCTURE_CONTAINER &&
                           s.store && s.store[RESOURCE_ENERGY] >= minEnergy
            });
            
            sources = sources.concat(containers);
            
            // 从掉落资源获取
            const dropped = creep.room.find(FIND_DROPPED_RESOURCES, {
                filter: r => r.resourceType === RESOURCE_ENERGY && r.amount >= minEnergy
            });
            
            sources = sources.concat(dropped);
            
            if (sources.length === 0) {
                return false;
            }
            
            const target = creep.pos.findClosestByRange(sources);
            if (!target) return false;
            
            let result;
            if (target instanceof Structure) {
                result = creep.withdraw(target, RESOURCE_ENERGY);
            } else {
                result = creep.pickup(target);
            }
            
            if (result === ERR_NOT_IN_RANGE) {
                this.lockAndMoveToTarget(creep, target, 'collect');
                return true;
            } else if (result === OK) {
                this.clearTargetLock(creep);
                return true;
            }
            
            return false;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.collectEnergy');
            return false;
        }
    },
    
    /**
     * 升级控制器
     * @param {Creep} creep - 单位对象
     * @returns {boolean} 是否成功执行
     */
    upgrade: function(creep) {
        try {
            const controller = creep.room.controller;
            if (!controller) return false;
            
            if (this.maintainTargetLock(creep) && creep.memory.lockedAction === 'upgrade') {
                const target = Game.getObjectById(creep.memory.lockedTargetId);
                if (target) {
                    const result = creep.upgradeController(target);
                    if (result === ERR_NOT_IN_RANGE) {
                        this.lockAndMoveToTarget(creep, target, 'upgrade');
                        return true;
                    } else if (result === OK) {
                        return true;
                    }
                }
            }
            
            const result = creep.upgradeController(controller);
            if (result === ERR_NOT_IN_RANGE) {
                this.lockAndMoveToTarget(creep, controller, 'upgrade');
                return true;
            } else if (result === OK) {
                return true;
            }
            
            return false;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.upgrade');
            return false;
        }
    },
    
    /**
     * 建造建筑
     * @param {Creep} creep - 单位对象
     * @returns {boolean} 是否成功执行
     */
    build: function(creep) {
        try {
            if (this.maintainTargetLock(creep) && creep.memory.lockedAction === 'build') {
                const target = Game.getObjectById(creep.memory.lockedTargetId);
                if (target) {
                    const result = creep.build(target);
                    if (result === ERR_NOT_IN_RANGE) {
                        this.lockAndMoveToTarget(creep, target, 'build');
                        return true;
                    } else if (result === OK) {
                        return true;
                    }
                }
            }
            
            const constructionSites = creep.room.find(FIND_CONSTRUCTION_SITES);
            if (constructionSites.length === 0) return false;
            
            const target = creep.pos.findClosestByRange(constructionSites);
            if (!target) return false;
            
            const result = creep.build(target);
            if (result === ERR_NOT_IN_RANGE) {
                this.lockAndMoveToTarget(creep, target, 'build');
                return true;
            } else if (result === OK) {
                return true;
            }
            
            return false;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.build');
            return false;
        }
    },
    
    /**
     * 维护目标锁定
     * @param {Creep} creep - 单位对象
     * @returns {boolean} 是否保持锁定
     */
    maintainTargetLock: function(creep) {
        if (!config.GAME.TARGET_LOCKING.ENABLED) return false;
        
        if (creep.memory.lockedTargetId && creep.memory.lockedTick) {
            const lockTime = Game.time - creep.memory.lockedTick;
            if (lockTime < config.GAME.TARGET_LOCKING.MAX_LOCK_TICKS) {
                return true;
            }
        }
        
        this.clearTargetLock(creep);
        return false;
    },
    
    /**
     * 锁定目标并移动
     * @param {Creep} creep - 单位对象
     * @param {RoomObject} target - 目标对象
     * @param {string} action - 动作类型
     */
    lockAndMoveToTarget: function(creep, target, action) {
        creep.memory.lockedTargetId = target.id;
        creep.memory.lockedAction = action;
        creep.memory.lockedTick = Game.time;
        
        const pathColor = this.getPathColorForAction(action);
        creep.moveTo(target, {
            visualizePathStyle: { stroke: pathColor },
            reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE,
            maxOps: 1000
        });
    },
    
    /**
     * 清除目标锁定
     * @param {Creep} creep - 单位对象
     */
    clearTargetLock: function(creep) {
        delete creep.memory.lockedTargetId;
        delete creep.memory.lockedAction;
        delete creep.memory.lockedTick;
    },
    
    /**
     * 获取动作对应的路径颜色
     * @param {string} action - 动作类型
     * @returns {string} 路径颜色
     */
    getPathColorForAction: function(action) {
        switch(action) {
            case 'harvest': return config.FLAGS.PATH_COLORS.HARVEST;
            case 'upgrade': return config.FLAGS.PATH_COLORS.UPGRADE;
            case 'build': return config.FLAGS.PATH_COLORS.BUILD;
            case 'repair': return config.FLAGS.PATH_COLORS.REPAIR;
            case 'transfer': return config.FLAGS.PATH_COLORS.DELIVER;
            case 'withdraw': return config.FLAGS.PATH_COLORS.DELIVER;
            case 'attack': return config.FLAGS.PATH_COLORS.ATTACK;
            case 'heal': return config.FLAGS.PATH_COLORS.HEAL;
            case 'claim': return config.FLAGS.PATH_COLORS.CLAIM;
            default: return '#ffffff';
        }
    },
    
    /**
     * 移动到目标房间
     * @param {Creep} creep - 单位对象
     * @param {string} targetRoom - 目标房间名称
     * @param {string} pathColor - 路径颜色
     */
    moveToTargetRoom: function(creep, targetRoom, pathColor) {
        try {
            const exit = creep.room.findExitTo(targetRoom);
            if (exit < 0) {
                creep.memory.mission = 'standby';
                return;
            }
            
            const exitPos = creep.pos.findClosestByRange(exit);
            if (exitPos) {
                creep.moveTo(exitPos, {
                    visualizePathStyle: { stroke: pathColor },
                    maxOps: 1000,
                    reusePath: 5
                });
            }
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.moveToTargetRoom');
        }
    },
    
    /**
     * 返回基地
     * @param {Creep} creep - 单位对象
     * @param {string} homeRoom - 基地房间名称
     */
    returnToBase: function(creep, homeRoom) {
        try {
            if (creep.room.name !== homeRoom) {
                const exit = creep.room.findExitTo(homeRoom);
                if (exit < 0) return;
                
                const exitPos = creep.pos.findClosestByRange(exit);
                if (exitPos) {
                    creep.moveTo(exitPos, {
                        visualizePathStyle: { stroke: '#ff9900' },
                        maxOps: 1000,
                        reusePath: 5
                    });
                }
            }
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, creep, 'CREEP.returnToBase');
        }
    },
    
    /**
     * 获取集结点
     * @param {Room} room - 房间对象
     * @returns {RoomPosition} 集结点
     */
    getRallyPoint: function(room) {
        try {
            if (room.controller) {
                const flags = room.find(FIND_FLAGS, {
                    filter: flag => flag.name.includes('Rally')
                });
                
                if (flags.length > 0) {
                    return flags[0].pos;
                }
                
                const spawns = room.find(FIND_MY_SPAWNS);
                if (spawns.length > 0) {
                    return spawns[0].pos;
                }
            }
            
            return new RoomPosition(25, 25, room.name);
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'CREEP.getRallyPoint');
            return new RoomPosition(25, 25, room.name);
        }
    }
};

// ==================== 游戏工具函数 ====================
const GAME = {
    /**
     * 清理内存
     */
    cleanupMemory: function() {
        try {
            // 清理死亡单位的记忆
            for (const name in Memory.creeps) {
                if (!Game.creeps[name]) {
                    delete Memory.creeps[name];
                    report.debug(`清理死亡单位: ${name}`, 'memory.cleanup');
                }
            }
            
            // 清理过期标志
            for (const name in Memory.flags) {
                if (!Game.flags[name]) {
                    delete Memory.flags[name];
                }
            }
            
            // 清理过期房间记忆
            for (const name in Memory.rooms) {
                if (!Game.rooms[name]) {
                    delete Memory.rooms[name];
                } else if (Game.time - (Memory.rooms[name].lastSeen || 0) > config.GAME.MEMORY.ROOM_MEMORY_MAX_AGE) {
                    delete Memory.rooms[name];
                }
            }
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'GAME.cleanupMemory');
        }
    },
    
    /**
     * 统计角色数量
     * @returns {Object} 角色数量统计
     */
    countRoles: function() {
        try {
            const counts = {};
            
            for (const name in Game.creeps) {
                const creep = Game.creeps[name];
                const role = creep.memory.role;
                counts[role] = (counts[role] || 0) + 1;
            }
            
            return counts;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'GAME.countRoles');
            return {};
        }
    },
    
    /**
     * 计算身体部件成本
     * @param {Array} bodyParts - 身体部件数组
     * @returns {number} 总成本
     */
    calculateBodyCost: function(bodyParts) {
        try {
            let cost = 0;
            for (const part of bodyParts) {
                cost += BODYPART_COST[part];
            }
            return cost;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'GAME.calculateBodyCost');
            return 0;
        }
    },
    
    /**
     * 获取房间性能数据
     * @param {Room} room - 房间对象
     * @returns {Object} 性能数据
     */
    getRoomPerformance: function(room) {
        try {
            const cpuUsed = Game.cpu.getUsed();
            const creeps = _.filter(Game.creeps, c => c.room.name === room.name);
            
            return {
                tick: Game.time,
                cpuUsed: cpuUsed,
                cpuLimit: Game.cpu.limit,
                bucket: Game.cpu.bucket,
                creepCount: creeps.length,
                energyEfficiency: ROOM.getRoomEnergyStatus(room).ratio
            };
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'GAME.getRoomPerformance');
            return { tick: Game.time, cpuUsed: 0, cpuLimit: 0, bucket: 0, creepCount: 0, energyEfficiency: 0 };
        }
    }
};

// ==================== 路径工具函数 ====================
const PATH = {
    /**
     * 清理路径缓存
     */
    cleanupPathCache: function() {
        try {
            // 清理PathFinder缓存
            PathFinder.use(false);
        } catch (error) {
            // 静默处理路径清理错误
        }
    }
};

// ==================== 数学工具函数 ====================
const MATH = {
    /**
     * 限制数值范围
     * @param {number} value - 输入值
     * @param {number} min - 最小值
     * @param {number} max - 最大值
     * @returns {number} 限制后的值
     */
    clamp: function(value, min, max) {
        return Math.min(Math.max(value, min), max);
    },
    
    /**
     * 计算平均值
     * @param {Array} values - 数值数组
     * @returns {number} 平均值
     */
    average: function(values) {
        if (values.length === 0) return 0;
        const sum = values.reduce((a, b) => a + b, 0);
        return sum / values.length;
    }
};

// ==================== 优先级系统 ====================
const PRIORITY_SYSTEM = {
    /**
     * 计算房间优先级模式
     * @param {Room} room - 房间对象
     * @returns {string} 优先级模式
     */
    calculateRoomPriority: function(room) {
        try {
            if (!config.ENERGY.FEATURES.DYNAMIC_PRIORITY) {
                return 'BALANCED';
            }
            
            const safety = ROOM.assessRoomSafety(room);
            const energyStatus = ROOM.getRoomEnergyStatus(room);
            
            // 防御临界模式：有敌人且Tower能量危险
            if (safety.hasHostiles && safety.towerStatus === 'critical') {
                return 'DEFENSE_CRITICAL';
            }
            
            // 防御高优先级模式：有敌人或Tower能量低
            if (safety.hasHostiles || safety.towerStatus === 'low' || safety.towerStatus === 'critical') {
                return 'DEFENSE_HIGH';
            }
            
            // 经济模式：能量充足
            if (energyStatus.ratio > config.ROLES.SUPPLIER.CONFIG.ENERGY_RATIO_THRESHOLD) {
                return 'ECONOMY';
            }
            
            // 平衡模式
            return 'BALANCED';
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'PRIORITY_SYSTEM.calculateRoomPriority');
            return 'BALANCED';
        }
    },
    
    /**
     * 获取优先级建议
     * @param {Room} room - 房间对象
     * @returns {Object} 优先级建议
     */
    getPrioritySuggestions: function(room) {
        try {
            const mode = this.calculateRoomPriority(room);
            const suggestions = {
                mode: mode,
                actions: [],
                warnings: [],
                recommendations: []
            };
            
            const safety = ROOM.assessRoomSafety(room);
            const energyStatus = ROOM.getRoomEnergyStatus(room);
            
            switch (mode) {
                case 'DEFENSE_CRITICAL':
                    suggestions.actions.push('立即生成防御单位');
                    suggestions.actions.push('优先补充塔能量');
                    suggestions.actions.push('召回所有可战斗单位');
                    if (safety.hasHostiles) {
                        suggestions.warnings.push(`检测到 ${safety.hostileCount} 个敌对单位`);
                    }
                    if (safety.criticalEnergyTowers > 0) {
                        suggestions.warnings.push(`${safety.criticalEnergyTowers} 个塔能量严重不足`);
                    }
                    break;
                    
                case 'DEFENSE_HIGH':
                    suggestions.actions.push('增加塔能量补充');
                    suggestions.actions.push('检查防御建筑');
                    suggestions.actions.push('准备防御单位');
                    break;
                    
                case 'ECONOMY':
                    if (energyStatus.ratio > 0.9) {
                        suggestions.recommendations.push('能量充足，可以考虑升级或扩张');
                    }
                    break;
                    
                default:
                    suggestions.actions.push('维持当前平衡');
                    suggestions.actions.push('监控能量水平');
                    suggestions.actions.push('定期检查建筑状态');
                    break;
            }
            
            return suggestions;
        } catch (error) {
            ErrorHandler.handleRuntimeError(error, null, 'PRIORITY_SYSTEM.getPrioritySuggestions');
            return { mode: 'BALANCED', actions: [], warnings: [], recommendations: [] };
        }
    }
};

// ==================== 导出模块 ====================
module.exports = {
    // 核心模块
    ErrorHandler,
    CACHE,
    FIND,
    ROOM,
    CREEP,
    GAME,
    PATH,
    MATH,
    PRIORITY_SYSTEM,
    
    // 兼容旧版本
    getRoomEnergyStatus: ROOM.getRoomEnergyStatus,
    isEarlyStage: ROOM.isEarlyStage,
    hasEnergyHub: ROOM.hasEnergyHub,
    findEnergySources: FIND.findEnergySources,
    findEnergyContainers: FIND.findEnergyContainers,
    findDamagedStructures: FIND.findDamagedStructures,
    findContainersNearSource: FIND.findContainersNearSource, // 注意：这里替换了原来的findSourceContainer
    findEnergyHubStructures: FIND.findEnergyHubStructures,
    updateWorkingStatus: CREEP.updateWorkingStatus,
    collectEnergyFromHub: CREEP.collectEnergyFromHub,
    collectEnergy: CREEP.collectEnergy,
    upgrade: CREEP.upgrade,
    build: CREEP.build,
    maintainTargetLock: CREEP.maintainTargetLock,
    lockAndMoveToTarget: CREEP.lockAndMoveToTarget,
    clearTargetLock: CREEP.clearTargetLock,
    moveToTargetRoom: CREEP.moveToTargetRoom,
    returnToBase: CREEP.returnToBase,
    getRallyPoint: CREEP.getRallyPoint,
    cleanupMemory: GAME.cleanupMemory,
    countRoles: GAME.countRoles,
    calculateBodyCost: GAME.calculateBodyCost,
    getRoomPerformance: GAME.getRoomPerformance,
    cleanupPathCache: PATH.cleanupPathCache,
    calculateRoomPriority: PRIORITY_SYSTEM.calculateRoomPriority,
    getPrioritySuggestions: PRIORITY_SYSTEM.getPrioritySuggestions
};