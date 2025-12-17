// role.carrier.js - 搬运者角色
const utils = require('./utils');
const config = require('./config');
const report = require('./combined.report');

module.exports = {
    /**
     * 运行所有搬运者
     */
    run: function() {
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            if (creep.memory.role === config.ROLES.CARRIER.NAME) {
                this.runCarrier.call(this, creep);
            }
        }
    },
    
    /**
     * 清除容器锁定
     * @param {Creep} creep - 搬运者对象
     */
    clearContainerLock: function(creep) {
        delete creep.memory.lockedContainerId;
        delete creep.memory.lockedTargetId;
        delete creep.memory.lockedAction;
        delete creep.memory.lockedTick;
        delete creep.memory.lastTargetCheck;
        delete creep.memory.waitingAtHub;
        
        // 立即更新容器列表
        this.updateContainerList(creep);
        
        report.debug(`搬运者${creep.name}清除容器锁定`, 'role.carrier');
    },

    /**
     * 运行单个搬运者
     * @param {Creep} creep - 搬运者对象
     */
    runCarrier: function(creep) {
        // 简化工作状态判断
        if (creep.store.getFreeCapacity() > 0 && !creep.memory.working) {
            creep.memory.working = false;
        } else if (creep.store.getUsedCapacity() === 0) {
            creep.memory.working = false;
        } else {
            creep.memory.working = true;
        }
        
        // 更新容器列表（每10个tick更新一次）
        if (!creep.memory.containerIdsLastUpdate || Game.time - creep.memory.containerIdsLastUpdate > 10) {
            this.updateContainerList(creep);
        }
        
        // 根据状态执行相应任务
        if (!creep.memory.working) {
            this.collectFromContainers(creep);
        } else {
            this.deliverToHub(creep);
        }
    },
    
    /**
     * 更新搬运者的容器列表
     * @param {Creep} creep - 搬运者对象
     */
    updateContainerList: function(creep) {
        let room = creep.room;
        let hub = utils.FIND.energyHub(room);
        
        if (!hub) {
            report.warn(`找不到能量中心，无法更新容器列表`, 'role.carrier', creep.name);
            return;
        }
        
        // 获取所有非能量中心的容器
        let allContainers = utils.FIND.findEnergyContainers(room, true); // 排除能量中心容器
        
        // 过滤出有能量的容器
        let containersWithEnergy = [];
        for (let i = 0; i < allContainers.length; i++) {
            let container = allContainers[i];
            if (container.store && container.store[RESOURCE_ENERGY] > config.CREEP.MIN_ENERGY.CONTAINER_WITHDRAW) {
                containersWithEnergy.push({
                    id: container.id,
                    energy: container.store[RESOURCE_ENERGY] || 0
                });
            }
        }
        
        // 按能量从高到低排序
        containersWithEnergy.sort((a, b) => b.energy - a.energy);
        
        // 存储容器ID列表
        creep.memory.containerIds = containersWithEnergy.map(c => c.id);
        creep.memory.containerIdsLastUpdate = Game.time;
        
        if (containersWithEnergy.length > 0) {
            report.debug(`搬运者${creep.name}容器列表更新：${containersWithEnergy.length}个容器，最高能量${containersWithEnergy[0].energy}`, 'role.carrier');
        }
    },
    
    /**
     * 从矿点容器收集能量
     * @param {Creep} creep - 搬运者对象
     * @returns {boolean} 是否成功执行
     */
    collectFromContainers: function(creep) {
        let room = creep.room;
        let hub = utils.FIND.energyHub(room);
        
        // 检查是否已锁定目标容器
        if (creep.memory.lockedContainerId) {
            let target = Game.getObjectById(creep.memory.lockedContainerId);
            
            // 每5个tick验证一次目标是否有效
            if (!creep.memory.lastTargetCheck || Game.time - creep.memory.lastTargetCheck > 5) {
                if (!target) {
                    // 容器不存在，清除锁定
                    report.debug(`容器不存在，清除锁定`, 'role.carrier', creep.name);
                    this.clearContainerLock(creep);
                    creep.memory.lastTargetCheck = Game.time;
                    return false;
                }
                
                // 检查容器是否是能量中心（不应该锁定能量中心）
                if (hub && target.id === hub.id) {
                    report.debug(`容器是能量中心，清除锁定`, 'role.carrier', creep.name);
                    this.clearContainerLock(creep);
                    creep.memory.lastTargetCheck = Game.time;
                    return false;
                }
                
                if (target.store && target.store[RESOURCE_ENERGY] <= 0) {
                    // 容器没能量了，清除锁定
                    report.debug(`容器${target.id}已空，清除锁定`, 'role.carrier', creep.name);
                    this.clearContainerLock(creep);
                    creep.memory.lastTargetCheck = Game.time;
                    return false;
                }
                
                // 检查容器距离，如果太远且能量不足，放弃该容器
                const distance = creep.pos.getRangeTo(target);
                const energyInContainer = target.store[RESOURCE_ENERGY] || 0;
                const creepCapacity = creep.store.getFreeCapacity();
                
                if (distance > 10 && energyInContainer < creepCapacity) {
                    // 容器太远且能量不足，不值得去
                    report.debug(`容器${target.id.substring(0, 8)}...太远且能量不足(${energyInContainer})，放弃`, 'role.carrier', creep.name);
                    this.clearContainerLock(creep);
                    creep.memory.lastTargetCheck = Game.time;
                    return false;
                }
                
                creep.memory.lastTargetCheck = Game.time;
            }
            
            if (target) {
                // 再次确认目标不是能量中心
                if (hub && target.id === hub.id) {
                    report.debug(`锁定目标是能量中心，清除锁定`, 'role.carrier', creep.name);
                    this.clearContainerLock(creep);
                    return false;
                }
                
                // 检查容器是否还有能量
                if (target.store && target.store[RESOURCE_ENERGY] > 0) {
                    let result = creep.withdraw(target, RESOURCE_ENERGY);
                    
                    if (result === ERR_NOT_IN_RANGE) {
                        utils.CREEP.lockAndMoveToTarget(creep, target, 'withdraw');
                        return true;
                    } else if (result === OK) {
                        // 成功取到能量，保持锁定直到运送到hub
                        creep.memory.lastSuccessTime = Game.time;
                        return true;
                    } else if (result === ERR_NOT_ENOUGH_RESOURCES) {
                        // 容器空了，清除锁定
                        report.debug(`容器${target.id}已空，清除锁定`, 'role.carrier', creep.name);
                        this.clearContainerLock(creep);
                        return false;
                    } else if (result === ERR_INVALID_TARGET) {
                        // 目标无效，清除锁定
                        report.debug(`容器${target.id}无效，清除锁定`, 'role.carrier', creep.name);
                        this.clearContainerLock(creep);
                        return false;
                    }
                } else {
                    // 容器没能量了，清除锁定
                    this.clearContainerLock(creep);
                }
            } else {
                // 容器不存在了，清除锁定
                this.clearContainerLock(creep);
            }
        }
        
        // 没有锁定容器或锁定无效，从memory中选择能量最多的容器
        if (!creep.memory.containerIds || creep.memory.containerIds.length === 0) {
            // 没有可用容器，等待
            if (!creep.memory.waitingAtHub) {
                let hub = utils.FIND.energyHub(room);
                if (hub && !creep.pos.isNearTo(hub)) {
                    creep.moveTo(hub, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                        maxOps: 500
                    });
                }
                creep.memory.waitingAtHub = true;
            }
            return false;
        }
        
        // 获取能量中心（用于排除）
        let hubId = hub ? hub.id : null;
        
        // 查找能量最多的可用容器，排除能量中心
        let bestContainer = null;
        let maxEnergy = 0;
        
        for (let i = 0; i < creep.memory.containerIds.length; i++) {
            let containerId = creep.memory.containerIds[i];
            
            // 跳过能量中心
            if (hubId && containerId === hubId) {
                continue;
            }
            
            let container = Game.getObjectById(containerId);
            
            if (container && container.store && container.store[RESOURCE_ENERGY] > maxEnergy) {
                // 不再检查容器是否被其他搬运者锁定
                bestContainer = container;
                maxEnergy = container.store[RESOURCE_ENERGY];
            }
        }
        
        if (!bestContainer) {
            // 没有可用容器，等待
            if (!creep.memory.waitingAtHub) {
                let hub = utils.FIND.energyHub(room);
                if (hub && !creep.pos.isNearTo(hub)) {
                    creep.moveTo(hub, {
                        visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                        maxOps: 500
                    });
                }
                creep.memory.waitingAtHub = true;
            }
            return false;
        }
        
        // 再次确认容器不是能量中心
        if (hubId && bestContainer.id === hubId) {
            report.warn(`选择的容器是能量中心，跳过`, 'role.carrier', creep.name);
            return false;
        }
        
        // 锁定这个容器（非能量中心容器）
        creep.memory.lockedContainerId = bestContainer.id;
        creep.memory.waitingAtHub = false;
        
        report.debug(`搬运者${creep.name}锁定容器${bestContainer.id.substring(0, 8)}...，能量${maxEnergy}`, 'role.carrier');
        
        // 前往锁定容器取能量
        let result = creep.withdraw(bestContainer, RESOURCE_ENERGY);
        if (result === ERR_NOT_IN_RANGE) {
            utils.CREEP.lockAndMoveToTarget(creep, bestContainer, 'withdraw');
            return true;
        } else if (result === OK) {
            return true;
        }
        
        return false;
    },
    
    /**
     * 将能量运输到能量中心
     * @param {Creep} creep - 搬运者对象
     * @returns {boolean} 是否成功执行
     */
    deliverToHub: function(creep) {
        let room = creep.room;
        let hub = utils.FIND.energyHub(room);
        
        if (!hub) {
            report.error(`找不到能量中心`, 'role.carrier', creep.name);
            return false;
        }
        
        // 检查hub是否有容量
        if (hub.store && hub.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
            // hub已满，原地等待
            if (!creep.pos.isNearTo(hub)) {
                creep.moveTo(hub, {
                    visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                    reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE
                });
            }
            return true;
        }
        
        // 运输能量到hub - 不锁定能量中心
        if (creep.transfer(hub, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE) {
            // 直接移动到能量中心，不锁定
            creep.moveTo(hub, {
                visualizePathStyle: { stroke: config.FLAGS.PATH_COLORS.DELIVER },
                reusePath: config.GAME.TARGET_LOCKING.PATH_REUSE
            });
            return true;
        } else if (creep.transfer(hub, RESOURCE_ENERGY) === OK) {
            // 成功完成一次运输，清除所有锁定
            this.clearContainerLock(creep);
            
            report.debug(`搬运者${creep.name}完成一次运输，清除容器锁定`, 'role.carrier');
            return true;
        }
        
        return false;
    }
};