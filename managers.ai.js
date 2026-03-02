// AI决策系统管理器，处理基于状态的决策树、学习和适应、智能资源管理

const config = require('./config.index');
const logger = require('./system.logger');

class AIManager {
    constructor() {
        this.decisionTrees = {};
        this.learningData = {};
        this.resourceStrategies = {};
        this.lastUpdate = 0;
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        if (!this.decisionTrees[roomName]) {
            this.decisionTrees[roomName] = {
                base: this.buildBaseDecisionTree(),
                current: null,
                lastUpdate: 0
            };
            this.learningData[roomName] = {
                decisions: [],
                outcomes: [],
                patterns: {},
                lastUpdate: 0
            };
            this.resourceStrategies[roomName] = {
                energy: this.buildEnergyStrategy(),
                minerals: this.buildMineralsStrategy(),
                lastUpdate: 0
            };
            logger.info(`Initialized AI manager for ${roomName}`, roomName);
        }
    }
    
    // 运行
    run(room) {
        this.updateState(room);
        this.makeDecisions(room);
        this.learnFromExperience(room);
        this.optimizeResourceStrategies(room);
    }
    
    // 更新状态
    updateState(room) {
        const roomName = room.name;
        
        // 收集房间状态数据
        const state = this.collectStateData(room);
        
        // 存储状态数据
        if (!this.learningData[roomName].states) {
            this.learningData[roomName].states = [];
        }
        
        this.learningData[roomName].states.push({
            time: Game.time,
            state: state
        });
        
        // 限制状态数据长度
        if (this.learningData[roomName].states.length > config.ai.stateHistoryLength) {
            this.learningData[roomName].states = this.learningData[roomName].states.slice(-config.ai.stateHistoryLength);
        }
    }
    
