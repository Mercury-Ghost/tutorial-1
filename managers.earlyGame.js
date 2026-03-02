// ??????????????????????????¦Å?????????????

const config = require('./config.index');
const logger = require('./system.logger');

class EarlyGameManager {
    constructor() {
        this.roomStates = {};
        this.switchingRooms = {};
    }
    
    // ?????
    init(room) {
        const roomName = room.name;
        if (!this.roomStates[roomName]) {
            this.roomStates[roomName] = {
                enabled: true,
                lastCheck: 0,
                sourceAssignments: {},
                transitionProgress: 0
            };
            logger.info(`Initialized early game manager for ${roomName}`, roomName);
        }
    }
    
    // ??????????
    run(room) {
        const roomName = room.name;
        const state = this.roomStates[roomName];
        
        // ??????????§Ý?????????
        if (state && !this.switchingRooms[roomName] && this.shouldSwitchToFullSystem(room)) {
            this.startTransition(room);
            return;
        }
        
        // ?????????????
        if (state && state.enabled) {
            this.manageEarlyGame(room);
        }
        
        // ????§Ý?????
        if (this.switchingRooms[roomName]) {
            this.checkTransitionProgress(room);
        }
    }
    
    // ??????????§Ý?????????
    shouldSwitchToFullSystem(room) {
        const conditions = config.earlyGame.switchConditions;
        
        // ???????????
        if (room.controller && room.controller.level < conditions.minControllerLevel) {
            return false;
        }
        
        // ???container????
        const containers = room.find(Game.FIND_STRUCTURES, {
            filter: s => s.structureType === Game.STRUCTURE_CONTAINER
        });
        if (containers.length < conditions.minContainers) {
            return false;
        }
        
        // ???????????
        if (room.energyCapacityAvailable < conditions.minEnergyCapacity) {
            return false;
        }
        
        // ???creep????
        const creeps = room.find(Game.FIND_MY_CREEPS);
        const creepCounts = {};
        creeps.forEach(creep => {
            creepCounts[creep.memory.role] = (creepCounts[creep.memory.role] || 0) + 1;
        });
        
        for (const [role, minCount] of Object.entries(conditions.minCreeps)) {
            if ((creepCounts[role] || 0) < minCount) {
                return false;
            }
        }
        
        return true;
    }
    
    // ??????§Ý?
    startTransition(room) {
        const roomName = room.name;
        this.switchingRooms[roomName] = {
            started: Game.time,
            completed: false,
            requiredRoles: ['harvester', 'upgrader', 'builder', 'carrier', 'supplier'],
            spawnedRoles: []
        };
        
        // ????????
        if (this.roomStates[roomName]) {
            this.roomStates[roomName].enabled = false;
            this.roomStates[roomName].transitionProgress = 1;
        }
        
        logger.info(`Starting transition to full system for room ${roomName}`, roomName);
    }
    
    // ????§Ý?????
    checkTransitionProgress(room) {
        const roomName = room.name;
        const transition = this.switchingRooms[roomName];
        
        if (!transition || transition.completed) {
            return;
        }
        
        // ??????????????????§Ò??????
        const creeps = room.find(FIND_MY_CREEPS);
        const creepCounts = {};
        creeps.forEach(creep => {
            creepCounts[creep.memory.role] = (creepCounts[creep.memory.role] || 0) + 1;
        });
        
        // ???????????????????
        const missingRoles = transition.requiredRoles.filter(role => {
            return (creepCounts[role] || 0) < 1;
        });
        
        if (missingRoles.length === 0) {
            // ???§Ò??????????????????§Ý?
            transition.completed = true;
            this.completeTransition(room);
        } else {
            // ??????????????
            this.trySpawnMissingRoles(room, missingRoles);
        }
    }
    
