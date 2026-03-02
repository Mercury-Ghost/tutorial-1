// 自动化升级管理器，处理房间控制器的自动升级和能量分配优化

const config = require('./config.index');
const logger = require('./system.logger');

class UpgradeManager {
    constructor() {
        this.upgradeData = {};
        this.energyAllocation = {};
        this.lastUpdate = 0;
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        if (!this.upgradeData[roomName]) {
            this.upgradeData[roomName] = {
                controllerLevel: room.controller ? room.controller.level : 0,
                progress: room.controller ? room.controller.progress : 0,
                progressTotal: room.controller ? room.controller.progressTotal : 0,
                lastUpgrade: 0,
                upgradeHistory: []
            };
            this.energyAllocation[roomName] = {
                upgrade: 0,
                build: 0,
                repair: 0,
                reserve: 0,
                lastAllocation: 0
            };
            logger.info(`Initialized upgrade manager for ${roomName}`, roomName);
        }
    }
    
    // 运行
    run(room) {
        this.updateUpgradeData(room);
        this.optimizeEnergyAllocation(room);
        this.autoUpgradeController(room);
        this.checkRoomLevelUp(room);
    }
    
    // 更新升级数据
    updateUpgradeData(room) {
        const roomName = room.name;
        const controller = room.controller;
        
        if (!controller) {
            return;
        }
        
        const upgradeData = this.upgradeData[roomName];
        
        // 更新控制器数据
        upgradeData.controllerLevel = controller.level;
        upgradeData.progress = controller.progress;
        upgradeData.progressTotal = controller.progressTotal;
        
        // 记录升级历史
        if (Game.time % config.upgrade.historyInterval === 0) {
            upgradeData.upgradeHistory.push({
                time: Game.time,
                progress: controller.progress,
                progressTotal: controller.progressTotal,
                level: controller.level,
                energyAvailable: room.energyAvailable,
                energyCapacity: room.energyCapacityAvailable
            });
            
            // 限制历史记录长度
            if (upgradeData.upgradeHistory.length > config.upgrade.historyLength) {
                upgradeData.upgradeHistory = upgradeData.upgradeHistory.slice(-config.upgrade.historyLength);
            }
        }
        
        upgradeData.lastUpdate = Game.time;
    }
    
    // 优化能量分配
    optimizeEnergyAllocation(room) {
        const roomName = room.name;
        
        // 检查是否需要重新分配能量
        if (Game.time - this.energyAllocation[roomName].lastAllocation < config.upgrade.allocationInterval) {
            return;
        }
        
        const totalEnergy = room.energyCapacityAvailable;
        const availableEnergy = room.energyAvailable;
        const controller = room.controller;
        
        if (!controller) {
            return;
        }
        
        // 根据房间等级和状态计算能量分配比例
        const allocation = this.calculateEnergyAllocation(room, controller);
        
        // 计算实际分配的能量
        const upgradeEnergy = Math.floor(totalEnergy * allocation.upgrade);
        const buildEnergy = Math.floor(totalEnergy * allocation.build);
        const repairEnergy = Math.floor(totalEnergy * allocation.repair);
        const reserveEnergy = totalEnergy - upgradeEnergy - buildEnergy - repairEnergy;
        
        // 更新能量分配数据
        this.energyAllocation[roomName] = {
            upgrade: upgradeEnergy,
            build: buildEnergy,
            repair: repairEnergy,
            reserve: reserveEnergy,
            lastAllocation: Game.time
        };
        
        logger.debug(`Energy allocation for ${roomName}: upgrade=${upgradeEnergy}, build=${buildEnergy}, repair=${repairEnergy}, reserve=${reserveEnergy}`, roomName);
    }
    
