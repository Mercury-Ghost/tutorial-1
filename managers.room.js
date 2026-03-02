// 房间管理系统，处理多房间数据同步、资源共享和调配

const config = require('./config.index');
const logger = require('./system.logger');

class RoomManager {
    constructor() {
        this.roomData = {};
        this.lastSync = {};
        this.communicationQueue = {};
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        this.roomData[roomName] = {};
        this.lastSync[roomName] = 0;
        this.communicationQueue[roomName] = [];
        logger.info(`Initialized room manager for ${roomName}`, roomName);
    }
    
    // 运行
    run(room) {
        this.update(room);
        this.syncRoomData(room);
        this.processCommunicationQueue(room);
        this.autoBalanceResources(room);
    }
    
    // 更新
    update(room) {
        const roomName = room.name;
        
        // 检查是否需要更新
        if (Game.time - this.lastSync[roomName] < config.room.containerCheckInterval) {
            return;
        }
        
        this.lastSync[roomName] = Game.time;
        
        // 更新房间数据
        this.updateRoomData(room);
    }
    
    // 更新房间数据
    updateRoomData(room) {
        const roomName = room.name;
        
        // 收集房间基本信息
        const roomInfo = {
            name: roomName,
            controller: {
                level: room.controller ? room.controller.level : 0,
                progress: room.controller ? room.controller.progress : 0,
                progressTotal: room.controller ? room.controller.progressTotal : 0,
                ticksToDowngrade: room.controller ? room.controller.ticksToDowngrade : 0
            },
            energy: {
                available: room.energyAvailable,
                capacity: room.energyCapacityAvailable
            },
            structures: {
                spawns: room.find(FIND_MY_SPAWNS).length,
                extensions: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } }).length,
                towers: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } }).length,
                storages: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } }).length,
                links: room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } }).length
            },
            creeps: {
                total: room.find(FIND_MY_CREEPS).length,
                roles: this.getCreepRolesCount(room)
            },
            hostiles: room.find(FIND_HOSTILE_CREEPS).length,
            constructionSites: room.find(FIND_CONSTRUCTION_SITES).length,
            lastUpdate: Game.time
        };
        
        // 存储房间数据
        this.roomData[roomName] = roomInfo;
        
        // 同步到全局内存
        this.syncToGlobalMemory(roomName, roomInfo);
    }
    
    // 获取creep角色数量
    getCreepRolesCount(room) {
        const creeps = room.find(FIND_MY_CREEPS);
        const roles = {};
        
        creeps.forEach(creep => {
            const role = creep.memory.role || 'unknown';
            roles[role] = (roles[role] || 0) + 1;
        });
        
        return roles;
    }
    
    // 同步到全局内存
    syncToGlobalMemory(roomName, roomInfo) {
        if (!Memory.global) {
            Memory.global = {};
        }
        
        if (!Memory.global.rooms) {
            Memory.global.rooms = {};
        }
        
        Memory.global.rooms[roomName] = roomInfo;
    }
    
    // 同步房间数据
    syncRoomData(room) {
        const roomName = room.name;
        
        // 从全局内存获取其他房间数据
        if (Memory.global && Memory.global.rooms) {
            for (const otherRoomName in Memory.global.rooms) {
                if (otherRoomName !== roomName) {
                    const otherRoomData = Memory.global.rooms[otherRoomName];
                    if (otherRoomData && otherRoomData.lastUpdate && Game.time - otherRoomData.lastUpdate < config.room.containerCheckInterval * 2) {
                        // 其他房间数据有效，存储到本地
                        this.roomData[otherRoomName] = otherRoomData;
                    }
                }
            }
        }
    }
    
    // 处理通信队列
    processCommunicationQueue(room) {
        const roomName = room.name;
        const queue = this.communicationQueue[roomName] || [];
        
        while (queue.length > 0) {
            const message = queue.shift();
            this.processMessage(room, message);
        }
    }
    
    // 处理消息
    processMessage(room, message) {
        const roomName = room.name;
        
        switch (message.type) {
            case 'resource_request':
                this.handleResourceRequest(room, message);
                break;
            case 'resource_response':
                this.handleResourceResponse(room, message);
                break;
            case 'resource_share':
                this.handleResourceShare(room, message);
                break;
            case 'emergency':
                this.handleEmergency(room, message);
                break;
            case 'status_update':
                this.handleStatusUpdate(room, message);
                break;
            default:
                logger.warn(`Unknown message type: ${message.type}`, roomName);
                break;
        }
    }
    
    // 处理资源响应
    handleResourceResponse(room, message) {
        const roomName = room.name;
        const { fromRoom, resourceType, amount, status, estimatedTime, transporters, reason } = message;
        
        switch (status) {
            case 'approved':
                logger.info(`Resource request approved by ${fromRoom}: ${amount} ${resourceType}`, roomName);
                logger.info(`Estimated time: ${estimatedTime} ticks, Transporters: ${transporters}`, roomName);
                // 这里可以添加资源运输的逻辑
                break;
            case 'partial':
                logger.warn(`Resource request partially approved by ${fromRoom}: ${amount} ${resourceType}`, roomName);
                logger.warn(`Reason: ${reason}`, roomName);
                break;
            case 'rejected':
                logger.error(`Resource request rejected by ${fromRoom}: ${reason}`, roomName);
                break;
            default:
                logger.warn(`Unknown resource response status: ${status}`, roomName);
                break;
        }
    }
    
    // 处理资源共享
    handleResourceShare(room, message) {
        const roomName = room.name;
        const { fromRoom, resourceType, amount, status } = message;
        
        logger.info(`Received resource share from ${fromRoom}: ${amount} ${resourceType} (status: ${status})`, roomName);
        
        // 这里可以添加资源共享处理的逻辑
        // 例如接受共享的资源，或者拒绝不需要的资源
    }
    
    // 处理资源请求
    handleResourceRequest(room, message) {
        const roomName = room.name;
        const { fromRoom, resourceType, amount, priority } = message;
        
        logger.info(`Received resource request from ${fromRoom}: ${amount} ${resourceType} (priority: ${priority})`, roomName);
        
        // 检查是否有足够的资源
        const storage = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } })[0];
        if (storage) {
            const availableAmount = storage.store.getUsedCapacity(resourceType);
            if (availableAmount >= amount) {
                // 有足够的资源，可以调配
                logger.info(`Can fulfill resource request: ${amount} ${resourceType}`, roomName);
                
                // 计算需要的运输单位数量
                const transportCapacity = 50; // 假设每个运输单位的容量为50
                const requiredTransporters = Math.ceil(amount / transportCapacity);
                
                // 发送资源调配响应
                this.sendMessage(roomName, fromRoom, {
                    type: 'resource_response',
                    resourceType: resourceType,
                    amount: amount,
                    status: 'approved',
                    estimatedTime: requiredTransporters * 500, // 估计运输时间
                    transporters: requiredTransporters
                });
                
                // 这里可以添加资源运输单位的生成逻辑
            } else {
                logger.warn(`Insufficient resource: ${availableAmount}/${amount} ${resourceType}`, roomName);
                
                // 发送资源调配响应
                this.sendMessage(roomName, fromRoom, {
                    type: 'resource_response',
                    resourceType: resourceType,
                    amount: availableAmount,
                    status: 'partial',
                    reason: 'insufficient_resources'
                });
            }
        } else {
            logger.warn(`No storage available to fulfill resource request`, roomName);
            
            // 发送资源调配响应
            this.sendMessage(roomName, fromRoom, {
                type: 'resource_response',
                resourceType: resourceType,
                amount: 0,
                status: 'rejected',
                reason: 'no_storage'
            });
        }
    }
    
    // 请求资源
    requestResource(fromRoom, toRoom, resourceType, amount, priority = 1) {
        this.sendMessage(fromRoom, toRoom, {
            type: 'resource_request',
            resourceType: resourceType,
            amount: amount,
            priority: priority
        });
        
        logger.info(`Requested ${amount} ${resourceType} from ${toRoom} (priority: ${priority})`, fromRoom);
    }
    
    // 共享资源
    shareResources(room, resourceType, amount, targetRooms) {
        const roomName = room.name;
        
        targetRooms.forEach(targetRoom => {
            this.sendMessage(roomName, targetRoom, {
                type: 'resource_share',
                resourceType: resourceType,
                amount: amount,
                status: 'available'
            });
            
            logger.info(`Sharing ${amount} ${resourceType} with ${targetRoom}`, roomName);
        });
    }
    
    // 自动资源平衡
    autoBalanceResources(room) {
        const roomName = room.name;
        const storage = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } })[0];
        
        if (!storage) return;
        
        // 获取所有资源的存储情况
        const resources = {};
        for (const resourceType in storage.store) {
            if (resourceType !== RESOURCE_ENERGY) {
                const amount = storage.store[resourceType];
                if (amount > config.resource.resourceSharingThreshold) {
                    resources[resourceType] = amount;
                }
            }
        }
        
        // 检查其他房间是否需要这些资源
        const otherRooms = Object.keys(this.roomData).filter(name => name !== roomName);
        
        otherRooms.forEach(otherRoom => {
            const otherRoomData = this.roomData[otherRoom];
            if (otherRoomData) {
                // 这里可以添加更复杂的资源平衡逻辑
                // 例如检查其他房间的资源需求
                for (const [resourceType, amount] of Object.entries(resources)) {
                    // 共享多余的资源
                    const shareAmount = Math.floor(amount * 0.3); // 共享30%的多余资源
                    if (shareAmount > 0) {
                        this.shareResources(room, resourceType, shareAmount, [otherRoom]);
                    }
                }
            }
        });
    }
    
    // 处理紧急情况
    handleEmergency(room, message) {
        const roomName = room.name;
        const { fromRoom, emergencyType, details } = message;
        
        logger.warn(`Received emergency from ${fromRoom}: ${emergencyType}`, roomName);
        logger.warn(`Emergency details: ${JSON.stringify(details)}`, roomName);
        
        // 这里可以添加紧急响应的逻辑
    }
    
    // 处理状态更新
    handleStatusUpdate(room, message) {
        const roomName = room.name;
        const { fromRoom, status } = message;
        
        logger.debug(`Received status update from ${fromRoom}: ${status}`, roomName);
        
        // 这里可以添加状态更新处理的逻辑
    }
    
    // 发送消息
    sendMessage(fromRoom, toRoom, message) {
        if (!this.communicationQueue[toRoom]) {
            this.communicationQueue[toRoom] = [];
        }
        
        const fullMessage = {
            ...message,
            fromRoom: fromRoom,
            timestamp: Game.time
        };
        
        this.communicationQueue[toRoom].push(fullMessage);
        logger.debug(`Sent message from ${fromRoom} to ${toRoom}: ${message.type}`, fromRoom);
    }
    
    // 获取房间数据
    getRoomData(roomName) {
        return this.roomData[roomName] || null;
    }
    
    // 获取所有房间数据
    getAllRoomData() {
        return this.roomData;
    }
    
    // 获取房间状态监控数据
    getRoomStatusMonitor() {
        const monitorData = {};
        
        for (const roomName in this.roomData) {
            const roomInfo = this.roomData[roomName];
            monitorData[roomName] = {
                controllerLevel: roomInfo.controller.level,
                energyAvailable: roomInfo.energy.available,
                energyCapacity: roomInfo.energy.capacity,
                creeps: roomInfo.creeps.total,
                hostiles: roomInfo.hostiles,
                constructionSites: roomInfo.constructionSites,
                lastUpdate: roomInfo.lastUpdate
            };
        }
        
        return monitorData;
    }
}

// 导出单例
module.exports = new RoomManager;