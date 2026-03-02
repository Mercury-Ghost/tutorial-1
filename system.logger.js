// 统一日志记录系统

const config = require('./config.index');

class Logger {
    constructor() {
        this.logs = {};
        this.logCount = 0;
        this.maxLogs = 100;
        this.logStats = {
            error: 0,
            warn: 0,
            info: 0,
            debug: 0,
            total: 0,
            lastReset: Game.time,
        };
    }
    
    // 记录日志
    log(level, message, roomName = 'global', category = 'general') {
        try {
            if (!this.logs[roomName]) {
                this.logs[roomName] = [];
            }
            
            const logEntry = {
                tick: Game.time,
                level: level,
                message: message,
                roomName: roomName,
                category: category,
                timestamp: Date.now(),
                memoryUsage: Game.cpu.getUsed(),
            };
            
            this.logs[roomName].push(logEntry);
            this.logCount++;
            
            // 更新日志统计
            this.logStats[level] = (this.logStats[level] || 0) + 1;
            this.logStats.total++;
            
            // 限制日志数量
            if (this.logs[roomName].length > this.maxLogs) {
                this.logs[roomName].shift();
            }
            
            if (this.logCount > this.maxLogs * 10) {
                this.cleanupLogs();
            }
            
            // 控制台输出
            if (config.global.debug || level === 'error' || level === 'warn') {
                const timestamp = new Date().toLocaleTimeString();
                const memoryUsage = Game.cpu.getUsed().toFixed(2);
                console.log(`[${timestamp}] [${level.toUpperCase()}] [${category}] ${roomName} - ${message} (CPU: ${memoryUsage})`);
            }
        } catch (error) {
            // 避免日志系统自身出错
            console.error(`Logger error: ${error}`);
        }
    }
    
    // 清理过期日志
    cleanupLogs() {
        for (const roomName in this.logs) {
            if (this.logs[roomName].length > this.maxLogs) {
                this.logs[roomName] = this.logs[roomName].slice(-this.maxLogs);
            }
        }
        this.logCount = Object.values(this.logs).reduce((sum, logs) => sum + logs.length, 0);
    }
    
    // 获取日志
    getLogs(roomName = null, level = null, limit = 50) {
        let allLogs = [];
        
        if (roomName) {
            if (this.logs[roomName]) {
                allLogs = this.logs[roomName];
            }
        } else {
            for (const roomLogs of Object.values(this.logs)) {
                allLogs = allLogs.concat(roomLogs);
            }
        }
        
        if (level) {
            allLogs = allLogs.filter(log => log.level === level);
        }
        
        return allLogs.slice(-limit);
    }
    

    
    // 清理房间日志
    clearRoomLogs(roomName) {
        if (this.logs[roomName]) {
            this.logs[roomName] = [];
        }
    }
    
    // 清理所有日志
    clearAllLogs() {
        this.logs = {};
        this.logCount = 0;
        this.resetLogStats();
    }
    
    // 重置日志统计
    resetLogStats() {
        this.logStats = {
            error: 0,
            warn: 0,
            info: 0,
            debug: 0,
            total: 0,
            lastReset: Game.time,
        };
    }
    
    // 获取日志统计
    getLogStats() {
        return this.logStats;
    }
    
    // 按类别获取日志
    getLogsByCategory(category, roomName = null, limit = 50) {
        let allLogs = [];
        
        if (roomName) {
            if (this.logs[roomName]) {
                allLogs = this.logs[roomName];
            }
        } else {
            for (const roomLogs of Object.values(this.logs)) {
                allLogs = allLogs.concat(roomLogs);
            }
        }
        
        const filteredLogs = allLogs.filter(log => log.category === category);
        return filteredLogs.slice(-limit);
    }
    
    // 导出日志
    exportLogs(roomName = null, format = 'json') {
        let logsToExport = [];
        
        if (roomName) {
            if (this.logs[roomName]) {
                logsToExport = this.logs[roomName];
            }
        } else {
            for (const roomLogs of Object.values(this.logs)) {
                logsToExport = logsToExport.concat(roomLogs);
            }
        }
        
        if (format === 'json') {
            return JSON.stringify(logsToExport, null, 2);
        } else if (format === 'text') {
            return logsToExport.map(log => {
                const timestamp = new Date(log.timestamp).toLocaleString();
                return `[${timestamp}] [${log.tick}] [${log.level.toUpperCase()}] [${log.category}] ${log.roomName} - ${log.message}`;
            }).join('\n');
        }
        
        return logsToExport;
    }
    
    // 错误日志
    error(message, roomName = 'global', category = 'error') {
        this.log('error', message, roomName, category);
    }
    
    // 警告日志
    warn(message, roomName = 'global', category = 'warning') {
        this.log('warn', message, roomName, category);
    }
    
    // 信息日志
    info(message, roomName = 'global', category = 'info') {
        this.log('info', message, roomName, category);
    }
    
    // 调试日志
    debug(message, roomName = 'global', category = 'debug') {
        if (config.global.debug) {
            this.log('debug', message, roomName, category);
        }
    }
    
    // 系统日志
    system(message, roomName = 'global') {
        this.log('info', message, roomName, 'system');
    }
    
    // 物流日志
    logistics(message, roomName = 'global') {
        this.log('info', message, roomName, 'logistics');
    }
    
    // 生成日志
    spawn(message, roomName = 'global') {
        this.log('info', message, roomName, 'spawn');
    }
    
    // 建筑日志
    construction(message, roomName = 'global') {
        this.log('info', message, roomName, 'construction');
    }
    
    // 防御日志
    defense(message, roomName = 'global') {
        this.log('info', message, roomName, 'defense');
    }
}

// 导出单例
module.exports = new Logger();