    // 计算能量分配比例
    calculateEnergyAllocation(room, controller) {
        const roomName = room.name;
        const level = controller.level;
        const progress = controller.progress / controller.progressTotal;
        
        // 基础分配比例
        let allocation = {
            upgrade: 0.5,
            build: 0.2,
            repair: 0.2,
            reserve: 0.1
        };
        
        // 根据房间等级调整分配比例
        switch (level) {
            case 1:
                // 1级房间优先升级
                allocation.upgrade = 0.7;
                allocation.build = 0.2;
                allocation.repair = 0.05;
                allocation.reserve = 0.05;
                break;
            case 2:
            case 3:
                // 2-3级房间平衡发展
                allocation.upgrade = 0.6;
                allocation.build = 0.25;
                allocation.repair = 0.1;
                allocation.reserve = 0.05;
                break;
            case 4:
            case 5:
                // 4-5级房间开始注重建筑
                allocation.upgrade = 0.4;
                allocation.build = 0.35;
                allocation.repair = 0.2;
                allocation.reserve = 0.05;
                break;
            case 6:
            case 7:
                // 6-7级房间注重维修和扩张
                allocation.upgrade = 0.3;
                allocation.build = 0.3;
                allocation.repair = 0.3;
                allocation.reserve = 0.1;
                break;
            case 8:
                // 8级房间保持状态
                allocation.upgrade = 0.1;
                allocation.build = 0.2;
                allocation.repair = 0.6;
                allocation.reserve = 0.1;
                break;
        }
        
        // 根据升级进度调整分配比例
        if (progress > 0.9) {
            // 接近升级时，增加升级能量比例
            allocation.upgrade += 0.2;
            allocation.build -= 0.1;
            allocation.repair -= 0.1;
        }
        
        // 确保比例总和为1
        const total = Object.values(allocation).reduce((sum, val) => sum + val, 0);
        if (total !== 1) {
            for (const key in allocation) {
                allocation[key] /= total;
            }
        }
        
        return allocation;
    }
    
    // 自动升级控制器
    autoUpgradeController(room) {
        const roomName = room.name;
        const controller = room.controller;
        
        if (!controller) {
            return;
        }
        
        // 检查是否需要升级控制器
        if (controller.level < 8) {
            // 计算需要的升级者数量
            const upgraderCount = this.calculateNeededUpgraders(room, controller);
            
            // 通知生成管理器生成升级者
            // 这里可以添加与生成管理器的通信逻辑
            logger.debug(`Need ${upgraderCount} upgraders in ${roomName}`, roomName);
        }
    }
    
    // 计算需要的升级者数量
    calculateNeededUpgraders(room, controller) {
        const roomName = room.name;
        const level = controller.level;
        const energyCapacity = room.energyCapacityAvailable;
        
        // 基础升级者数量
        let baseCount = 1;
        
        // 根据房间等级调整
        switch (level) {
            case 1:
            case 2:
                baseCount = 1;
                break;
            case 3:
            case 4:
                baseCount = 2;
                break;
            case 5:
            case 6:
                baseCount = 3;
                break;
            case 7:
                baseCount = 4;
                break;
            case 8:
                baseCount = 1;
                break;
        }
        
        // 根据能量容量调整
        if (energyCapacity >= 1000) {
            baseCount += Math.floor(energyCapacity / 1000);
        }
        
        // 根据升级进度调整
        const progress = controller.progress / controller.progressTotal;
        if (progress > 0.9) {
            baseCount += 1;
        }
        
        return baseCount;
    }
    
    // 检查房间等级提升
    checkRoomLevelUp(room) {
        const roomName = room.name;
        const controller = room.controller;
        
        if (!controller) {
            return;
        }
        
        const upgradeData = this.upgradeData[roomName];
        
        // 检查是否升级了
        if (controller.level > upgradeData.controllerLevel) {
            logger.info(`Room ${roomName} upgraded to level ${controller.level}`, roomName);
            
            // 记录升级事件
            upgradeData.upgradeHistory.push({
                time: Game.time,
                event: 'level_up',
                oldLevel: upgradeData.controllerLevel,
                newLevel: controller.level,
                energyAvailable: room.energyAvailable,
                energyCapacity: room.energyCapacityAvailable
            });
            
            // 更新控制器等级
            upgradeData.controllerLevel = controller.level;
            
            // 执行等级提升时的自动配置调整
            this.handleRoomLevelUp(room, controller.level);
        }
    }
    