    // ??????????????
    trySpawnMissingRoles(room, missingRoles) {
        const spawns = room.find(FIND_MY_SPAWNS);
        if (spawns.length === 0) {
            return;
        }
        
        const spawn = spawns[0];
        if (spawn.spawning) {
            return;
        }
        
        // ?????????????
        const priorityRoles = ['harvester', 'upgrader', 'builder', 'carrier', 'supplier'];
        const nextRole = priorityRoles.find(role => missingRoles.includes(role));
        
        if (nextRole) {
            const energyCapacity = room.energyCapacityAvailable;
            const parts = this.calculateCreepParts(nextRole, energyCapacity);
            const name = `${nextRole}_transition_${Game.time}_${Math.floor(Math.random() * 1000)}`;
            
            const memory = {
                role: nextRole,
                spawnRoom: room.name,
                working: false,
                earlyGame: false
            };
            
            const result = spawn.spawnCreep(parts, name, {
                memory: memory
            });
            
            if (result === OK) {
                logger.info(`Spawning transition ${nextRole}: ${name}`, room.name);
                if (this.switchingRooms[room.name]) {
                    this.switchingRooms[room.name].spawnedRoles.push(nextRole);
                }
            }
        }
    }
    
    // ??????§Ý?
    completeTransition(room) {
        const roomName = room.name;
        
        logger.info(`Completed transition to full system for room ${roomName}`, roomName);
        
        // ?????§Ý???
        delete this.switchingRooms[roomName];
        
        if (this.roomStates[roomName]) {
            this.roomStates[roomName].transitionProgress = 100;
        }
    }
    
    // ???????????
    manageEarlyGame(room) {
        const roomName = room.name;
        const state = this.roomStates[roomName];
        
        // ????????œý
        this.planRoomLayout(room);
        
        // ??????????
        this.manageHarvesters(room, state);
        
        // ???????????
        this.manageCreepProduction(room);
    }
    
    // ?œý??????
    planRoomLayout(room) {
        // ???container????
        const containers = room.find(Game.FIND_STRUCTURES, {
            filter: s => s.structureType === Game.STRUCTURE_CONTAINER
        });
        
        // ??ýn??????????
        const constructionSites = room.find(Game.FIND_CONSTRUCTION_SITES, {
            filter: s => s.structureType === Game.STRUCTURE_CONTAINER
        });
        
        // ??§Ö????????containers??????????????§Ó???œý
        if (containers.length + constructionSites.length < 2) {
            // ??????????
            this.placeSourceContainers(room);
        }
        
        // ???????
        this.placeExtensions(room);
        
        // ??????œý
        if (!Memory.rooms[room.name]) {
            Memory.rooms[room.name] = {};
        }
        if (!Memory.rooms[room.name].layoutPlanned) {
            Memory.rooms[room.name].layoutPlanned = true;
            logger.info(`Early game room layout planned for ${room.name}`, room.name);
        }
    }
    
    // ??????????
    placeSourceContainers(room) {
        const sources = room.find(Game.FIND_SOURCES);
        
        sources.forEach(source => {
            // ???????????????
            const existingContainers = room.find(Game.FIND_STRUCTURES, {
                filter: structure => {
                    return structure.structureType === Game.STRUCTURE_CONTAINER && 
                           structure.pos.inRangeTo(source.pos, 1);
                }
            });
            
            // ??????????§ß???????
            const existingSites = room.find(Game.FIND_CONSTRUCTION_SITES, {
                filter: site => {
                    return site.structureType === Game.STRUCTURE_CONTAINER && 
                           site.pos.inRangeTo(source.pos, 1);
                }
            });
            
            // ????????????????????container
            if (existingContainers.length === 0 && existingSites.length === 0) {
                // ???????¦Ë?¡Â???????
                const containerPos = this.findOptimalContainerPosition(source);
                if (containerPos && !containerPos.isEqualTo(source.pos)) {
                    const result = room.createConstructionSite(containerPos, Game.STRUCTURE_CONTAINER);
                    if (result === Game.OK) {
                        logger.info(`Placed container construction site near source ${source.id} in ${room.name}`, room.name);
                    } else {
                        logger.warn(`Failed to place container near source ${source.id}: ${result}`, room.name);
                    }
                }
            }
        });
    }
    
