// 统一接口协议定义

// 所有管理器模块应遵循以下命名约定：

/*
 * 方法命名约定：
 * - 初始化方法：initXxx()
 * - 运行方法：run()
 * - 检查方法：checkXxx()
 * - 管理方法：manageXxx()
 * - 分配任务方法：assignXxxTask()
 * - 获取状态方法：getXxxStatus()
 * - 规划方法：planXxx()
 * - 处理方法：processXxx()
 */

/*
 * 属性命名约定：
 * - 私有属性：使用下划线前缀 _xxx
 * - 公共属性：直接使用 xxx
 * - 内存属性：存储在 Memory.rooms[room.name] 中
 */

/*
 * 内存结构约定：
 * Memory.rooms[room.name] = {
 *   level: number,              // 房间等级
 *   buildQueue: Array,          // 建筑队列
 *   creepQueue: Array,          // Creep 生成队列
 *   sources: Array,             // 能量源 ID 列表
 *   controllerStatus: Object,   // 控制器状态
 *   resourceStatus: Object,     // 资源状态
 *   hostiles: Object,           // 敌人状态
 *   remoteHarvesting: Object,   // 远程开采配置
 *   expansion: Object           // 扩张配置
 * }
 */

/*
 * Creep 内存结构约定：
 * creep.memory = {
 *   role: string,               // Creep 角色
 *   targetRoom: string,         // 目标房间（远程开采者和claimer使用）
 *   targetSource: string,       // 目标能量源 ID
 *   patrolTarget: string,       // 巡逻目标（防御者使用）
 *   working: boolean            // 是否正在工作
 * }
 */

module.exports = {
    // 统一的错误处理
    handleError: function(error, context) {
        console.log(`[ERROR] ${context}: ${error}`);
    },
    
    // 统一的状态检查
    checkStatus: function(room) {
        return {
            level: room.controller.level,
            energy: room.energyAvailable,
            energyCapacity: room.energyCapacityAvailable,
            spawns: room.find(FIND_MY_SPAWNS).length,
            creeps: room.find(FIND_MY_CREEPS).length
        };
    },
    
    // 统一的日志记录
    log: function(level, message) {
        if (level === 'error') {
            console.log(`[ERROR] ${message}`);
        } else if (level === 'warn') {
            console.log(`[WARN] ${message}`);
        } else if (level === 'info') {
            console.log(`[INFO] ${message}`);
        }
    }
};
