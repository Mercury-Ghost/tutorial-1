// 防御者角色，保护房间安全

const logger = require('./system.logger');

class Defender {
    // 运行防御者逻辑
    static run(creep) {
        try {
            // 初始化内存
            if (!creep.memory.working) {
                creep.memory.working = false;
            }
            
            // 执行工作
            if (creep.memory.working) {
                this._attackHostiles(creep);
            } else {
                this._patrol(creep);
            }
        } catch (error) {
            logger.error(`Defender ${creep.name} error: ${error}`, creep.room.name);
        }
    }
    
    // 攻击敌人
    static _attackHostiles(creep) {
        // 查找敌人
        const hostiles = creep.room.find(FIND_HOSTILE_CREEPS);
        
        if (hostiles.length > 0) {
            // 按威胁程度排序（攻击型 > 其他）
            hostiles.sort((a, b) => {
                const getThreatLevel = (creep) => {
                    let threat = 0;
                    threat += creep.getActiveBodyparts(ATTACK) * 2;
                    threat += creep.getActiveBodyparts(RANGED_ATTACK) * 1.5;
                    threat += creep.getActiveBodyparts(HEAL) * 1;
                    threat += creep.getActiveBodyparts(TOUGH) * 0.5;
                    return threat;
                };
                
                return getThreatLevel(b) - getThreatLevel(a);
            });
            
            const target = hostiles[0];
            
            if (target) {
                const result = creep.attack(target);
                
                switch (result) {
                    case OK:
                        // 攻击成功
                        break;
                    case ERR_NOT_IN_RANGE:
                        creep.moveTo(target, { visualizePathStyle: { stroke: '#ff0000' } });
                        break;
                    case ERR_INVALID_TARGET:
                        logger.warn(`Defender ${creep.name} invalid attack target`, creep.room.name);
                        break;
                    default:
                        logger.warn(`Defender ${creep.name} attack error: ${result}`, creep.room.name);
                        break;
                }
            }
        } else {
            // 没有敌人，开始巡逻
            creep.memory.working = false;
        }
    }
    
    // 巡逻
    static _patrol(creep) {
        // 定义巡逻点
        const patrolPoints = [
            { x: 25, y: 25 }, // 房间中心
            { x: 10, y: 10 }, // 左上角
            { x: 40, y: 10 }, // 右上角
            { x: 10, y: 40 }, // 左下角
            { x: 40, y: 40 }, // 右下角
        ];
        
        // 初始化巡逻点索引
        if (!creep.memory.patrolIndex) {
            creep.memory.patrolIndex = 0;
        }
        
        // 获取当前巡逻点
        const currentPoint = patrolPoints[creep.memory.patrolIndex];
        const targetPos = new RoomPosition(currentPoint.x, currentPoint.y, creep.room.name);
        
        // 移动到巡逻点
        if (creep.pos.isNearTo(targetPos)) {
            // 到达巡逻点，移动到下一个
            creep.memory.patrolIndex = (creep.memory.patrolIndex + 1) % patrolPoints.length;
        } else {
            creep.moveTo(targetPos, { visualizePathStyle: { stroke: '#00ff00' } });
        }
        
        // 检查是否有敌人
        const hostiles = creep.room.find(FIND_HOSTILE_CREEPS);
        if (hostiles.length > 0) {
            creep.memory.working = true;
        }
    }
    
    // 检查是否需要防御者
    static needDefenders(room) {
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        
        if (hostiles.length > 0) {
            return hostiles.length;
        }
        
        // 检查是否有入侵警告
        if (Memory.rooms[room.name] && Memory.rooms[room.name].invasionWarning) {
            return 1;
        }
        
        return 0;
    }
    
    // 获取角色配置
    static getConfig() {
        return {
            role: 'defender',
            bodyParts: [TOUGH, ATTACK, MOVE],
            maxParts: 10,
            minCount: 0,
            priority: 5,
        };
    }
}

module.exports = Defender;