# 调试命令参考

本文件提供 Screeps AI 系统的调试命令参考，帮助开发者监控和调试系统运行状态。

## 控制台命令

### 系统状态

#### 查看全局状态
```javascript
// 查看全局内存状态
console.log(Memory.global);

// 查看系统版本
console.log(Memory.global.version);

// 查看全局统计
console.log(Memory.global.stats);
```

#### 查看房间状态
```javascript
// 查看指定房间状态
const room = Game.rooms['W1N1'];
if (room) {
    // 查看房间控制器
    console.log(room.controller);
    
    // 查看房间能量
    console.log('Energy:', room.energyAvailable, '/', room.energyCapacityAvailable);
    
    // 查看房间建筑
    console.log('Structures:', room.find(FIND_STRUCTURES).length);
    
    // 查看房间单位
    console.log('Creeps:', room.find(FIND_MY_CREEPS).length);
}
```

#### 查看单位状态
```javascript
// 查看所有单位
for (const name in Game.creeps) {
    const creep = Game.creeps[name];
    console.log(`${name}: ${creep.memory.role} - ${creep.ticksToLive} ticks`);
}

// 查看指定单位
const creep = Game.creeps['harvester_12345'];
if (creep) {
    console.log(creep);
    console.log('Memory:', creep.memory);
    console.log('Energy:', creep.store.getUsedCapacity(RESOURCE_ENERGY), '/', creep.store.getCapacity());
}
```

### 物流系统

#### 查看物流状态
```javascript
// 查看房间物流信息
const room = Game.rooms['W1N1'];
if (room && Memory.rooms[room.name] && Memory.rooms[room.name].logistics) {
    console.log('Logistics info:', Memory.rooms[room.name].logistics);
}

// 查看 container 状态
const containers = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_CONTAINER } });
containers.forEach(container => {
    console.log(`Container ${container.id}: ${container.store.getUsedCapacity(RESOURCE_ENERGY)} energy`);
});

// 查看 link 状态
const links = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_LINK } });
links.forEach(link => {
    console.log(`Link ${link.id}: ${link.energy} / ${link.energyCapacity}`);
});
```

### 建筑系统

#### 查看建筑状态
```javascript
// 查看建造站点
const constructionSites = room.find(FIND_CONSTRUCTION_SITES);
console.log('Construction sites:', constructionSites.length);
constructionSites.forEach(site => {
    console.log(`${site.structureType} at ${site.pos}`);
});

// 查看损坏建筑
const damagedStructures = room.find(FIND_STRUCTURES, {
    filter: structure => structure.hits < structure.hitsMax
});
damagedStructures.forEach(structure => {
    console.log(`${structure.structureType} ${structure.id}: ${structure.hits} / ${structure.hitsMax}`);
});
```

### 防御系统

#### 查看防御状态
```javascript
// 查看 Tower 状态
const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
towers.forEach(tower => {
    console.log(`Tower ${tower.id}: ${tower.energy} / ${tower.energyCapacity}`);
});

// 查看敌人
const hostiles = room.find(FIND_HOSTILE_CREEPS);
console.log('Hostiles:', hostiles.length);
hostiles.forEach(hostile => {
    console.log(`Hostile ${hostile.id}: ${hostile.body.length} parts`);
});
```

### 生成系统

#### 查看生成队列
```javascript
// 查看生成管理器状态
// 注意：需要在 spawnManager 中添加 getSpawnQueueStatus 方法
if (spawnManager && spawnManager.getSpawnQueueStatus) {
    const status = spawnManager.getSpawnQueueStatus(room);
    console.log('Spawn queue:', status);
}

// 查看 spawn 状态
const spawns = room.find(FIND_MY_SPAWNS);
spawns.forEach(spawn => {
    console.log(`Spawn ${spawn.name}: ${spawn.energy} / ${spawn.energyCapacity}`);
    if (spawn.spawning) {
        console.log('Spawning:', spawn.spawning.name);
    }
});
```

## 调试工具

### 内存清理

#### 手动清理内存
```javascript
// 清理死亡单位内存
for (const name in Memory.creeps) {
    if (!Game.creeps[name]) {
        delete Memory.creeps[name];
        console.log('Cleaned up:', name);
    }
}

// 清理无效房间内存
for (const roomName in Memory.rooms) {
    if (!Game.rooms[roomName]) {
        delete Memory.rooms[roomName];
        console.log('Cleaned up room:', roomName);
    }
}
```