    // ???????????¦Ë??
    findOptimalContainerPosition(source) {
        // ???????¦¶??¦Ë??
        const offsets = [
            {x: 0, y: -1}, // TOP
            {x: 1, y: -1}, // TOP_RIGHT
            {x: 1, y: 0},  // RIGHT
            {x: 1, y: 1},  // BOTTOM_RIGHT
            {x: 0, y: 1},  // BOTTOM
            {x: -1, y: 1}, // BOTTOM_LEFT
            {x: -1, y: 0}, // LEFT
            {x: -1, y: -1} // TOP_LEFT
        ];
        
        for (const offset of offsets) {
            const x = source.pos.x + offset.x;
            const y = source.pos.y + offset.y;
            const pos = new RoomPosition(x, y, source.room.name);
            
            // ???¦Ë?????????§¹??¦¶??
            if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                try {
                    const terrain = pos.lookFor(LOOK_TERRAIN)[0];
                    if (terrain === 'plain' || terrain === 'swamp') {
                        // ???????§ß?
                        const structures = pos.lookFor(LOOK_STRUCTURES);
                        if (structures.length === 0) {
                            // ???????§ß???????
                            const constructionSites = pos.lookFor(LOOK_CONSTRUCTION_SITES);
                            if (constructionSites.length === 0) {
                                return pos;
                            }
                        }
                    }
                } catch (error) {
                    // ¦Ë????§¹??????
                }
            }
        }
        
