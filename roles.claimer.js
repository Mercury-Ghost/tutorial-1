// Claimer角色逻辑，用于占领新房间

const config = require('./config.index');
const logger = require('./system.logger');

module.exports = {
    run: function(creep) {
        const targetRoom = creep.memory.targetRoom;
        const fromRoom = creep.memory.fromRoom;
        
        if (!targetRoom) {
            logger.error(`Claimer ${creep.name} has no target room`, creep.room.name);
            return;
        }
        
        // 检查是否在目标房间
        if (creep.room.name !== targetRoom) {
            // 前往目标房间
            logger.debug(`Claimer ${creep.name} moving to ${targetRoom}`, creep.room.name);
            const exitDir = creep.room.findExitTo(targetRoom);
            if (exitDir !== ERR_NO_EXIT) {
                const exitPos = creep.pos.findClosestByRange(exitDir);
                creep.moveTo(exitPos);
            } else {
                logger.error(`Claimer ${creep.name} cannot find exit to ${targetRoom}`, creep.room.name);
            }
        } else {
            // 在目标房间，寻找控制器
            const controller = creep.room.controller;
            if (controller) {
                if (controller.owner && controller.owner.username !== config.global.username) {
                    // 控制器已被其他玩家占领
                    logger.error(`Claimer ${creep.name} target room ${targetRoom} is owned by another player`, creep.room.name);
                    creep.suicide();
                } else if (controller.reservation && controller.reservation.username !== config.global.username) {
                    // 控制器已被其他玩家预约
                    logger.warn(`Claimer ${creep.name} target room ${targetRoom} is reserved by another player`, creep.room.name);
                    
                    // 尝试攻击预约
                    const result = creep.attackController(controller);
                    if (result === OK) {
                        logger.info(`Claimer ${creep.name} attacking reservation in ${targetRoom}`, creep.room.name);
                    } else if (result === ERR_NOT_IN_RANGE) {
                        creep.moveTo(controller);
                    } else {
                        logger.error(`Claimer ${creep.name} attackController failed: ${result}`, creep.room.name);
                    }
                } else {
                    // 控制器未被占领，尝试占领
                    const result = creep.claimController(controller);
                    if (result === OK) {
                        logger.info(`Claimer ${creep.name} successfully claimed ${targetRoom}`, creep.room.name);
                        
                        // 通知原房间
                        if (fromRoom) {
                            // 这里可以添加通知逻辑
                        }
                    } else if (result === ERR_NOT_IN_RANGE) {
                        creep.moveTo(controller);
                    } else if (result === ERR_GCL_NOT_ENOUGH) {
                        logger.error(`Claimer ${creep.name} GCL not enough to claim ${targetRoom}`, creep.room.name);
                        creep.suicide();
                    } else {
                        logger.error(`Claimer ${creep.name} claimController failed: ${result}`, creep.room.name);
                    }
                }
            } else {
                logger.error(`Claimer ${creep.name} no controller found in ${targetRoom}`, creep.room.name);
                creep.suicide();
            }
        }
    }
};