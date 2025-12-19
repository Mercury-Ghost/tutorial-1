// combined.report.js - 集中化日志输出管理
const config = require('./config');

// ==================== 日志管理器 ====================
const LogManager = {
    // 日志级别配置
    LOG_LEVELS: {
        ERROR: 0,
        WARN: 1,
        INFO: 2,
        DEBUG: 3,
        TRACE: 4
    },
    
    // 当前日志级别
    currentLevel: config.LOG.DEFAULT_LEVEL || 2, // INFO级别
    
    // ==================== 通用日志函数 ====================
    
    /**
     * 记录错误日志
     * @param {string} message - 错误消息
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称（可选）
     * @param {string} roomName - 房间名称（可选）
     */
    error: function(message, module, creepName, roomName) {
        if (this.currentLevel >= this.LOG_LEVELS.ERROR) {
            let prefix = this._getPrefix('ERROR', module, creepName, roomName);
            console.log(`${prefix} ${message}`);
            
            // 记录到内存用于统计分析
            this._recordLogEntry('ERROR', message, module, creepName, roomName);
        }
    },
    
    /**
     * 记录警告日志
     * @param {string} message - 警告消息
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称（可选）
     * @param {string} roomName - 房间名称（可选）
     */
    warn: function(message, module, creepName, roomName) {
        if (this.currentLevel >= this.LOG_LEVELS.WARN) {
            let prefix = this._getPrefix('WARN', module, creepName, roomName);
            console.log(`${prefix} ${message}`);
            
            this._recordLogEntry('WARN', message, module, creepName, roomName);
        }
    },
    
    /**
     * 记录信息日志
     * @param {string} message - 信息消息
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称（可选）
     * @param {string} roomName - 房间名称（可选）
     */
    info: function(message, module, creepName, roomName) {
        if (this.currentLevel >= this.LOG_LEVELS.INFO) {
            let prefix = this._getPrefix('INFO', module, creepName, roomName);
            console.log(`${prefix} ${message}`);
            
            this._recordLogEntry('INFO', message, module, creepName, roomName);
        }
    },
    
    /**
     * 记录调试日志
     * @param {string} message - 调试消息
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称（可选）
     * @param {string} roomName - 房间名称（可选）
     */
    debug: function(message, module, creepName, roomName) {
        if (this.currentLevel >= this.LOG_LEVELS.DEBUG) {
            let prefix = this._getPrefix('DEBUG', module, creepName, roomName);
            console.log(`${prefix} ${message}`);
            
            this._recordLogEntry('DEBUG', message, module, creepName, roomName);
        }
    },
    
    /**
     * 记录跟踪日志
     * @param {string} message - 跟踪消息
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称（可选）
     * @param {string} roomName - 房间名称（可选）
     */
    trace: function(message, module, creepName, roomName) {
        if (this.currentLevel >= this.LOG_LEVELS.TRACE) {
            let prefix = this._getPrefix('TRACE', module, creepName, roomName);
            console.log(`${prefix} ${message}`);
            
            this._recordLogEntry('TRACE', message, module, creepName, roomName);
        }
    },
    
    /**
     * 记录自定义格式日志
     * @param {string} level - 日志级别
     * @param {string} message - 消息
     * @param {Object} params - 额外参数
     */
    log: function(level, message, params = {}) {
        const module = params.module || 'unknown';
        const creepName = params.creepName || null;
        const roomName = params.roomName || null;
        
        switch(level.toUpperCase()) {
            case 'ERROR':
                this.error(message, module, creepName, roomName);
                break;
            case 'WARN':
            case 'WARNING':
                this.warn(message, module, creepName, roomName);
                break;
            case 'INFO':
                this.info(message, module, creepName, roomName);
                break;
            case 'DEBUG':
                this.debug(message, module, creepName, roomName);
                break;
            case 'TRACE':
                this.trace(message, module, creepName, roomName);
                break;
            default:
                console.log(`[LOG] ${message}`);
        }
    },
    
    // ==================== 系统专用日志函数 ====================
    
    /**
     * 生成模块日志
     * @param {string} message - 消息
     * @param {string} module - 模块名称
     */
    module: function(message, module) {
        console.log(`[${module}] ${message}`);
    },
    
    /**
     * 房间状态日志
     * @param {string} message - 消息
     * @param {string} roomName - 房间名称
     */
    room: function(message, roomName) {
        console.log(`[房间 ${roomName}] ${message}`);
    },
    
    /**
     * 军队日志
     * @param {string} message - 消息
     */
    army: function(message) {
        console.log(`[军队] ${message}`);
    },
    
    /**
     * 经济日志
     * @param {string} message - 消息
     */
    economy: function(message) {
        console.log(`[经济] ${message}`);
    },
    
    /**
     * 生成日志
     * @param {string} message - 消息
     * @param {string} creepName - 单位名称
     */
    spawn: function(message, creepName = '') {
        let prefix = '[生成]';
        if (creepName) {
            prefix = `[生成 ${creepName}]`;
        }
        console.log(`${prefix} ${message}`);
    },
    
    /**
     * 安全日志
     * @param {string} message - 消息
     */
    security: function(message) {
        console.log(`[安全] ${message}`);
    },
    
    /**
     * 性能日志
     * @param {string} message - 消息
     */
    performance: function(message) {
        console.log(`[性能] ${message}`);
    },
    
    // ==================== 私有方法 ====================
    
    /**
     * 获取日志前缀
     * @param {string} level - 日志级别
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称
     * @param {string} roomName - 房间名称
     * @returns {string} 前缀字符串
     */
    _getPrefix: function(level, module, creepName, roomName) {
        let prefix = `[${level}]`;
        
        if (module) {
            prefix += `[${module}]`;
        }
        
        if (roomName) {
            prefix += `[${roomName}]`;
        }
        
        if (creepName) {
            prefix += `[${creepName}]`;
        }
        
        return prefix;
    },
    
    /**
     * 记录日志条目到内存
     * @param {string} level - 日志级别
     * @param {string} message - 消息
     * @param {string} module - 模块名称
     * @param {string} creepName - 单位名称
     * @param {string} roomName - 房间名称
     */
    _recordLogEntry: function(level, message, module, creepName, roomName) {
        if (!Memory.logs) Memory.logs = [];
        
        // 只保留最近的日志条目
        if (Memory.logs.length > config.LOG.MAX_ENTRIES) {
            Memory.logs.shift();
        }
        
        Memory.logs.push({
            tick: Game.time,
            level: level,
            module: module || 'unknown',
            creepName: creepName || null,
            roomName: roomName || 'unknown',
            message: message
        });
    },
    
    /**
     * 获取级别名称
     * @param {number} level - 日志级别值
     * @returns {string} 级别名称
     */
    _getLevelName: function(level) {
        for (let name in this.LOG_LEVELS) {
            if (this.LOG_LEVELS[name] === level) {
                return name;
            }
        }
        return 'INFO';
    },
    
    /**
     * 获取日志统计
     * @returns {Object} 日志统计信息
     */
    getLogStats: function() {
        if (!Memory.logs) return { total: 0, byLevel: {}, recent: [] };
        
        const recent = Memory.logs.slice(-10);
        const byLevel = {};
        
        Memory.logs.forEach(log => {
            byLevel[log.level] = (byLevel[log.level] || 0) + 1;
        });
        
        return {
            total: Memory.logs.length,
            byLevel: byLevel,
            recent: recent
        };
    },
    
    /**
     * 设置日志级别
     * @param {string|number} level - 日志级别
     */
    setLogLevel: function(level) {
        if (typeof level === 'string') {
            switch(level.toUpperCase()) {
                case 'ERROR': this.currentLevel = 0; break;
                case 'WARN': this.currentLevel = 1; break;
                case 'INFO': this.currentLevel = 2; break;
                case 'DEBUG': this.currentLevel = 3; break;
                case 'TRACE': this.currentLevel = 4; break;
                default: this.currentLevel = 2;
            }
        } else {
            this.currentLevel = Math.max(0, Math.min(4, level));
        }
        
        this.info(`日志级别设置为: ${this._getLevelName(this.currentLevel)}`, 'report');
    }
};