    // 处理房间等级提升
    handleRoomLevelUp(room, newLevel) {
        const roomName = room.name;
        
        logger.info(`Handling room ${roomName} level up to ${newLevel}`, roomName);
        
        // 根据新等级执行不同的配置调整
        switch (newLevel) {
            case 2:
                // 2级房间：添加扩展和道路
                this.configureLevel2Room(room);
                break;
            case 3:
                // 3级房间：添加更多扩展和塔
                this.configureLevel3Room(room);
                break;
            case 4:
                // 4级房间：添加存储和更多塔
                this.configureLevel4Room(room);
                break;
            case 5:
                // 5级房间：添加链接和终端
                this.configureLevel5Room(room);
                break;
            case 6:
                // 6级房间：添加更多链接和实验室
                this.configureLevel6Room(room);
                break;
            case 7:
                // 7级房间：添加更多实验室和提取器
                this.configureLevel7Room(room);
                break;
            case 8:
                // 8级房间：最大化所有建筑
                this.configureLevel8Room(room);
                break;
        }
    }
    
    // 配置2级房间
    configureLevel2Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 2 room ${roomName}`, roomName);
        
        // 这里可以添加2级房间的配置逻辑
        // 例如：
        // 1. 添加扩展
        // 2. 构建道路
        // 3. 调整角色数量
    }
    
    // 配置3级房间
    configureLevel3Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 3 room ${roomName}`, roomName);
        
        // 这里可以添加3级房间的配置逻辑
        // 例如：
        // 1. 添加更多扩展
        // 2. 构建塔
        // 3. 调整角色数量
    }
    
    // 配置4级房间
    configureLevel4Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 4 room ${roomName}`, roomName);
        
        // 这里可以添加4级房间的配置逻辑
        // 例如：
        // 1. 添加存储
        // 2. 构建更多塔
        // 3. 调整角色数量
    }
    
    // 配置5级房间
    configureLevel5Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 5 room ${roomName}`, roomName);
        
        // 这里可以添加5级房间的配置逻辑
        // 例如：
        // 1. 添加链接
        // 2. 构建终端
        // 3. 调整角色数量
    }
    
    // 配置6级房间
    configureLevel6Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 6 room ${roomName}`, roomName);
        
        // 这里可以添加6级房间的配置逻辑
        // 例如：
        // 1. 添加更多链接
        // 2. 构建实验室
        // 3. 调整角色数量
    }
    
    // 配置7级房间
    configureLevel7Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 7 room ${roomName}`, roomName);
        
        // 这里可以添加7级房间的配置逻辑
        // 例如：
        // 1. 添加更多实验室
        // 2. 构建提取器
        // 3. 调整角色数量
    }
    
    // 配置8级房间
    configureLevel8Room(room) {
        const roomName = room.name;
        logger.info(`Configuring level 8 room ${roomName}`, roomName);
        
        // 这里可以添加8级房间的配置逻辑
        // 例如：
        // 1. 最大化所有建筑
        // 2. 调整角色数量
        // 3. 优化防御系统
    }
    
    // 获取升级数据
    getUpgradeData(roomName) {
        return this.upgradeData[roomName] || {};
    }
    
    // 获取能量分配数据
    getEnergyAllocation(roomName) {
        return this.energyAllocation[roomName] || {};
    }
    
    // 获取升级历史
    getUpgradeHistory(roomName) {
        return this.upgradeData[roomName] ? this.upgradeData[roomName].upgradeHistory : [];
    }
}

// 导出单例
module.exports = new UpgradeManager;