    // 收集状态数据
    collectStateData(room) {
        const controller = room.controller;
        const spawns = room.find(FIND_MY_SPAWNS);
        const extensions = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_EXTENSION } });
        const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
        const storage = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } })[0];
        const creeps = room.find(FIND_MY_CREEPS);
        const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
        const damagedStructures = room.find(FIND_STRUCTURES, {
            filter: (s) => s.hits < s.hitsMax * 0.8
        });
        const hostiles = room.find(FIND_HOSTILE_CREEPS);
        
        return {
            controller: {
                level: controller ? controller.level : 0,
                progress: controller ? controller.progress : 0,
                progressTotal: controller ? controller.progressTotal : 0,
                ticksToDowngrade: controller ? controller.ticksToDowngrade : 0
            },
            energy: {
                available: room.energyAvailable,
                capacity: room.energyCapacityAvailable,
                storage: storage ? storage.store[RESOURCE_ENERGY] || 0 : 0
            },
            structures: {
                spawns: spawns.length,
                extensions: extensions.length,
                towers: towers.length,
                storage: storage ? 1 : 0,
                constructionSites: constructionSites.length,
                damagedStructures: damagedStructures.length
            },
            creeps: {
                total: creeps.length,
                roles: this.getCreepRolesCount(creeps)
            },
            threats: {
                hostiles: hostiles.length,
                hasInvaders: hostiles.some(creep => creep.owner.username === 'Invader')
            },
            time: {
                gameTime: Game.time,
                roomAge: controller ? controller.ticksToDowngrade : 0
            }
        };
    }
    
    // 获取creep角色数量
    getCreepRolesCount(creeps) {
        const roles = {};
        creeps.forEach(creep => {
            const role = creep.memory.role || 'unknown';
            roles[role] = (roles[role] || 0) + 1;
        });
        return roles;
    }
    
    // 构建基础决策树
    buildBaseDecisionTree() {
        return {
            name: 'base',
            nodes: [
                {
                    id: 'root',
                    condition: null,
                    action: 'evaluate_room_state',
                    children: ['check_energy', 'check_threats', 'check_upgrade', 'check_build']
                },
                {
                    id: 'check_energy',
                    condition: (state) => state.energy.available < state.energy.capacity * 0.5,
                    action: 'prioritize_energy',
                    children: ['check_harvesters', 'check_carriers']
                },
                {
                    id: 'check_threats',
                    condition: (state) => state.threats.hostiles > 0,
                    action: 'prioritize_defense',
                    children: ['check_defenders', 'check_towers']
                },
                {
                    id: 'check_upgrade',
                    condition: (state) => state.controller.level < 8,
                    action: 'prioritize_upgrade',
                    children: ['check_upgraders', 'check_energy_for_upgrade']
                },
                {
                    id: 'check_build',
                    condition: (state) => state.structures.constructionSites > 0,
                    action: 'prioritize_build',
                    children: ['check_builders', 'check_energy_for_build']
                },
                {
                    id: 'check_harvesters',
                    condition: (state) => (state.creeps.roles.harvester || 0) < 2,
                    action: 'spawn_harvester',
                    children: []
                },
                {
                    id: 'check_carriers',
                    condition: (state) => (state.creeps.roles.carrier || 0) < 1,
                    action: 'spawn_carrier',
                    children: []
                },
                {
                    id: 'check_defenders',
                    condition: (state) => (state.creeps.roles.defender || 0) < 1,
                    action: 'spawn_defender',
                    children: []
                },
                {
                    id: 'check_towers',
                    condition: (state) => state.structures.towers < 1,
                    action: 'build_tower',
                    children: []
                },
                {
                    id: 'check_upgraders',
                    condition: (state) => (state.creeps.roles.upgrader || 0) < 1,
                    action: 'spawn_upgrader',
                    children: []
                },
                {
                    id: 'check_energy_for_upgrade',
                    condition: (state) => state.energy.storage < 10000,
                    action: 'save_energy_for_upgrade',
                    children: []
                },
                {
                    id: 'check_builders',
                    condition: (state) => (state.creeps.roles.builder || 0) < 1,
                    action: 'spawn_builder',
                    children: []
                },
                {
                    id: 'check_energy_for_build',
                    condition: (state) => state.energy.storage < 5000,
                    action: 'save_energy_for_build',
                    children: []
                }
            ]
        };
    }
    
    // 构建能量策略
    buildEnergyStrategy() {
        return {
            priorities: [
                'spawn',
                'extensions',
                'towers',
                'upgrade',
                'build',
                'repair',
                'market'
            ],
            thresholds: {
                spawn: 300,
                extensions: 50,
                towers: 500,
                upgrade: 1000,
                build: 500,
                repair: 300,
                market: 10000
            },
            allocation: {
                spawn: 0.2,
                extensions: 0.2,
                towers: 0.15,
                upgrade: 0.25,
                build: 0.1,
                repair: 0.05,
                market: 0.05
            }
        };
    }
    
    // 构建矿物策略
    buildMineralsStrategy() {
        return {
            priorities: [
                'storage',
                'lab',
                'market',
                'trade'
            ],
            thresholds: {
                storage: 100,
                lab: 50,
                market: 500,
                trade: 1000
            },
            allocation: {
                storage: 0.3,
                lab: 0.3,
                market: 0.2,
                trade: 0.2
            }
        };
    }
    
    // 做出决策
    makeDecisions(room) {
        const roomName = room.name;
        const state = this.collectStateData(room);
        const decisionTree = this.decisionTrees[roomName].base;
        
        // 遍历决策树
        const decisions = this.traverseDecisionTree(decisionTree, state);
        
        // 执行决策
        decisions.forEach(decision => {
            this.executeDecision(room, decision, state);
        });
        
        // 记录决策
        this.recordDecision(room, decisions, state);
    }
    
    // 遍历决策树
    traverseDecisionTree(tree, state) {
        const decisions = [];
        const queue = [tree.nodes[0]]; // 从根节点开始
        
        while (queue.length > 0) {
            const node = queue.shift();
            
            // 检查条件
            if (!node.condition || node.condition(state)) {
                decisions.push(node.action);
                
                // 添加子节点
                if (node.children) {
                    node.children.forEach(childId => {
                        const childNode = tree.nodes.find(n => n.id === childId);
                        if (childNode) {
                            queue.push(childNode);
                        }
                    });
                }
            }
        }
        
        return decisions;
    }
    
    // 执行决策
    executeDecision(room, decision, state) {
        const roomName = room.name;
        
        switch (decision) {
            case 'prioritize_energy':
                logger.debug(`Prioritizing energy production in ${roomName}`, roomName);
                // 这里可以添加具体的能量优先化逻辑
                break;
            case 'prioritize_defense':
                logger.debug(`Prioritizing defense in ${roomName}`, roomName);
                // 这里可以添加具体的防御优先化逻辑
                break;
            case 'prioritize_upgrade':
                logger.debug(`Prioritizing controller upgrade in ${roomName}`, roomName);
                // 这里可以添加具体的升级优先化逻辑
                break;
            case 'prioritize_build':
                logger.debug(`Prioritizing construction in ${roomName}`, roomName);
                // 这里可以添加具体的建筑优先化逻辑
                break;
            case 'spawn_harvester':
                logger.debug(`Spawning harvester in ${roomName}`, roomName);
                // 这里可以添加具体的生成采集者逻辑
                break;
            case 'spawn_carrier':
                logger.debug(`Spawning carrier in ${roomName}`, roomName);
                // 这里可以添加具体的生成转运者逻辑
                break;
            case 'spawn_defender':
                logger.debug(`Spawning defender in ${roomName}`, roomName);
                // 这里可以添加具体的生成防御者逻辑
                break;
            case 'spawn_upgrader':
                logger.debug(`Spawning upgrader in ${roomName}`, roomName);
                // 这里可以添加具体的生成升级者逻辑
                break;
            case 'spawn_builder':
                logger.debug(`Spawning builder in ${roomName}`, roomName);
                // 这里可以添加具体的生成建造者逻辑
                break;
            case 'build_tower':
                logger.debug(`Planning to build tower in ${roomName}`, roomName);
                // 这里可以添加具体的建造塔逻辑
                break;
            case 'save_energy_for_upgrade':
                logger.debug(`Saving energy for upgrade in ${roomName}`, roomName);
                // 这里可以添加具体的保存能量升级逻辑
                break;
            case 'save_energy_for_build':
                logger.debug(`Saving energy for construction in ${roomName}`, roomName);
                // 这里可以添加具体的保存能量建造逻辑
                break;
        }
    }
    
    // 记录决策
    recordDecision(room, decisions, state) {
        const roomName = room.name;
        const learningData = this.learningData[roomName];
        
        learningData.decisions.push({
            time: Game.time,
            decisions: decisions,
            state: state
        });
        
        // 限制决策记录长度
        if (learningData.decisions.length > config.ai.decisionHistoryLength) {
            learningData.decisions = learningData.decisions.slice(-config.ai.decisionHistoryLength);
        }
    }
    
    // 从经验中学习
    learnFromExperience(room) {
        const roomName = room.name;
        const learningData = this.learningData[roomName];
        
        // 分析决策结果
        this.analyzeDecisionOutcomes(room);
        
        // 识别模式
        this.identifyPatterns(room);
        
        // 优化决策树
        this.optimizeDecisionTree(room);
        
        // 优化资源策略
        this.optimizeResourceStrategies(room);
    }
    
    // 分析决策结果
    analyzeDecisionOutcomes(room) {
        const roomName = room.name;
        const learningData = this.learningData[roomName];
        
        // 分析最近的决策和结果
        const recentDecisions = learningData.decisions.slice(-config.ai.analysisWindow);
        if (recentDecisions.length < config.ai.minDecisionsForAnalysis) {
            return;
        }
        
        // 评估每个决策的结果
        recentDecisions.forEach(decisionData => {
            const outcome = this.evaluateDecisionOutcome(room, decisionData);
            if (outcome) {
                learningData.outcomes.push({
                    time: Game.time,
                    decisionTime: decisionData.time,
                    decisions: decisionData.decisions,
                    outcome: outcome
                });
            }
        });
        
        // 限制结果记录长度
        if (learningData.outcomes.length > config.ai.outcomeHistoryLength) {
            learningData.outcomes = learningData.outcomes.slice(-config.ai.outcomeHistoryLength);
        }
    }
    
    // 评估决策结果
    evaluateDecisionOutcome(room, decisionData) {
        const currentState = this.collectStateData(room);
        const pastState = decisionData.state;
        
        // 计算状态变化
        const energyChange = currentState.energy.available - pastState.energy.available;
        const upgradeChange = currentState.controller.progress - pastState.controller.progress;
        const constructionChange = currentState.structures.constructionSites - pastState.structures.constructionSites;
        const threatChange = currentState.threats.hostiles - pastState.threats.hostiles;
        
        // 评估结果
        const score = (
            energyChange * 0.3 +
            upgradeChange * 0.4 +
            (constructionChange < 0 ? -constructionChange * 0.2 : 0) +
            (threatChange < 0 ? -threatChange * 0.1 : 0)
        );
        
        return {
            score: score,
            energyChange: energyChange,
            upgradeChange: upgradeChange,
            constructionChange: constructionChange,
            threatChange: threatChange,
            timeElapsed: Game.time - decisionData.time
        };
    }
    
    // 识别模式
    identifyPatterns(room) {
        const roomName = room.name;
        const learningData = this.learningData[roomName];
        
        // 分析决策和结果的模式
        const recentOutcomes = learningData.outcomes.slice(-config.ai.patternAnalysisWindow);
        if (recentOutcomes.length < config.ai.minOutcomesForPatternAnalysis) {
            return;
        }
        
        // 按决策类型分组结果
        const patterns = {};
        recentOutcomes.forEach(outcomeData => {
            outcomeData.decisions.forEach(decision => {
                if (!patterns[decision]) {
                    patterns[decision] = {
                        count: 0,
                        totalScore: 0,
                        averageScore: 0,
                        outcomes: []
                    };
                }
                
                patterns[decision].count++;
                patterns[decision].totalScore += outcomeData.outcome.score;
                patterns[decision].outcomes.push(outcomeData.outcome);
                patterns[decision].averageScore = patterns[decision].totalScore / patterns[decision].count;
            });
        });
        
        // 更新模式数据
        learningData.patterns = patterns;
    }
    
    // 优化决策树
    optimizeDecisionTree(room) {
        const roomName = room.name;
        const decisionTree = this.decisionTrees[roomName].base;
        const patterns = this.learningData[roomName].patterns;
        
        // 根据模式优化决策树
        decisionTree.nodes.forEach(node => {
            if (patterns[node.action]) {
                const pattern = patterns[node.action];
                // 根据决策效果调整优先级
                if (pattern.averageScore < config.ai.minDecisionScore) {
                    // 决策效果不好，考虑调整条件或动作
                    logger.debug(`Optimizing decision node ${node.id} (${node.action}) with score ${pattern.averageScore}`, roomName);
                }
            }
        });
    }
    
    // 优化资源策略
    optimizeResourceStrategies(room) {
        const roomName = room.name;
        const strategies = this.resourceStrategies[roomName];
        const state = this.collectStateData(room);
        
        // 优化能量策略
        this.optimizeEnergyStrategy(room, strategies.energy, state);
        
        // 优化矿物策略
        this.optimizeMineralsStrategy(room, strategies.minerals, state);
    }
    
    // 优化能量策略
    optimizeEnergyStrategy(room, strategy, state) {
        const roomName = room.name;
        
        // 根据房间状态调整能量分配
        if (state.energy.storage > 50000) {
            // 能量充足，增加市场和升级的分配
            strategy.allocation.market = 0.1;
            strategy.allocation.upgrade = 0.3;
        } else if (state.energy.storage < 5000) {
            // 能量不足，减少市场和升级的分配
            strategy.allocation.market = 0;
            strategy.allocation.upgrade = 0.1;
        }
        
        // 根据威胁状态调整
        if (state.threats.hostiles > 0) {
            // 有威胁，增加塔的能量分配
            strategy.allocation.towers = 0.25;
        }
        
        // 根据建筑状态调整
        if (state.structures.constructionSites > 3) {
            // 有很多建筑任务，增加建造的能量分配
            strategy.allocation.build = 0.2;
        }
    }
    
    // 优化矿物策略
    optimizeMineralsStrategy(room, strategy, state) {
        const roomName = room.name;
        
        // 根据房间状态调整矿物分配
        if (state.controller.level >= 6) {
            // 房间等级较高，增加实验室的矿物分配
            strategy.allocation.lab = 0.4;
        }
        
        // 根据市场情况调整
        // 这里可以添加基于市场价格的调整逻辑
    }
    
    // 获取AI状态
    getAIState(roomName) {
        return {
            decisionTree: this.decisionTrees[roomName],
            learningData: this.learningData[roomName],
            resourceStrategies: this.resourceStrategies[roomName]
        };
    }
    
    // 获取资源策略
    getResourceStrategy(roomName, resourceType) {
        if (resourceType === RESOURCE_ENERGY) {
            return this.resourceStrategies[roomName].energy;
        } else {
            return this.resourceStrategies[roomName].minerals;
        }
    }
    
    // 获取学习数据
    getLearningData(roomName) {
        return this.learningData[roomName];
    }
}

// 导出单例
module.exports = new AIManager;