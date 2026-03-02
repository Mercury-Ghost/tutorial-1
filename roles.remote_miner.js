// 远程矿工角色逻辑，用于在远程房间采集资源

const config = require('./config.index');
const logger = require('./system.logger');

module.exports = {
    run: function(creep) {
        const targetRoom = creep.memory.targetRoom;
        const fromRoom = creep.memory.fromRoom;
        
        if (!targetRoom) {
            logger.error(`Remote miner ${creep.name} has no target room`, creep.room.name);
            return;
        }
        
        // 检查是否在目标房间
        if (creep.room.name !== targetRoom) {
            // 前往目标房间
            logger.debug(`Remote miner ${creep.name} moving to ${targetRoom}`, creep.room.name);
            const exitDir = creep.room.findExitTo(targetRoom);
            if (exitDir !== ERR_NO_EXIT) {
                const exitPos = creep.pos.findClosestByRange(exitDir);
                creep.moveTo(exitPos);
            } else {
                logger.error(`Remote miner ${creep.name} cannot find exit to ${targetRoom}`, creep.room.name);
            }
        } else {
            // 在目标房间，寻找资源
            const sources = creep.room.find(FIND_SOURCES);
            if (sources.length > 0) {
                // 找到资源，开始采集
                const source = sources[0]; // 简单起见，选择第一个资源点
                
                if (creep.harvest(source) === ERR_NOT_IN_RANGE) {
                    creep.moveTo(source);
                }
            } else {
                // 没有资源，返回原房间
                logger.warn(`Remote miner ${creep.name} found no sources in ${targetRoom}`, creep.room.name);
                creep.suicide();
            }
        }
    }
};