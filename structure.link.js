// structure.link.js - Link建筑管理
const config = require('./config');
const utils = require('./utils');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有Link的逻辑
     */
    run: function() {
        // 检查Link系统是否启用
        if (!config.ENERGY.FEATURES.LINK_SYSTEM) {
            return;
        }
        
        // 为每个房间运行Link传输逻辑
        for (let roomName in Game.rooms) {
            let room = Game.rooms[roomName];
            if (room.controller && room.controller.my) {
                this.manageRoomLinks(room);
            }
        }
    },
    
    /**
     * 管理房间内的Link能量传输
     * @param {Room} room - 房间对象
     */
    manageRoomLinks: function(room) {
        // 查找基地Link和控制器Link
        const baseLink = utils.FIND.baseLink(room);
        const controllerLink = utils.FIND.controllerLink(room);
        
        // 如果两个Link都存在，管理它们之间的能量传输
        if (baseLink && controllerLink) {
            this.manageLinkTransfer(baseLink, controllerLink);
        }
        
        // 更新Link状态报告
        this.updateLinkStatusReport(room, baseLink, controllerLink);
    },
    
    /**
     * 管理Link之间的能量传输
     * @param {StructureLink} baseLink - 基地Link
     * @param {StructureLink} controllerLink - 控制器Link
     */
    manageLinkTransfer: function(baseLink, controllerLink) {
        // 检查基地Link是否可以发送能量
        const baseLinkStatus = utils.LINK.getEnergyStatus(baseLink);
        const controllerLinkStatus = utils.LINK.getEnergyStatus(controllerLink);
        
        // 如果基地Link能量足够且不在冷却期
        if (utils.LINK.isAvailable(baseLink)) {
            // 计算控制器Link是否需要能量
            if (controllerLinkStatus.energy < config.LINK.THRESHOLDS.CONTROLLER_LINK_ENERGY_TARGET) {
                // 计算最佳传输能量值
                const transferAmount = utils.LINK.getOptimalTransferAmount(baseLink, controllerLink);
                
                if (transferAmount >= config.LINK.THRESHOLDS.MIN_ENERGY_TO_SEND) {
                    // 执行传输
                    const result = baseLink.transferEnergy(controllerLink, transferAmount);
                    
                    if (result === OK) {
                        report.debug(
                            `Link传输: 基地Link(${baseLinkStatus.energy}->${baseLinkStatus.energy - transferAmount}) → 控制器Link(${controllerLinkStatus.energy}->${controllerLinkStatus.energy + transferAmount})`,
                            'structure.link',
                            null,
                            baseLink.room.name
                        );
                        
                        // 记录传输统计
                        this.recordLinkTransfer(baseLink, controllerLink, transferAmount);
                    } else if (result !== OK) {
                        report.warn(
                            `Link传输失败: ${result}`,
                            'structure.link',
                            null,
                            baseLink.room.name
                        );
                    }
                }
            }
        }
        
        // 检查是否有过热的Link需要报告
        if (baseLink.cooldown > 0 && baseLink.cooldown > config.LINK.THRESHOLDS.COOLDOWN) {
            report.debug(
                `基地Link冷却中: ${baseLink.cooldown} ticks`,
                'structure.link',
                null,
                baseLink.room.name
            );
        }
        
        if (controllerLink.cooldown > 0 && controllerLink.cooldown > config.LINK.THRESHOLDS.COOLDOWN) {
            report.debug(
                `控制器Link冷却中: ${controllerLink.cooldown} ticks`,
                'structure.link',
                null,
                controllerLink.room.name
            );
        }
    },
    
    /**
     * 记录Link传输统计
     * @param {StructureLink} sourceLink - 源Link
     * @param {StructureLink} targetLink - 目标Link
     * @param {number} amount - 传输能量量
     */
    recordLinkTransfer: function(sourceLink, targetLink, amount) {
        const room = sourceLink.room;
        
        if (!room.memory.linkStats) {
            room.memory.linkStats = {
                totalTransfers: 0,
                totalEnergy: 0,
                lastTransfer: Game.time,
                sourceLinkId: sourceLink.id,
                targetLinkId: targetLink.id
            };
        }
        
        room.memory.linkStats.totalTransfers++;
        room.memory.linkStats.totalEnergy += amount;
        room.memory.linkStats.lastTransfer = Game.time;
    },
    
    /**
     * 更新Link状态报告
     * @param {Room} room - 房间对象
     * @param {StructureLink} baseLink - 基地Link
     * @param {StructureLink} controllerLink - 控制器Link
     */
    updateLinkStatusReport: function(room, baseLink, controllerLink) {
        // 每100ticks报告一次
        if (Game.time % 100 !== 0) return;
        
        if (!baseLink && !controllerLink) {
            report.debug(`房间 ${room.name}: 没有找到Link`, 'structure.link');
            return;
        }
        
        let reportLines = [];
        
        if (baseLink) {
            const baseStatus = utils.LINK.getEnergyStatus(baseLink);
            reportLines.push(`基地Link: ${baseStatus.energy}/${baseStatus.capacity} (${Math.round(baseStatus.ratio * 100)}%)`);
        }
        
        if (controllerLink) {
            const controllerStatus = utils.LINK.getEnergyStatus(controllerLink);
            reportLines.push(`控制器Link: ${controllerStatus.energy}/${controllerStatus.capacity} (${Math.round(controllerStatus.ratio * 100)}%)`);
        }
        
        if (room.memory.linkStats) {
            const stats = room.memory.linkStats;
            reportLines.push(`传输统计: ${stats.totalTransfers}次传输, ${stats.totalEnergy}总能量`);
            
            const timeSinceLast = Game.time - stats.lastTransfer;
            if (timeSinceLast > 100) {
                reportLines.push(`最后传输: ${timeSinceLast} ticks前`);
            }
        }
        
        report.info(`Link状态: ${reportLines.join(', ')}`, 'structure.link', null, room.name);
    },
    
    /**
     * 获取Link系统效率报告
     * @param {Room} room - 房间对象
     * @returns {Object} 效率报告
     */
    getLinkEfficiencyReport: function(room) {
        const report = {
            hasLinkSystem: config.ENERGY.FEATURES.LINK_SYSTEM,
            baseLinkExists: false,
            controllerLinkExists: false,
            baseLinkStatus: null,
            controllerLinkStatus: null,
            transferStats: null,
            efficiency: 0
        };
        
        const baseLink = utils.FIND.baseLink(room);
        const controllerLink = utils.FIND.controllerLink(room);
        
        if (baseLink) {
            report.baseLinkExists = true;
            report.baseLinkStatus = utils.LINK.getEnergyStatus(baseLink);
        }
        
        if (controllerLink) {
            report.controllerLinkExists = true;
            report.controllerLinkStatus = utils.LINK.getEnergyStatus(controllerLink);
        }
        
        if (room.memory.linkStats) {
            report.transferStats = room.memory.linkStats;
            
            // 计算效率（基于传输频率）
            const timeSinceLast = Game.time - (room.memory.linkStats.lastTransfer || 0);
            if (timeSinceLast < 100) {
                report.efficiency = 100 - timeSinceLast;
            } else {
                report.efficiency = 0;
            }
        }
        
        return report;
    }
};