// 引入请求速率限制依赖包
const rateLimit = require('express-rate-limit');

/**
 * 全局请求限制中间件
 */
exports.globalLimiter = rateLimit({
    // 默认15分钟
    windowMs: process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000,
    // 默认每个IP最多100个请求
    max: process.env.RATE_LIMIT_MAX || 100,
    // 返回标准的RateLimit头
    standardHeaders: true,
    // 禁用旧版头
    legacyHeaders: false,
    // 错误信息
    message: {
        success: false,
        message: '请求过于频繁，请稍后再试'
    }
});

/**
 * 创建自定义限制中间件
 * @param {number} windowMs - 时间窗口（毫秒）
 * @param {number} max - 最大请求数
 * @param {string} message - 错误消息
 * @returns {Function} 中间件函数
 */
exports.createLimiter = (windowMs, max, message = '请求过于频繁，请稍后再试') => {
    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            success: false,
            message
        }
    });
};