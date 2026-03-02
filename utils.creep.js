// 单位相关工具模块

const config = require('./config.index');
const logger = require('./system.logger');

class CreepUtils {
    // 获取单位身体部件成本
    static getBodyCost(parts) {
        return parts.reduce((sum, part) => sum + BODYPART_COST[part], 0);
    }
    
    // 获取单位身体部件数量
    static getBodyPartCount(creep, partType) {
        return creep.body.filter(part => part.type === partType && part.hits > 0).length;
    }
    
    // 获取单位搬运能力
    static getCarryCapacity(creep) {
        return this.getBodyPartCount(creep, CARRY) * CARRY_CAPACITY;
    }
    
    // 获取单位工作能力
    static getWorkCapacity(creep) {
        return this.getBodyPartCount(creep, WORK);
    }
    
    // 获取单位移动能力
    static getMoveCapacity(creep) {
        return this.getBodyPartCount(creep, MOVE);
    }
    
    // 检查单位是否需要再生
    static needsRenewal(creep) {
        return creep.ticksToLive < CREEP_LIFE_TIME * 0.1;
    }
    
    // 检查单位是否已满
    static isFull(creep) {
        return creep.store.getFreeCapacity() === 0;
    }
    
    // 检查单位是否为空
    static isEmpty(creep) {
        return creep.store.getUsedCapacity() === 0;
    }
    
    // 检查单位是否在工作
    static isWorking(creep) {
        return creep.memory.working || false;
    }
    
    // 设置单位工作状态
    static setWorking(creep, working) {
        creep.memory.working = working;
    }
    
    // 检查单位是否有角色
    static hasRole(creep) {
        return creep.memory.role !== undefined;
    }
    
    // 获取单位角色
    static getRole(creep) {
        return creep.memory.role || 'unknown';
    }
    
    // 设置单位角色
    static setRole(creep, role) {
        creep.memory.role = role;
    }
    
    // 检查单位是否有目标
    static hasTarget(creep) {
        return creep.memory.targetId !== undefined;
    }
    
    // 获取单位目标
    static getTarget(creep) {
        return Game.getObjectById(creep.memory.targetId);
    }
    
    // 设置单位目标
    static setTarget(creep, target) {
        creep.memory.targetId = target.id;
    }
    
    // 清除单位目标
    static clearTarget(creep) {
        delete creep.memory.targetId;
    }
    
    // 检查单位是否在目标附近
    static isNearTarget(creep, target, range = 1) {
        return creep.pos.inRangeTo(target, range);
    }
    
    // 移动到目标
    static moveTo(creep, target, options = {}) {
        const defaultOptions = {
            visualizePathStyle: { stroke: '#ffffff' },
            reusePath: 5,
            serializeMemory: false,
        };
        
        const moveOptions = { ...defaultOptions, ...options };
        return creep.moveTo(target, moveOptions);
    }
    
    // 移动到位置
    static moveToPosition(creep, pos, options = {}) {
        const defaultOptions = {
            visualizePathStyle: { stroke: '#ffffff' },
            reusePath: 5,
            serializeMemory: false,
        };
        
        const moveOptions = { ...defaultOptions, ...options };
        return creep.moveTo(pos, moveOptions);
    }
    
    // 捡取地上的资源
    static pickupResources(creep) {
        const resources = creep.pos.findInRange(FIND_DROPPED_RESOURCES, 1);
        if (resources.length > 0) {
            const resource = resources[0];
            creep.pickup(resource);
            return true;
        }
        return false;
    }
    
    // 修理自己
    static repairSelf(creep) {
        if (creep.hits < creep.hitsMax) {
            // 寻找tower或其他可以治疗的单位
            return false;
        }
        return true;
    }
    
    // 检查单位是否受伤
    static isDamaged(creep) {
        return creep.hits < creep.hitsMax;
    }
    
    // 获取单位状态
    static getStatus(creep) {
        return {
            name: creep.name,
            role: this.getRole(creep),
            working: this.isWorking(creep),
            health: {
                current: creep.hits,
                max: creep.hitsMax,
                percentage: (creep.hits / creep.hitsMax) * 100,
            },
            energy: {
                current: creep.store.getUsedCapacity(RESOURCE_ENERGY),
                max: this.getCarryCapacity(creep),
                percentage: (creep.store.getUsedCapacity(RESOURCE_ENERGY) / this.getCarryCapacity(creep)) * 100,
            },
            body: {
                work: this.getWorkCapacity(creep),
                carry: this.getBodyPartCount(creep, CARRY),
                move: this.getMoveCapacity(creep),
                attack: this.getBodyPartCount(creep, ATTACK),
                rangedAttack: this.getBodyPartCount(creep, RANGED_ATTACK),
                heal: this.getBodyPartCount(creep, HEAL),
                tough: this.getBodyPartCount(creep, TOUGH),
            },
            ticksToLive: creep.ticksToLive,
            needsRenewal: this.needsRenewal(creep),
        };
    }
    
    // 打印单位状态
    static logStatus(creep) {
        const status = this.getStatus(creep);
        logger.debug(`Creep ${creep.name} status: ${JSON.stringify(status)}`, creep.room.name);
    }
    
    // 清理单位内存
    static cleanupMemory(creep) {
        // 清理无效的目标
        if (creep.memory.targetId && !Game.getObjectById(creep.memory.targetId)) {
            delete creep.memory.targetId;
        }
        
        // 清理无效的路径
        if (creep.memory._move) {
            delete creep.memory._move;
        }
    }
    
    // 生成单位名称
    static generateName(role) {
        return `${role}_${Game.time}_${Math.floor(Math.random() * 1000)}`;
    }
}

module.exports = CreepUtils;