// ==================== 报告系统 ====================
const ReportSystem = {
    /**
     * 房间状态报告
     * @param {Room} room - 房间对象
     */
    reportRoomStatus: function(room) {
        if (!room) return;
        
        const utils = require('./utils');
        const spawnManager = require('./spawn.manager');
        
        let data = this._calculateReportData(room);
        if (!data) return;
        
        console.log('');
        console.log('==================== 房间状态报告 ====================');
        console.log('项目\t\t\t\t数值');
        console.log('------------------------------------------------------');
        console.log(`房间名称\t\t\t\t${data.roomName}`);
        console.log(`控制器等级\t\t\tLv${data.controllerLevel} (${data.progressPercent}%)`);
        console.log(`能量状态\t\t\t\t${data.energyAvailable}/${data.energyCapacity}`);
        console.log(`Spawn数量\t\t\t${data.spawnsCount}`);
        console.log(`Tower状态\t\t\t${data.activeTowers}/${data.totalTowers}个活跃 (${data.totalTowerEnergy}能量)`);
        console.log(`Extension数量\t\t\t${data.extensionsCount}`);
        console.log(`单位总数\t\t\t\t${data.creepTotal}`);
        console.log('======================================================');
        
        // 角色分布报告
        this._reportRoleDistribution(room, data);
        
        // 矿点分配报告
        if (data.sourcesCount > 0 && data.sourceAssignments) {
            this._reportSourceDistribution(data);
        }
    },
    
    /**
     * 详细状态报告
     * @param {Room} room - 房间对象
     */
    reportDetailedStatus: function(room) {
        if (!room) return;
        
        const utils = require('./utils');
        const spawnManager = require('./spawn.manager');
        
        let data = this._calculateReportData(room);
        if (!data) return;
        
        let ctrl = room.controller;
        let containers = room.find(FIND_STRUCTURES, {
            filter: { structureType: STRUCTURE_CONTAINER }
        });
        
        let storageEnergy = room.storage ? room.storage.store[RESOURCE_ENERGY] : 0;
        let containerEnergy = 0;
        for (let i = 0; i < containers.length; i++) {
            let container = containers[i];
            containerEnergy += container.store ? container.store[RESOURCE_ENERGY] || 0 : 0;
        }
        
        let damagedStructures = room.find(FIND_STRUCTURES, {
            filter: function(s) { 
                return s.hits < s.hitsMax * config.STRUCTURES.HITS.REPAIR_THRESHOLD; 
            }
        });
        
        let constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        
        // 获取优先级模式信息
        let priorityMode = '平衡';
        let modeDescription = '标准优先级';
        let safetyInfo = '安全';
        
        if (room.memory.priorityMode) {
            let mode = room.memory.priorityMode.mode;
            switch(mode) {
                case 'DEFENSE_CRITICAL':
                    priorityMode = '防御临界';
                    modeDescription = '最高防御优先级（有敌人且Tower能量危险）';
                    safetyInfo = '🚨 危险！';
                    break;
                case 'DEFENSE_HIGH':
                    priorityMode = '防御优先';
                    modeDescription = '高防御优先级（有敌人或Tower能量低）';
                    safetyInfo = '⚠️ 警告';
                    break;
                case 'BALANCED':
                    priorityMode = '平衡';
                    modeDescription = '标准优先级';
                    safetyInfo = '✅ 安全';
                    break;
                case 'ECONOMY':
                    priorityMode = '经济优先';
                    modeDescription = '经济发展优先（能量充足时）';
                    safetyInfo = '💰 充足';
                    break;
            }
        }
        
        // === 详细状态报告 ===
        console.log('');
        console.log('====================== 详细状态报告 ======================');
        console.log(`房间: ${room.name} | Tick: ${Game.time}`);
        console.log('----------------------------------------------------------');
        
        // 安全状态信息
        console.log('【安全状态】');
        console.log(`  状态: ${safetyInfo} - ${priorityMode}模式`);
        console.log(`  描述: ${modeDescription}`);
        
        if (room.memory.priorityMode && room.memory.priorityMode.safety) {
            let safety = room.memory.priorityMode.safety;
            if (safety.hasHostiles) {
                console.log(`  敌人数量: ${safety.hostileCount}个`);
            }
            if (safety.criticalEnergyTowers > 0) {
                console.log(`  临界能量Tower: ${safety.criticalEnergyTowers}/${safety.totalTowers}个`);
            }
            if (safety.lowEnergyTowers > 0) {
                console.log(`  低能量Tower: ${safety.lowEnergyTowers}/${safety.totalTowers}个`);
            }
        }
        
        // 军队状态信息
        console.log('【军队状态】');
        this._reportArmyStatus(room, data);
        
        // 士兵统计
        let soldierStats = {
            melee: data.roleCounts[config.ROLES.SOLDIER_MELEE.NAME] || 0,
            ranged: data.roleCounts[config.ROLES.SOLDIER_RANGED.NAME] || 0,
            healer: data.roleCounts[config.ROLES.SOLDIER_HEALER.NAME] || 0,
            claimer: data.roleCounts[config.ROLES.SOLDIER_CLAIMER.NAME] || 0
        };
        
        console.log(`  士兵总数: ${soldierStats.melee + soldierStats.ranged + soldierStats.healer + soldierStats.claimer}名`);
        console.log(`  近战: ${soldierStats.melee}名, 远程: ${soldierStats.ranged}名, 治疗: ${soldierStats.healer}名, 刺客: ${soldierStats.claimer}名`);
        
        // 基本信息
        console.log('【基本信息】');
        console.log(`  控制器等级: Lv${data.controllerLevel} (${data.progressPercent}%)`);
        console.log(`  控制器进度: ${ctrl.progress}/${ctrl.progressTotal}`);
        console.log(`  单位总数: ${data.creepTotal}`);
        
        // 能量统计
        console.log('【能量统计】');
        console.log(`  Spawn/Extension: ${data.energyAvailable}/${data.energyCapacity}`);
        console.log(`  Storage: ${storageEnergy}`);
        console.log(`  Containers: ${containerEnergy} (${containers.length}个容器)`);
        console.log(`  Towers: ${data.totalTowerEnergy} (${data.totalTowers}个塔)`);
        
        // 建筑统计
        console.log('【建筑统计】');
        console.log(`  损坏建筑: ${damagedStructures.length}个需要维修`);
        console.log(`  建筑工地: ${constructionSites.length}个`);
        console.log(`  Tower状态: ${data.activeTowers}/${data.totalTowers}个活跃`);
        
        // 角色统计
        console.log('【角色统计】');
        this._reportRoleDetails(room, data);
        
        // 矿点分配信息
        if (data.sourcesCount > 0 && data.sourceAssignments) {
            console.log('【矿点分配】');
            this._reportSourceDetails(data);
        }
        
        // 运输线信息
        console.log('【运输线系统】');
        console.log(`  搬运者: 专门从矿点容器运输能量到能量中心`);
        console.log(`  供给者: 专门从能量中心向建筑供给能量`);
        console.log(`  能量中心: ${utils.FIND.energyHub(room) ? '已建立' : '未建立'}`);
        
        // 优先级模式详细信息
        console.log('【优先级系统】');
        this._reportPrioritySystem(room);
        
        // Tower补满机制状态
        console.log('【Tower补满机制】');
        this._reportTowerMechanism(room);
        
        // Link系统状态
        if (config.ENERGY.FEATURES.LINK_SYSTEM) {
            console.log('【Link系统】');
            this.reportLinkSystem(room);
        }
        
        console.log('==========================================================');
        
        // 性能报告
        this.reportPerformance();
    },
    
    /**
     * Link系统状态报告
     * @param {Room} room - 房间对象
     */
    reportLinkSystem: function(room) {
        if (!config.ENERGY.FEATURES.LINK_SYSTEM) return;
        
        try {
            const linkManager = require('./structure.link');
            const utils = require('./utils');
            const linkReport = linkManager.getLinkEfficiencyReport(room);
            
            if (!linkReport.baseLinkExists || !linkReport.controllerLinkExists) {
                console.log(`  系统状态: Link系统未完全建立`);
                return;
            }
            
            if (linkReport.baseLinkStatus) {
                const baseStatus = linkReport.baseLinkStatus;
                console.log(`  基地Link: ${baseStatus.energy}/${baseStatus.capacity} (${Math.round(baseStatus.ratio * 100)}%) ${baseStatus.cooldown > 0 ? `冷却中:${baseStatus.cooldown}t` : '就绪'}`);
            }
            
            if (linkReport.controllerLinkStatus) {
                const controllerStatus = linkReport.controllerLinkStatus;
                console.log(`  控制器Link: ${controllerStatus.energy}/${controllerStatus.capacity} (${Math.round(controllerStatus.ratio * 100)}%) ${controllerStatus.cooldown > 0 ? `冷却中:${controllerStatus.cooldown}t` : '就绪'}`);
            }
            
            if (linkReport.transferStats) {
                const stats = linkReport.transferStats;
                const timeSinceLast = Game.time - stats.lastTransfer;
                console.log(`  传输统计: ${stats.totalTransfers}次传输, ${stats.totalEnergy}总能量`);
                console.log(`  最后传输: ${timeSinceLast} ticks前`);
                console.log(`  系统效率: ${linkReport.efficiency}%`);
                
                if (timeSinceLast > 50) {
                    console.log(`  [建议] Link传输间隔较长，检查能量供应`);
                }
            }
            
            // 检查Link能量状态
            const baseLink = utils.FIND.baseLink(room);
            const controllerLink = utils.FIND.controllerLink(room);
            
            if (baseLink && controllerLink) {
                const baseEnergy = baseLink.store ? baseLink.store[RESOURCE_ENERGY] || 0 : 0;
                const controllerEnergy = controllerLink.store ? controllerLink.store[RESOURCE_ENERGY] || 0 : 0;
                
                if (baseEnergy < config.LINK.THRESHOLDS.MIN_ENERGY_TO_SEND) {
                    console.log(`  [警告] 基地Link能量过低，需要补充`);
                }
                
                if (controllerEnergy < config.CREEP.MIN_ENERGY.LINK_WITHDRAW) {
                    console.log(`  [警告] 控制器Link能量过低，升级者可能无法获取能量`);
                }
            }
        } catch (error) {
            console.log(`  Link系统报告失败: ${error.message}`);
        }
    },
    
    /**
     * 性能报告
     */
    reportPerformance: function() {
        if (!Memory.performance || !Memory.performance.data) {
            console.log('[性能] 无性能数据可用');
            return;
        }
        
        let perfData = Memory.performance.data;
        let totalCpu = Memory.performance.totalCpu;
        let bucket = Memory.performance.bucket;
        let limit = Memory.performance.limit;
        let timestamp = Memory.performance.timestamp;
        
        // 检查数据是否过期
        if (Game.time - timestamp > 200) {
            console.log('[性能] 性能数据已过期');
            return;
        }
        
        let cpuUsagePercent = totalCpu > 0 ? ((totalCpu / limit) * 100).toFixed(1) : 0;
        let bucketPercent = (bucket / 10000) * 100;
        
        // === 性能报告 ===
        console.log('');
        console.log('==================== 性能报告 ====================');
        console.log(`Tick: ${timestamp} | CPU限制: ${limit} | Bucket: ${bucket} (${bucketPercent.toFixed(0)}%)`);
        console.log('模块\t\t\tCPU使用\t百分比\t状态');
        console.log('------------------------------------------------------');
        
        let moduleNames = Object.keys(perfData);
        moduleNames.sort(function(a, b) {
            return perfData[b].cpuUsed - perfData[a].cpuUsed;
        });
        
        for (let i = 0; i < moduleNames.length; i++) {
            let moduleName = moduleNames[i];
            let moduleData = perfData[moduleName];
            let cpuUsed = moduleData.cpuUsed;
            let percent = totalCpu > 0 ? ((cpuUsed / totalCpu) * 100).toFixed(1) : '0.0';
            
            let status = '';
            let cpuPercentOfLimit = (cpuUsed / limit) * 100;
            
            if (cpuPercentOfLimit > 10) {
                status = '⚠ 高负载';
            } else if (cpuPercentOfLimit > 5) {
                status = '⚠ 中负载';
            } else if (cpuUsed > 0) {
                status = '✓ 正常';
            } else {
                status = '- 空闲';
            }
            
            let displayName = moduleData.label || moduleName;
            
            if (displayName.length <= 4) {
                console.log(`${displayName}\t\t\t${cpuUsed.toFixed(2)}\t${percent}%\t${status}`);
            } else if (displayName.length <= 8) {
                console.log(`${displayName}\t\t${cpuUsed.toFixed(2)}\t${percent}%\t${status}`);
            } else {
                console.log(`${displayName}\t${cpuUsed.toFixed(2)}\t${percent}%\t${status}`);
            }
        }
        
        console.log('------------------------------------------------------');
        console.log(`总计\t\t\t${totalCpu.toFixed(2)}\t${cpuUsagePercent}%\t${bucketPercent < 50 ? '⚠ 低Bucket' : '✓ 正常'}`);
        
        if (cpuUsagePercent > 80) {
            console.log('[建议] CPU使用率过高，考虑优化高负载模块');
        } else if (bucketPercent < 30) {
            console.log('[建议] CPU Bucket过低，可能影响生成性能');
        } else if (cpuUsagePercent < 30) {
            console.log('[建议] CPU使用率较低，可增加更多功能');
        }
        
        console.log('======================================================');
    },
    
    /**
     * 安全状态报告
     */
    reportSecurityStatus: function() {
        console.log('=== 安全状态报告 ===');
        
        for (let roomName in Game.rooms) {
            let room = Game.rooms[roomName];
            if (room.controller && room.controller.my) {
                this._reportSingleRoomSecurity(room);
            }
        }
        
        console.log('===================');
    },
    
    /**
     * 计算报告数据
     * @param {Room} room - 房间对象
     * @returns {Object} 报告数据
     */
    _calculateReportData: function(room) {
        if (!room) return null;
        
        // 检查缓存
        if (room.memory.reportDataCache && 
            room.memory.reportDataCache.lastUpdate && 
            Game.time - room.memory.reportDataCache.lastUpdate < 50) {
            return room.memory.reportDataCache;
        }
        
        const utils = require('./utils');
        let ctrl = room.controller;
        let roleCounts = utils.GAME.countRoles();
        let creepTotal = Object.keys(Game.creeps).length;
        
        let towers = room.find(FIND_MY_STRUCTURES, {
            filter: { structureType: STRUCTURE_TOWER }
        });
        
        let extensions = room.find(FIND_MY_STRUCTURES, {
            filter: { structureType: STRUCTURE_EXTENSION }
        });
        
        let activeTowers = 0;
        let totalTowerEnergy = 0;
        for (let i = 0; i < towers.length; i++) {
            let tower = towers[i];
            totalTowerEnergy += tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
            if (tower.store && tower.store[RESOURCE_ENERGY] >= config.TOWER.THRESHOLDS.REPAIR_ENERGY) {
                activeTowers++;
            }
        }
        
        let progressPercent = ctrl.progressTotal ? ((ctrl.progress/ctrl.progressTotal)*100).toFixed(1) : '0.0';
        
        // 统计矿点分配情况
        let sources = room.find(FIND_SOURCES);
        let sourceAssignments = {};
        for (let i = 0; i < sources.length; i++) {
            sourceAssignments[sources[i].id] = 0;
        }
        
        let harvesters = _.filter(Game.creeps, function(creep) { 
            return creep.memory.role === config.ROLES.HARVESTER.NAME;
        });
        
        for (let i = 0; i < harvesters.length; i++) {
            let harvester = harvesters[i];
            if (harvester.memory.sourceId && sourceAssignments[harvester.memory.sourceId] !== undefined) {
                sourceAssignments[harvester.memory.sourceId]++;
            }
        }
        
        // 存储到缓存
        room.memory.reportDataCache = {
            lastUpdate: Game.time,
            roomName: room.name,
            controllerLevel: ctrl.level,
            progressPercent: progressPercent,
            energyAvailable: room.energyAvailable,
            energyCapacity: room.energyCapacityAvailable,
            spawnsCount: Object.values(Game.spawns).filter(s => s.room.name === room.name).length,
            activeTowers: activeTowers,
            totalTowers: towers.length,
            totalTowerEnergy: totalTowerEnergy,
            extensionsCount: extensions.length,
            creepTotal: creepTotal,
            roleCounts: roleCounts,
            sourceAssignments: sourceAssignments,
            sourcesCount: sources.length
        };
        
        return room.memory.reportDataCache;
    },
    
    /**
     * 报告角色分布
     * @param {Room} room - 房间对象
     * @param {Object} data - 报告数据
     */
    _reportRoleDistribution: function(room, data) {
        console.log('');
        console.log('==================== 角色分布报告 ====================');
        console.log('角色\t\t现有\t需求\t上限\t状态');
        console.log('------------------------------------------------------');
        
        const spawnManager = require('./spawn.manager');
        const roles = [
            { config: config.ROLES.HARVESTER, displayName: '采集者' },
            { config: config.ROLES.UPGRADER, displayName: '升级者' },
            { config: config.ROLES.BUILDER, displayName: '建造者' },
            { config: config.ROLES.REPAIRER, displayName: '维修者' },
            { config: config.ROLES.CARRIER, displayName: '搬运者' },
            { config: config.ROLES.SUPPLIER, displayName: '供给者' }
        ];
        
        roles.sort(function(a, b) { 
            return a.config.PRIORITY - b.config.PRIORITY; 
        });
        
        for (let i = 0; i < roles.length; i++) {
            let role = roles[i];
            let roleName = role.config.NAME;
            let currentCount = data.roleCounts[roleName] || 0;
            let neededCount = spawnManager.calculateRoleNeeded(room, role.config, currentCount);
            let maxCount = role.config.MAX || 99;
            let targetCount = Math.min(neededCount, maxCount);
            
            let status = '';
            if (currentCount >= targetCount) {
                status = '✓ 充足';
            } else if (currentCount > 0) {
                status = '⚠ 不足';
            } else {
                status = '✗ 缺失';
            }
            
            console.log(`${role.displayName}\t\t${currentCount}\t${targetCount}\t${maxCount}\t${status}`);
        }
        
        console.log('======================================================');
    },
    
    /**
     * 报告矿点分布
     * @param {Object} data - 报告数据
     */
    _reportSourceDistribution: function(data) {
        console.log('');
        console.log('==================== 矿点分配报告 ====================');
        console.log('矿点ID\t\t\t采集者数量\t状态');
        console.log('------------------------------------------------------');
        
        let totalHarvesters = data.roleCounts[config.ROLES.HARVESTER.NAME] || 0;
        let idealPerSource = Math.ceil(totalHarvesters / data.sourcesCount);
        
        for (let sourceId in data.sourceAssignments) {
            let count = data.sourceAssignments[sourceId] || 0;
            let status = '';
            
            if (count === idealPerSource) {
                status = '✓ 平衡';
            } else if (count < idealPerSource) {
                status = '⚠ 不足';
            } else {
                status = '✗ 过多';
            }
            
            // 修改这里：显示前4位和后4位，中间用...
            let shortId = sourceId.substring(0, 4) + '...' + sourceId.substring(sourceId.length - 4);
            console.log(`${shortId}\t\t${count}\t\t${status}`);
        }
        
        console.log('------------------------------------------------------');
        console.log(`总计: ${totalHarvesters}个采集者, ${data.sourcesCount}个矿点, 理想分配: ${idealPerSource}个/矿点`);
        console.log('======================================================');
    },
    
    /**
     * 报告军队状态
     * @param {Room} room - 房间对象
     * @param {Object} data - 报告数据
     */
    _reportArmyStatus: function(room, data) {
        if (Memory.army) {
            if (Memory.army.targetRoom) {
                console.log(`  目标房间: ${Memory.army.targetRoom}`);
                console.log(`  编队状态: ${Memory.army.formationComplete ? '✓ 完成' : '⚠ 组建中'}`);
                console.log(`  进攻状态: ${Memory.army.attackStarted ? '🚀 进行中' : '⏸ 待命'}`);
                
                if (Memory.army.toSpawn) {
                    console.log(`  待生成: 近战${Memory.army.toSpawn.melee || 0}, 远程${Memory.army.toSpawn.ranged || 0}, 治疗${Memory.army.toSpawn.healer || 0}, 刺客${Memory.army.toSpawn.claimer || 0}`);
                }
            } else {
                console.log(`  目标房间: 未设置`);
            }
        } else {
            console.log(`  军队系统: 未激活`);
        }
    },
    
    /**
     * 报告角色详情
     * @param {Room} room - 房间对象
     * @param {Object} data - 报告数据
     */
    _reportRoleDetails: function(room, data) {
        const spawnManager = require('./spawn.manager');
        
        console.log('  角色\t\t\t现有/需求/上限');
        console.log('  ----------------------------------------');
        
        const roles = [
            { config: config.ROLES.HARVESTER, displayName: '采集者' },
            { config: config.ROLES.UPGRADER, displayName: '升级者' },
            { config: config.ROLES.BUILDER, displayName: '建造者' },
            { config: config.ROLES.REPAIRER, displayName: '维修者' },
            { config: config.ROLES.CARRIER, displayName: '搬运者' },
            { config: config.ROLES.SUPPLIER, displayName: '供给者' }
        ];
        
        for (let i = 0; i < roles.length; i++) {
            let role = roles[i];
            let roleName = role.config.NAME;
            let currentCount = data.roleCounts[roleName] || 0;
            let neededCount = spawnManager.calculateRoleNeeded(room, role.config, currentCount);
            let maxCount = role.config.MAX || 99;
            let targetCount = Math.min(neededCount, maxCount);
            
            console.log(`  ${role.displayName}\t\t${currentCount}/${targetCount}/${maxCount}`);
        }
    },
    
    /**
     * 报告矿点详情
     * @param {Object} data - 报告数据
     */
    _reportSourceDetails: function(data) {
        console.log('  矿点\t\t采集者数量\t状态');
        console.log('  ----------------------------------------');
        
        let totalHarvesters = data.roleCounts[config.ROLES.HARVESTER.NAME] || 0;
        let idealPerSource = Math.ceil(totalHarvesters / data.sourcesCount);
        
        let sourceCounter = 1;
        for (let sourceId in data.sourceAssignments) {
            let count = data.sourceAssignments[sourceId] || 0;
            let status = '';
            
            if (count === idealPerSource) {
                status = '✓ 平衡';
            } else if (count < idealPerSource) {
                status = '⚠ 不足';
            } else {
                status = '✗ 过多';
            }
            
            // 这里也修改为显示前4位和后4位
            let shortId = sourceId.substring(0, 4) + '...' + sourceId.substring(sourceId.length - 4);
            console.log(`  矿点${sourceCounter} (${shortId})\t\t${count}\t\t${status}`);
            sourceCounter++;
        }
        
        console.log(`  总计: ${totalHarvesters}个采集者, ${data.sourcesCount}个矿点, 理想分配: ${idealPerSource}个/矿点`);
    },
    
    /**
     * 报告优先级系统
     * @param {Room} room - 房间对象
     */
    _reportPrioritySystem: function(room) {
        console.log(`  动态优先级: ${config.ENERGY.FEATURES.DYNAMIC_PRIORITY ? '启用' : '禁用'}`);
        if (config.ENERGY.FEATURES.DYNAMIC_PRIORITY) {
            let priorityMode = '平衡';
            if (room.memory.priorityMode) {
                let mode = room.memory.priorityMode.mode;
                switch(mode) {
                    case 'DEFENSE_CRITICAL': priorityMode = '防御临界'; break;
                    case 'DEFENSE_HIGH': priorityMode = '防御优先'; break;
                    case 'BALANCED': priorityMode = '平衡'; break;
                    case 'ECONOMY': priorityMode = '经济优先'; break;
                }
            }
            console.log(`  当前模式: ${priorityMode}`);
            console.log(`  模式切换: 根据敌人和Tower能量自动调整`);
            console.log(`  Tower阈值 - 临界: <${config.TOWER.THRESHOLDS.CRITICAL_ENERGY} 低: <${config.TOWER.THRESHOLDS.LOW_ENERGY} 补满: <${config.TOWER.THRESHOLDS.FULL_ENERGY}`);
        }
    },
    
    /**
     * 报告Tower机制
     * @param {Room} room - 房间对象
     */
    _reportTowerMechanism: function(room) {
        if (config.ENERGY.FEATURES.TOWER_FULL_REPLENISH) {
            console.log(`  状态: ✅ 启用`);
            console.log(`  触发阈值: ${config.TOWER.THRESHOLDS.FULL_ENERGY}能量`);
            console.log(`  补满策略: 低于阈值后一次性补满`);
            
            let towers = room.find(FIND_STRUCTURES, {
                filter: { structureType: STRUCTURE_TOWER }
            });
            
            let belowThreshold = 0;
            let aboveThreshold = 0;
            let fullTowers = 0;
            
            for (let i = 0; i < towers.length; i++) {
                let tower = towers[i];
                let energy = tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
                let capacity = tower.store ? tower.store.getCapacity(RESOURCE_ENERGY) : 0;
                
                if (capacity > 0 && energy >= capacity * 0.95) {
                    fullTowers++;
                } else if (energy >= config.TOWER.THRESHOLDS.FULL_ENERGY) {
                    aboveThreshold++;
                } else {
                    belowThreshold++;
                }
            }
            
            console.log(`  Tower状态: ${fullTowers}个满, ${aboveThreshold}个高于阈值, ${belowThreshold}个需要补满`);
        } else {
            console.log(`  状态: ❌ 禁用`);
        }
    },
    
    /**
     * 报告单个房间安全状态
     * @param {Room} room - 房间对象
     */
    _reportSingleRoomSecurity: function(room) {
        let hostiles = room.find(FIND_HOSTILE_CREEPS);
        let towers = room.find(FIND_MY_STRUCTURES, {
            filter: { structureType: STRUCTURE_TOWER }
        });
        
        // 获取当前优先级模式
        let priorityMode = room.memory.priorityMode ? room.memory.priorityMode.mode : 'BALANCED';
        let modeName = this._getModeName(priorityMode);
        
        // 计算Tower能量状态
        let lowEnergyTowers = 0;
        let criticalEnergyTowers = 0;
        let totalTowerEnergy = 0;
        
        for (let i = 0; i < towers.length; i++) {
            let tower = towers[i];
            let energy = tower.store ? tower.store[RESOURCE_ENERGY] || 0 : 0;
            totalTowerEnergy += energy;
            
            if (energy < config.TOWER.THRESHOLDS.CRITICAL_ENERGY) {
                criticalEnergyTowers++;
            } else if (energy < config.TOWER.THRESHOLDS.LOW_ENERGY) {
                lowEnergyTowers++;
            }
        }
        
        // 确定状态图标
        let statusIcon = '🟢'; // 默认安全
        if (hostiles.length > 0 && criticalEnergyTowers > 0) {
            statusIcon = '🚨';
        } else if (hostiles.length > 0) {
            statusIcon = '⚠️';
        } else if (criticalEnergyTowers > 0) {
            statusIcon = '🔴';
        } else if (lowEnergyTowers > 0) {
            statusIcon = '🟡';
        }
        
        // 生成报告行
        let reportLine = `${statusIcon} ${room.name}: `;
        reportLine += `模式:${modeName} `;
        
        if (hostiles.length > 0) {
            reportLine += `敌人:${hostiles.length} `;
        }
        
        reportLine += `Tower:${towers.length}个 `;
        
        if (criticalEnergyTowers > 0) {
            reportLine += `临界:${criticalEnergyTowers} `;
        }
        if (lowEnergyTowers > 0) {
            reportLine += `低能:${lowEnergyTowers} `;
        }
        
        reportLine += `总能量:${totalTowerEnergy}`;
        
        console.log(reportLine);
    },
    
    /**
     * 获取模式名称
     * @param {string} mode - 模式代码
     * @returns {string} 模式名称
     */
    _getModeName: function(mode) {
        switch(mode) {
            case 'DEFENSE_CRITICAL': return '防御临界';
            case 'DEFENSE_HIGH': return '防御优先';
            case 'BALANCED': return '平衡';
            case 'ECONOMY': return '经济优先';
            default: return '平衡';
        }
    }
};

