/**
 * 成功响应
 * @param {Object} res - Express 响应对象
 * @param {number} statusCode - HTTP 状态码
 * @param {string} message - 响应消息
 * @param {*} data - 响应数据
 */
exports.success = (res, statusCode = 200, message = 'Success', data = null) => {
    // 返回 JSON 格式响应数据
    return res.status(statusCode).json({
        success: true,
        message,
        data
    });
};

/**
 * 错误响应
 * @param {Object} res - Express 响应对象
 * @param {number} statusCode - HTTP 状态码
 * @param {string} message - 错误消息
 * @param {*} errors - 错误详情
 */
exports.error = (res, statusCode = 500, message = 'Server Error', errors = null) => {
    // 返回 JSON 格式响应数据
    return res.status(statusCode).json({
        success: false,
        message,
        errors
    });
};

/**
 * 分页响应
 * @param {Object} res - Express 响应对象
 * @param {Array} data - 分页数据
 * @param {number} statusCode - HTTP 状态码
 * @param {string} message - 响应消息
 */
exports.paginate = (res, data, statusCode = 200, message = 'Success') => {
    // 解构分页数据
    const {
        rows,
        total,
        limit,
        offset
    } = data;

    // 返回 JSON 格式响应数据
    return res.status(statusCode).json({
        success: true,
        message,
        data: rows,
        pagination: {
            total,
            limit,
            offset,
            pages: Math.ceil(total / limit),
            currentPage: Math.floor(offset / limit) + 1
        }
    });
};