### 系统重置

#### 重置系统
```javascript
// 重置全局内存
Memory.global = {
    version: '1.0.0',
    lastInit: Game.time,
    stats: {
        creeps: 0,
        rooms: 0,
        energy: 0,
    },
};

// 重置房间内存
for (const roomName in Memory.rooms) {
    delete Memory.rooms[roomName];
}

// 重置单位内存
for (const name in Memory.creeps) {
    delete Memory.creeps[name];
}

console.log('System reset completed');
```

### 性能监控

#### 查看 CPU 使用
```javascript
// 查看 CPU 使用
console.log('CPU used:', Game.cpu.getUsed());
console.log('CPU limit:', Game.cpu.limit);
console.log('CPU bucket:', Game.cpu.bucket);

// 查看内存使用
console.log('Memory used:', JSON.stringify(Memory).length, 'bytes');
console.log('Memory limit:', Game.memoryLimit, 'bytes');
```

## 测试命令

### 测试角色分配

#### 手动分配矿点
```javascript
// 手动为采集者分配矿点
const creep = Game.creeps['harvester_12345'];
const room = creep.room;
const sources = room.find(FIND_SOURCES);
if (sources.length > 0) {
    creep.memory.targetSource = sources[0].id;
    console.log('Assigned source:', sources[0].id, 'to', creep.name);
}
```

#### 手动分配物流线路
```javascript
// 手动为转运者分配物流线路
const creep = Game.creeps['carrier_12345'];
const room = creep.room;
const sources = room.find(FIND_SOURCES);
const storage = room.find(FIND_STRUCTURES, { filter: { structureType: STRUCTURE_STORAGE } })[0];

if (sources.length > 0 && storage) {
    const route = {
        id: `${sources[0].id}-${storage.id}`,
        type: 'source-central',
        from: {
            type: 'source',
            id: sources[0].id,
            pos: sources[0].pos,
        },
        to: {
            type: 'storage',
            id: storage.id,
            pos: storage.pos,
        },
    };
    
    creep.memory.routeId = route.id;
    creep.memory.route = route;
    console.log('Assigned route to', creep.name);
}
```

### 测试建筑规划

#### 手动规划建筑
```javascript
// 手动创建 container
const room = Game.rooms['W1N1'];
const source = room.find(FIND_SOURCES)[0];
if (source) {
    const pos = source.pos.findInRange(FIND_EMPTY_CREEP_SPAWNS, 1)[0] || source.pos;
    const result = room.createConstructionSite(pos, STRUCTURE_CONTAINER);
    console.log('Create container:', result);
}

// 手动创建 road
const room = Game.rooms['W1N1'];
const spawn = room.find(FIND_MY_SPAWNS)[0];
const source = room.find(FIND_SOURCES)[0];
if (spawn && source) {
    const path = spawn.pos.findPathTo(source.pos, { ignoreCreeps: true });
    path.forEach(step => {
        const pos = new RoomPosition(step.x, step.y, room.name);
        room.createConstructionSite(pos, STRUCTURE_ROAD);
    });
    console.log('Created road path');
}
```

### 测试防御系统

#### 手动攻击敌人
```javascript
// 手动控制 Tower 攻击敌人
const room = Game.rooms['W1N1'];
const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
const hostiles = room.find(FIND_HOSTILE_CREEPS);

if (towers.length > 0 && hostiles.length > 0) {
    const tower = towers[0];
    const hostile = hostiles[0];
    tower.attack(hostile);
    console.log('Tower attacking:', hostile.name);
}
```

#### 手动维修建筑
```javascript
// 手动控制 Tower 维修建筑
const room = Game.rooms['W1N1'];
const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
const damagedStructures = room.find(FIND_STRUCTURES, {
    filter: structure => structure.hits < structure.hitsMax
});

if (towers.length > 0 && damagedStructures.length > 0) {
    const tower = towers[0];
    const structure = damagedStructures[0];
    tower.repair(structure);
    console.log('Tower repairing:', structure.structureType);
}
```

## 常见问题调试