// ==================== 导出模块 ====================
module.exports = {
    // 日志功能
    error: function(message, module, creepName, roomName) {
        LogManager.error(message, module, creepName, roomName);
    },
    warn: function(message, module, creepName, roomName) {
        LogManager.warn(message, module, creepName, roomName);
    },
    info: function(message, module, creepName, roomName) {
        LogManager.info(message, module, creepName, roomName);
    },
    debug: function(message, module, creepName, roomName) {
        LogManager.debug(message, module, creepName, roomName);
    },
    trace: function(message, module, creepName, roomName) {
        LogManager.trace(message, module, creepName, roomName);
    },
    log: function(level, message, params) {
        LogManager.log(level, message, params);
    },
    
    // 系统专用日志
    module: function(message, module) {
        LogManager.module(message, module);
    },
    room: function(message, roomName) {
        LogManager.room(message, roomName);
    },
    army: function(message) {
        LogManager.army(message);
    },
    economy: function(message) {
        LogManager.economy(message);
    },
    spawn: function(message, creepName) {
        LogManager.spawn(message, creepName);
    },
    security: function(message) {
        LogManager.security(message);
    },
    performance: function(message) {
        LogManager.performance(message);
    },
    
    // 报告功能
    reportRoomStatus: function(room) {
        ReportSystem.reportRoomStatus(room);
    },
    reportDetailedStatus: function(room) {
        ReportSystem.reportDetailedStatus(room);
    },
    reportPerformance: function() {
        ReportSystem.reportPerformance();
    },
    reportSecurityStatus: function() {
        ReportSystem.reportSecurityStatus();
    },
    reportLinkSystem: function(room) {
        ReportSystem.reportLinkSystem(room);
    },
    
    // 管理功能
    setLogLevel: function(level) {
        LogManager.setLogLevel(level);
    },
    getLogStats: function() {
        return LogManager.getLogStats();
    }
};