        // ?????§Ü????¦Ë???????null
        return null;
    }
    
    // ???????
    placeExtensions(room) {
        // ??????????????????
        const existingExtensions = room.find(Game.FIND_STRUCTURES, {
            filter: structure => structure.structureType === Game.STRUCTURE_EXTENSION
        });
        
        // ??????????????????????
        const existingSites = room.find(Game.FIND_CONSTRUCTION_SITES, {
            filter: site => site.structureType === Game.STRUCTURE_EXTENSION
        });
        
        // ??????????????????
        const controllerLevel = room.controller ? room.controller.level : 1;
        const maxExtensions = CONTROLLER_STRUCTURES[STRUCTURE_EXTENSION][controllerLevel];
        const extensionsToPlace = maxExtensions - existingExtensions.length - existingSites.length;
        
        if (extensionsToPlace > 0) {
            // ???spawn
            const spawns = room.find(FIND_MY_SPAWNS);
            if (spawns.length > 0) {
                const spawn = spawns[0];
                
                // ??spawn??¦¶???????
                let placed = 0;
                
                // ???spawn??¦¶??¦Ë??
                const offsets = [
                    {x: 0, y: -1}, // TOP
                    {x: 1, y: -1}, // TOP_RIGHT
                    {x: 1, y: 0},  // RIGHT
                    {x: 1, y: 1},  // BOTTOM_RIGHT
                    {x: 0, y: 1},  // BOTTOM
                    {x: -1, y: 1}, // BOTTOM_LEFT
                    {x: -1, y: 0}, // LEFT
                    {x: -1, y: -1} // TOP_LEFT
                ];
                
                for (const offset of offsets) {
                    if (placed >= extensionsToPlace) {
                        break;
                    }
                    
                    const x = spawn.pos.x + offset.x;
                    const y = spawn.pos.y + offset.y;
                    const pos = new RoomPosition(x, y, spawn.room.name);
                    
                    // ???¦Ë?????????§¹??¦¶??
                    if (x >= 0 && x < 50 && y >= 0 && y < 50) {
                        try {
                            const terrain = pos.lookFor(LOOK_TERRAIN)[0];
                            if (terrain === 'plain' || terrain === 'swamp') {
                                // ???????§ß?
                                const structures = pos.lookFor(LOOK_STRUCTURES);
                                if (structures.length === 0) {
                                    // ???????§ß???????
                                    const constructionSites = pos.lookFor(LOOK_CONSTRUCTION_SITES);
                                    if (constructionSites.length === 0) {
                                        const result = room.createConstructionSite(pos, STRUCTURE_EXTENSION);
                                        if (result === OK) {
                                            logger.info(`Placed extension construction site near spawn in ${room.name}`, room.name);
                                            placed++;
                                        }
                                    }
                                }
                            }
                        } catch (error) {
                            // ¦Ë????§¹??????
                        }
                    }
                }
            }
        }
    }
    
    // ?????????
    manageHarvesters(room, state) {
        const sources = room.find(FIND_SOURCES);
        const harvesters = room.find(FIND_MY_CREEPS, {
            filter: creep => creep.memory.role === 'harvester'
        });
        
        // ??????????????
        sources.forEach(source => {
            const sourceId = source.id;
            const assignedHarvesters = harvesters.filter(
                creep => creep.memory.targetSource === sourceId
            );
            
            // ???????????????????????
            if (assignedHarvesters.length === 0) {
                // ??????????????????
                if (state && state.sourceAssignments) {
                    state.sourceAssignments[sourceId] = true;
                }
            }
        });
    }
    
    // ???????????
    manageCreepProduction(room) {
        const spawns = room.find(FIND_MY_SPAWNS);
        if (spawns.length === 0) {
            return;
        }
        
        const spawn = spawns[0];
        if (spawn.spawning) {
            return;
        }
        
        const creeps = room.find(FIND_MY_CREEPS);
        const creepCounts = {};
        creeps.forEach(creep => {
            creepCounts[creep.memory.role] = (creepCounts[creep.memory.role] || 0) + 1;
        });
        
        // ?????????????
        const sources = room.find(FIND_SOURCES);
        const neededHarvesters = sources.length * config.earlyGame.maxHarvestersPerSource;
        
        if ((creepCounts.harvester || 0) < neededHarvesters) {
            // ?????????
            this.spawnEarlyCreep(spawn, 'harvester');
            return;
        }
        
        // ??????????
        if ((creepCounts.upgrader || 0) < config.roles.upgrader.minCount) {
            this.spawnEarlyCreep(spawn, 'upgrader');
            return;
        }
        
        // ??????????
        if ((creepCounts.builder || 0) < config.roles.builder.minCount) {
            this.spawnEarlyCreep(spawn, 'builder');
            return;
        }
    }
    
    // ????????creep
    spawnEarlyCreep(spawn, role) {
        const energyCapacity = spawn.room.energyCapacityAvailable;
        const parts = this.calculateEarlyCreepParts(role, energyCapacity);
        const name = `${role}_early_${Game.time}_${Math.floor(Math.random() * 1000)}`;
        
        const memory = {
            role: role,
            spawnRoom: spawn.room.name,
            working: role === 'harvester' ? true : false,
            earlyGame: true // ??????????????
        };
        
        const result = spawn.spawnCreep(parts, name, {
            memory: memory
        });
        
        if (result === OK) {
            logger.info(`Spawning early ${role}: ${name}`, spawn.room.name);
        }
    }
    
    // ????????creep???¿ù??
    calculateEarlyCreepParts(role, energyCapacity) {
        const parts = [];
        
        switch (role) {
            case 'harvester':
                // ?????????????????????????
                while (energyCapacity >= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE]) {
                    parts.push(WORK, CARRY, MOVE);
                    energyCapacity -= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE];
                }
                break;
            case 'upgrader':
            case 'builder':
                // ????????????????????????§Á???????
                while (energyCapacity >= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE]) {
                    parts.push(WORK, CARRY, MOVE);
                    energyCapacity -= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE];
                }
                break;
        }
        
        return parts;
    }
    
    // ??????????creep???¿ù??
    calculateCreepParts(role, energyCapacity) {
        const parts = [];
        
        switch (role) {
            case 'harvester':
                while (energyCapacity >= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE]) {
                    parts.push(WORK, CARRY, MOVE);
                    energyCapacity -= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE];
                }
                break;
            case 'upgrader':
            case 'builder':
                while (energyCapacity >= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE]) {
                    parts.push(WORK, CARRY, MOVE);
                    energyCapacity -= BODYPART_COST[WORK] + BODYPART_COST[CARRY] + BODYPART_COST[MOVE];
                }
                break;
            case 'carrier':
                while (energyCapacity >= BODYPART_COST[CARRY] + BODYPART_COST[MOVE]) {
                    parts.push(CARRY, MOVE);
                    energyCapacity -= BODYPART_COST[CARRY] + BODYPART_COST[MOVE];
                }
                break;
            case 'supplier':
                while (energyCapacity >= BODYPART_COST[CARRY] + BODYPART_COST[MOVE]) {
                    parts.push(CARRY, MOVE);
                    energyCapacity -= BODYPART_COST[CARRY] + BODYPART_COST[MOVE];
                }
                break;
        }
        
        return parts;
    }
    
    // ???????????
    getEarlyGameStatus(room) {
        const roomName = room.name;
        const state = this.roomStates[roomName];
        
        return {
            enabled: state ? state.enabled : false,
            transitionProgress: state ? state.transitionProgress : 0,
            sourceAssignments: state ? state.sourceAssignments : {},
            switching: !!this.switchingRooms[roomName],
            transitionCompleted: this.switchingRooms[roomName] ? this.switchingRooms[roomName].completed : false
        };
    }
}

// ????????
module.exports = new EarlyGameManager();