### 单位不工作

1. **检查角色分配**
   ```javascript
   const creep = Game.creeps['harvester_12345'];
   console.log('Role:', creep.memory.role);
   console.log('Memory:', creep.memory);
   ```

2. **检查目标是否存在**
   ```javascript
   const creep = Game.creeps['harvester_12345'];
   if (creep.memory.targetSource) {
       const source = Game.getObjectById(creep.memory.targetSource);
       console.log('Source exists:', !!source);
   }
   ```

3. **检查路径是否阻塞**
   ```javascript
   const creep = Game.creeps['harvester_12345'];
   const target = Game.getObjectById(creep.memory.targetSource);
   if (target) {
       const path = creep.pos.findPathTo(target.pos, { ignoreCreeps: true });
       console.log('Path length:', path.length);
   }
   ```

### 建筑不建造

1. **检查控制器等级**
   ```javascript
   const room = Game.rooms['W1N1'];
   console.log('Controller level:', room.controller.level);
   ```

2. **检查能量是否足够**
   ```javascript
   const room = Game.rooms['W1N1'];
   console.log('Energy:', room.energyAvailable, '/', room.energyCapacityAvailable);
   ```

3. **检查建造站点**
   ```javascript
   const room = Game.rooms['W1N1'];
   const sites = room.find(FIND_CONSTRUCTION_SITES);
   console.log('Construction sites:', sites.length);
   sites.forEach(site => {
       console.log(`${site.structureType} at ${site.pos}`);
   });
   ```

### 防御失效

1. **检查 Tower 能量**
   ```javascript
   const room = Game.rooms['W1N1'];
   const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
   towers.forEach(tower => {
       console.log(`Tower energy: ${tower.energy} / ${tower.energyCapacity}`);
   });
   ```

2. **检查敌人是否在范围内**
   ```javascript
   const room = Game.rooms['W1N1'];
   const towers = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TOWER } });
   const hostiles = room.find(FIND_HOSTILE_CREEPS);
   
   towers.forEach(tower => {
       hostiles.forEach(hostile => {
           console.log(`Distance: ${tower.pos.getRangeTo(hostile.pos)}`);
       });
   });
   ```

3. **检查防御者数量**
   ```javascript
   const room = Game.rooms['W1N1'];
   const defenders = room.find(FIND_MY_CREEPS, { filter: creep => creep.memory.role === 'defender' });
   console.log('Defenders:', defenders.length);
   ```

## 性能优化

### 内存优化

#### 减少内存使用
```javascript
// 清理过期数据
for (const roomName in Memory.rooms) {
    const roomMemory = Memory.rooms[roomName];
    if (roomMemory.logistics && roomMemory.logistics.lastUpdate) {
        if (Game.time - roomMemory.logistics.lastUpdate > 1000) {
            delete roomMemory.logistics;
        }
    }
}
```

### CPU 优化

#### 减少路径计算
```javascript
// 缓存路径
if (!Memory.pathCache) {
    Memory.pathCache = {};
}

// 使用缓存路径
function getCachedPath(from, to) {
    const key = `${from.x},${from.y},${to.x},${to.y}`;
    if (Memory.pathCache[key]) {
        return Memory.pathCache[key];
    }
    
    const path = from.findPathTo(to, { ignoreCreeps: true });
    Memory.pathCache[key] = path;
    return path;
}
```

#### 减少循环次数
```javascript
// 批量处理
const creeps = Object.values(Game.creeps);
creeps.forEach(creep => {
    // 处理逻辑
});

// 避免嵌套循环
for (const creep of creeps) {
    // 处理每个单位
}
```

## 日志系统

### 查看日志
```javascript
// 查看系统日志
if (logger && logger.getLogs) {
    const logs = logger.getLogs('W1N1', 'error');
    console.log('Error logs:', logs);
}
```

### 设置日志级别
```javascript
// 开启调试模式
const config = require('config.index');
config.global.debug = true;
```

## 总结

本调试命令参考提供了常用的调试命令和技巧，帮助开发者监控和调试 Screeps AI 系统。开发者可以根据具体情况选择合适的命令进行调试，以确保系统稳定运行。

如果遇到复杂问题，建议结合游戏内的可视化界面和控制台命令进行综合分析。
