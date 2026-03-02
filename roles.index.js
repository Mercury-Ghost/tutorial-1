// 角色模块统一导出

module.exports = {
    harvester: require('./roles.harvester'),
    carrier: require('./roles.carrier'),
    supplier: require('./roles.supplier'),
    upgrader: require('./roles.upgrader'),
    builder: require('./roles.builder'),
    defender: require('./roles.defender'),
    claimer: require('./roles.claimer'),
    remote_miner: require('./roles.remote_miner'),
    remote_transporter: require('./roles.remote_transporter'),
};