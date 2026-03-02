// 市场交易管理器，处理市场交易相关的功能

const config = require('./config.index');
const logger = require('./system.logger');

class MarketManager {
    constructor() {
        this.marketData = {};
        this.tradeHistory = {};
        this.priceHistory = {};
        this.lastUpdate = 0;
    }
    
    // 初始化
    init(room) {
        const roomName = room.name;
        if (!this.marketData[roomName]) {
            this.marketData[roomName] = {
                terminals: [],
                orders: [],
                lastScan: 0
            };
            this.tradeHistory[roomName] = [];
            this.priceHistory[roomName] = {};
            logger.info(`Initialized market manager for ${roomName}`, roomName);
        }
    }
    
    // 运行
    run(room) {
        this.scanMarket(room);
        this.analyzeMarket(room);
        this.manageTrades(room);
    }
    
    // 扫描市场
    scanMarket(room) {
        const roomName = room.name;
        const marketData = this.marketData[roomName];
        
        // 检查是否需要扫描
        if (Game.time - marketData.lastScan < config.market.scanInterval) {
            return;
        }
        
        marketData.lastScan = Game.time;
        logger.debug(`Scanning market for ${roomName}`, roomName);
        
        // 检查是否有终端
        const terminals = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TERMINAL } });
        if (terminals.length > 0) {
            marketData.terminals = terminals;
            logger.debug(`Found ${terminals.length} terminals in ${roomName}`, roomName);
            
            // 扫描市场订单
            this.scanOrders(room);
        } else {
            logger.warn(`No terminals found in ${roomName}, market trading disabled`, roomName);
        }
    }
    
    // 扫描市场订单
    scanOrders(room) {
        const roomName = room.name;
        
        try {
            // 获取市场订单
            const orders = Game.market.getAllOrders();
            this.marketData[roomName].orders = orders;
            logger.debug(`Scanned ${orders.length} market orders for ${roomName}`, roomName);
            
            // 分析价格数据
            this.analyzePrices(room, orders);
        } catch (error) {
            logger.error(`Error scanning market orders: ${error}`, roomName);
        }
    }
    
    // 分析价格数据
    analyzePrices(room, orders) {
        const roomName = room.name;
        const priceHistory = this.priceHistory[roomName];
        
        // 按资源类型分组订单
        const ordersByResource = {};
        orders.forEach(order => {
            if (!ordersByResource[order.resourceType]) {
                ordersByResource[order.resourceType] = [];
            }
            ordersByResource[order.resourceType].push(order);
        });
        
        // 分析每种资源的价格
        for (const resourceType in ordersByResource) {
            const resourceOrders = ordersByResource[resourceType];
            
            // 分离买入和卖出订单
            const buyOrders = resourceOrders.filter(order => order.type === ORDER_BUY);
            const sellOrders = resourceOrders.filter(order => order.type === ORDER_SELL);
            
            // 计算平均价格
            const avgBuyPrice = buyOrders.length > 0 
                ? buyOrders.reduce((sum, order) => sum + order.price, 0) / buyOrders.length 
                : 0;
            
            const avgSellPrice = sellOrders.length > 0 
                ? sellOrders.reduce((sum, order) => sum + order.price, 0) / sellOrders.length 
                : 0;
            
            // 计算最佳价格
            const bestBuyPrice = buyOrders.length > 0 
                ? Math.max(...buyOrders.map(order => order.price)) 
                : 0;
            
            const bestSellPrice = sellOrders.length > 0 
                ? Math.min(...sellOrders.map(order => order.price)) 
                : 0;
            
            // 更新价格历史
            if (!priceHistory[resourceType]) {
                priceHistory[resourceType] = [];
            }
            
            priceHistory[resourceType].push({
                time: Game.time,
                avgBuyPrice: avgBuyPrice,
                avgSellPrice: avgSellPrice,
                bestBuyPrice: bestBuyPrice,
                bestSellPrice: bestSellPrice,
                buyOrderCount: buyOrders.length,
                sellOrderCount: sellOrders.length
            });
            
            // 限制历史记录长度
            if (priceHistory[resourceType].length > config.market.priceHistoryLength) {
                priceHistory[resourceType] = priceHistory[resourceType].slice(-config.market.priceHistoryLength);
            }
        }
    }
    
    // 分析市场
    analyzeMarket(room) {
        const roomName = room.name;
        const priceHistory = this.priceHistory[roomName];
        
        // 分析每种资源的价格趋势
        for (const resourceType in priceHistory) {
            const history = priceHistory[resourceType];
            if (history.length >= config.market.minHistoryLength) {
                this.analyzePriceTrend(room, resourceType, history);
            }
        }
    }
    
    // 分析价格趋势
    analyzePriceTrend(room, resourceType, history) {
        const roomName = room.name;
        
        // 计算价格趋势
        const recentPrices = history.slice(-config.market.trendAnalysisLength);
        const oldestPrice = recentPrices[0].avgSellPrice;
        const newestPrice = recentPrices[recentPrices.length - 1].avgSellPrice;
        
        // 计算价格变化百分比
        const priceChange = oldestPrice > 0 
            ? ((newestPrice - oldestPrice) / oldestPrice) * 100 
            : 0;
        
        // 预测未来价格
        const predictedPrice = this.predictPrice(recentPrices);
        
        // 存储趋势分析结果
        if (!this.marketData[roomName].priceTrends) {
            this.marketData[roomName].priceTrends = {};
        }
        
        this.marketData[roomName].priceTrends[resourceType] = {
            priceChange: priceChange,
            predictedPrice: predictedPrice,
            lastAnalysis: Game.time
        };
        
        logger.debug(`Analyzed price trend for ${resourceType} in ${roomName}: ${priceChange.toFixed(2)}% change, predicted price: ${predictedPrice.toFixed(2)}`, roomName);
    }
    
    // 预测价格
    predictPrice(priceHistory) {
        // 简单的线性回归预测
        const n = priceHistory.length;
        if (n < 2) return priceHistory[0].avgSellPrice;
        
        let sumX = 0;
        let sumY = 0;
        let sumXY = 0;
        let sumX2 = 0;
        
        for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += priceHistory[i].avgSellPrice;
            sumXY += i * priceHistory[i].avgSellPrice;
            sumX2 += i * i;
        }
        
        // 计算斜率和截距
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        const intercept = (sumY - slope * sumX) / n;
        
        // 预测下一个价格
        return intercept + slope * n;
    }
    
    // 管理交易
    manageTrades(room) {
        const roomName = room.name;
        const marketData = this.marketData[roomName];
        
        // 检查是否有终端
        if (marketData.terminals.length === 0) {
            return;
        }
        
        const terminal = marketData.terminals[0];
        
        // 检查终端是否有足够的能量
        if (terminal.store[RESOURCE_ENERGY] < config.market.minEnergyForTrades) {
            logger.warn(`Terminal in ${roomName} has insufficient energy for trading`, roomName);
            return;
        }
        
        // 检查是否需要购买资源
        this.checkBuyOpportunities(room, terminal);
        
        // 检查是否需要出售资源
        this.checkSellOpportunities(room, terminal);
    }
    
    // 检查购买机会
    checkBuyOpportunities(room, terminal) {
        const roomName = room.name;
        
        // 遍历需要的资源
        config.market.resourcesToBuy.forEach(resourceConfig => {
            const resourceType = resourceConfig.resourceType;
            const maxPrice = resourceConfig.maxPrice;
            const minAmount = resourceConfig.minAmount;
            
            // 检查房间是否需要该资源
            if (this.needsResource(room, resourceType, minAmount)) {
                // 查找最佳购买订单
                const bestOrder = this.findBestBuyOrder(resourceType, maxPrice);
                if (bestOrder) {
                    // 执行购买
                    this.executeBuyOrder(room, terminal, bestOrder, minAmount);
                }
            }
        });
    }
    
    // 检查出售机会
    checkSellOpportunities(room, terminal) {
        const roomName = room.name;
        
        // 遍历可出售的资源
        config.market.resourcesToSell.forEach(resourceConfig => {
            const resourceType = resourceConfig.resourceType;
            const minPrice = resourceConfig.minPrice;
            const minAmount = resourceConfig.minAmount;
            
            // 检查房间是否有多余的该资源
            if (this.hasExcessResource(room, resourceType, minAmount)) {
                // 查找最佳出售订单
                const bestOrder = this.findBestSellOrder(resourceType, minPrice);
                if (bestOrder) {
                    // 执行出售
                    this.executeSellOrder(room, terminal, bestOrder, minAmount);
                }
            }
        });
    }
    
    // 检查房间是否需要资源
    needsResource(room, resourceType, minAmount) {
        const terminal = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TERMINAL } })[0];
        if (!terminal) return false;
        
        const currentAmount = terminal.store[resourceType] || 0;
        return currentAmount < minAmount;
    }
    
    // 检查房间是否有多余的资源
    hasExcessResource(room, resourceType, minAmount) {
        const terminal = room.find(FIND_MY_STRUCTURES, { filter: { structureType: STRUCTURE_TERMINAL } })[0];
        if (!terminal) return false;
        
        const currentAmount = terminal.store[resourceType] || 0;
        return currentAmount > minAmount;
    }
    
    // 查找最佳购买订单
    findBestBuyOrder(resourceType, maxPrice) {
        // 获取所有市场订单
        const orders = Game.market.getAllOrders({ type: ORDER_BUY, resourceType: resourceType });
        
        // 过滤出价格合理的订单
        const validOrders = orders.filter(order => order.price <= maxPrice && order.amount > 0);
        
        // 按价格从高到低排序
        validOrders.sort((a, b) => b.price - a.price);
        
        return validOrders[0] || null;
    }
    
    // 查找最佳出售订单
    findBestSellOrder(resourceType, minPrice) {
        // 获取所有市场订单
        const orders = Game.market.getAllOrders({ type: ORDER_SELL, resourceType: resourceType });
        
        // 过滤出价格合理的订单
        const validOrders = orders.filter(order => order.price >= minPrice && order.amount > 0);
        
        // 按价格从低到高排序
        validOrders.sort((a, b) => a.price - b.price);
        
        return validOrders[0] || null;
    }
    
    // 执行购买订单
    executeBuyOrder(room, terminal, order, minAmount) {
        const roomName = room.name;
        const amount = Math.min(order.amount, minAmount);
        const cost = amount * order.price;
        const fee = Game.market.calcTransactionCost(amount, roomName, order.roomName);
        
        // 检查是否有足够的能量支付费用
        if (terminal.store[RESOURCE_ENERGY] < fee) {
            logger.warn(`Insufficient energy to pay transaction fee for buying ${amount} ${order.resourceType}`, roomName);
            return;
        }
        
        // 执行交易
        const result = Game.market.deal(order.id, amount, roomName);
        
        if (result === OK) {
            logger.info(`Successfully bought ${amount} ${order.resourceType} for ${cost} energy from ${order.roomName}`, roomName);
            
            // 记录交易历史
            this.recordTrade(room, {
                type: 'buy',
                resourceType: order.resourceType,
                amount: amount,
                price: order.price,
                totalCost: cost,
                fee: fee,
                fromRoom: order.roomName,
                time: Game.time
            });
        } else {
            logger.error(`Failed to buy ${amount} ${order.resourceType}: ${result}`, roomName);
        }
    }
    
    // 执行出售订单
    executeSellOrder(room, terminal, order, minAmount) {
        const roomName = room.name;
        const amount = Math.min(order.amount, minAmount, terminal.store[order.resourceType] || 0);
        const revenue = amount * order.price;
        const fee = Game.market.calcTransactionCost(amount, roomName, order.roomName);
        
        // 检查是否有足够的能量支付费用
        if (terminal.store[RESOURCE_ENERGY] < fee) {
            logger.warn(`Insufficient energy to pay transaction fee for selling ${amount} ${order.resourceType}`, roomName);
            return;
        }
        
        // 执行交易
        const result = Game.market.deal(order.id, amount, roomName);
        
        if (result === OK) {
            logger.info(`Successfully sold ${amount} ${order.resourceType} for ${revenue} energy to ${order.roomName}`, roomName);
            
            // 记录交易历史
            this.recordTrade(room, {
                type: 'sell',
                resourceType: order.resourceType,
                amount: amount,
                price: order.price,
                totalRevenue: revenue,
                fee: fee,
                toRoom: order.roomName,
                time: Game.time
            });
        } else {
            logger.error(`Failed to sell ${amount} ${order.resourceType}: ${result}`, roomName);
        }
    }
    
    // 记录交易历史
    recordTrade(room, tradeData) {
        const roomName = room.name;
        this.tradeHistory[roomName].push(tradeData);
        
        // 限制历史记录长度
        if (this.tradeHistory[roomName].length > config.market.tradeHistoryLength) {
            this.tradeHistory[roomName] = this.tradeHistory[roomName].slice(-config.market.tradeHistoryLength);
        }
    }
    
    // 获取市场数据
    getMarketData(roomName) {
        return this.marketData[roomName] || {};
    }
    
    // 获取交易历史
    getTradeHistory(roomName) {
        return this.tradeHistory[roomName] || [];
    }
    
    // 获取价格历史
    getPriceHistory(roomName, resourceType) {
        if (!this.priceHistory[roomName]) return [];
        return this.priceHistory[roomName][resourceType] || [];
    }
}

// 导出单例
module.exports = new MarketManager;