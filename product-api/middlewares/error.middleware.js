// 引入 HTTP 错误处理依赖包
const createError = require('http-errors');
// 引入错误响应
const {
    error
} = require('../utils/response');

/**
 * 异步处理器 - 捕获异步错误
 * @param {Function} fn - 异步函数
 * @returns {Function} 中间件函数
 */
exports.asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * 404错误处理中间件
 */
exports.notFoundHandler = (req, res, next) => {
    next(createError(404, '请求的资源不存在'));
};

/**
 * 全局错误处理中间件
 */
exports.errorHandler = (err, req, res, next) => {
    // 记录错误
    console.error(err);

    // 设置默认状态码和消息
    const statusCode = err.statusCode || err.status || 500;
    const message = err.message || '服务器内部错误';

    // 开发环境返回错误堆栈
    const errorDetails = process.env.NODE_ENV === 'development' ?
        {
            stack: err.stack
        } :
        null;

    // 发送错误响应
    return error(res, statusCode, message, errorDetails);
};