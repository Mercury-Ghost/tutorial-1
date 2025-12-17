// module.check.js - 模块检查工具
const report = require('./combined.report');

/**
 * 用于检查模块加载问题的调试工具
 * 可以快速定位模块依赖和加载错误
 */

module.exports.loop = function() {
    // 每1000ticks检查一次
    if (Game.time % 1000 === 0) {
        report.info('=== 模块完整性检查 ===', 'module.check');
        
        // 动态生成模块列表
        const modules = [];
        const requiredModules = [
            'config', 'utils', 'spawn.manager', 'army.control', 
            'structure.tower', 'combined.report'
        ];

        // 自动添加 role.* 和 soldier.* 模块
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            let role = creep.memory.role;
            if (role && !modules.some(m => m.name === role)) {
                modules.push({ name: role, label: `${role} 角色` });
            }
        }

        // 添加其他已知模块
        requiredModules.forEach(name => {
            if (!modules.some(m => m.name === name)) {
                modules.push({ name: name, label: `${name} 模块` });
            }
        });
        
        // 添加常见但可能还没有creep的模块
        const additionalModules = [
            { name: 'role.harvester', label: '采集者角色' },
            { name: 'role.upgrader', label: '升级者角色' },
            { name: 'role.builder', label: '建造者角色' },
            { name: 'role.carrier', label: '搬运者角色' },
            { name: 'role.supplier', label: '供给者角色' },
            { name: 'role.repairer', label: '维修者角色' },
            { name: 'soldier.melee', label: '近战士兵' },
            { name: 'soldier.ranged', label: '远程士兵' },
            { name: 'soldier.healer', label: '治疗士兵' },
            { name: 'soldier.claimer', label: '刺客士兵' },
            { name: 'model', label: '模型计算' },
            { name: 'main', label: '主循环' }
        ];
        
        additionalModules.forEach(module => {
            if (!modules.some(m => m.name === module.name)) {
                modules.push(module);
            }
        });
        
        let allPassed = true;
        
        for (let i = 0; i < modules.length; i++) {
            let module = modules[i];
            try {
                const loadedModule = require(module.name);
                
                // 检查关键函数是否存在
                let hasRun = typeof loadedModule.run === 'function';
                let hasRunSoldier = typeof loadedModule.runSoldier === 'function';
                let hasOtherFunctions = Object.keys(loadedModule).length > 0;
                
                if (hasRun || hasRunSoldier || hasOtherFunctions) {
                    report.info(`✓ ${module.label} 加载成功`, 'module.check');
                } else {
                    report.warn(`⚠ ${module.label} 加载但无可用函数`, 'module.check');
                }
            } catch (e) {
                report.error(`✗ ${module.label} 加载失败: ${e.message}`, 'module.check');
                allPassed = false;
            }
        }
        
        report.info('', 'module.check');
        report.info('=== 房间状态检查 ===', 'module.check');
        for (let roomName in Game.rooms) {
            let room = Game.rooms[roomName];
            if (room.controller && room.controller.my) {
                report.info(`房间 ${roomName}:`, 'module.check');
                report.info(`  控制器等级: ${room.controller.level}`, 'module.check');
                report.info(`  能量: ${room.energyAvailable}/${room.energyCapacityAvailable}`, 'module.check');
                report.info(`  单位数量: ${Object.keys(Game.creeps).filter(name => Game.creeps[name].room.name === roomName).length}`, 'module.check');
                
                // 检查重要建筑
                let spawns = room.find(FIND_MY_SPAWNS);
                let extensions = room.find(FIND_MY_STRUCTURES, {
                    filter: { structureType: STRUCTURE_EXTENSION }
                });
                let towers = room.find(FIND_MY_STRUCTURES, {
                    filter: { structureType: STRUCTURE_TOWER }
                });
                
                report.info(`  Spawn: ${spawns.length}个`, 'module.check');
                report.info(`  扩展: ${extensions.length}个`, 'module.check');
                report.info(`  塔: ${towers.length}个`, 'module.check');
                
                // 检查能量中心
                let hub = require('utils').FIND.energyHub(room);
                report.info(`  能量中心: ${hub ? '已建立' : '未建立'}`, 'module.check');
            }
        }
        
        report.info('', 'module.check');
        report.info('=== 单位统计检查 ===', 'module.check');
        let roleCounts = {};
        for (let name in Game.creeps) {
            let creep = Game.creeps[name];
            let role = creep.memory.role || '未知';
            roleCounts[role] = (roleCounts[role] || 0) + 1;
        }
        
        report.info('角色分布:', 'module.check');
        for (let role in roleCounts) {
            report.info(`  ${role}: ${roleCounts[role]}个`, 'module.check');
        }
        
        report.info('', 'module.check');
        report.info('=== 军队系统检查 ===', 'module.check');
        if (Memory.army) {
            report.info(`  目标房间: ${Memory.army.targetRoom || '未设置'}`, 'module.check');
            report.info(`  编队状态: ${Memory.army.formationComplete ? '完成' : '未完成'}`, 'module.check');
            report.info(`  进攻状态: ${Memory.army.attackStarted ? '进行中' : '待命'}`, 'module.check');
            
            if (Memory.army.toSpawn) {
                report.info(`  待生成单位:`, 'module.check');
                report.info(`    近战: ${Memory.army.toSpawn.melee || 0}`, 'module.check');
                report.info(`    远程: ${Memory.army.toSpawn.ranged || 0}`, 'module.check');
                report.info(`    治疗: ${Memory.army.toSpawn.healer || 0}`, 'module.check');
                report.info(`    刺客: ${Memory.army.toSpawn.claimer || 0}`, 'module.check');
            }
        } else {
            report.info(`  军队系统: 未激活`, 'module.check');
        }
        
        report.info('', 'module.check');
        report.info('=== 检查完成 ===', 'module.check');
        report.info(`总体状态: ${allPassed ? '✅ 所有模块正常' : '⚠ 部分模块有问题'}`, 'module.check');
        
        // 保存检查结果
        Memory.lastModuleCheck = {
            time: Game.time,
            passed: allPassed,
            creepCount: Object.keys(Game.creeps).length,
            roomCount: Object.keys(Game.rooms).filter(name => Game.rooms[name].controller && Game.rooms[name].controller.my).length
        };
        
        // 验证配置
        try {
            const config = require('config');
            if (config.validate) {
                const validation = config.validate();
                report.info('=== 配置验证 ===', 'module.check');
                if (validation.valid) {
                    report.info('✅ 配置有效', 'module.check');
                } else {
                    report.warn('⚠ 配置有问题', 'module.check');
                }
                if (validation.errors.length > 0) {
                    validation.errors.forEach(error => report.error(error, 'module.check'));
                }
                if (validation.warnings.length > 0) {
                    validation.warnings.forEach(warning => report.warn(warning, 'module.check'));
                }
            }
        } catch (e) {
            report.error(`配置验证失败: ${e.message}`, 'module.check');
        }
    }
};