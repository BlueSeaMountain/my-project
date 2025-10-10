const jwt = require('jsonwebtoken');
const createError = require('http-errors');
const {
    asyncHandler
} = require('./error.middleware');
const {
    isBlacklisted
} = require('../utils/tokenBlacklist'); // 导入黑名单模块

/**
 * 验证JWT令牌中间件
 * @security 该中间件实现了以下安全机制：
 * 1. 令牌存在性检查 - 确保请求包含有效的Authorization头
 * 2. 令牌格式验证 - 验证令牌格式是否符合Bearer标准
 * 3. 黑名单检查 - 验证令牌是否已被注销（用户退出登录）
 * 4. 密钥验证 - 使用密钥验证令牌签名，防止伪造
 * 5. 过期检查 - 验证令牌是否已过期
 * 6. 错误处理 - 针对不同类型的令牌错误提供具体的错误信息
 * 7. 用户上下文 - 将验证后的用户信息添加到请求对象中
 */
exports.authenticate = asyncHandler(async (req, res, next) => {
    // 安全检查1：获取并验证请求头中的Authorization
    const authHeader = req.headers.authorization;

    // 安全检查2：验证令牌格式
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw createError(401, '未提供认证令牌');
    }

    // 提取令牌
    const token = authHeader.split(' ')[1];

    // 安全检查3：检查令牌是否在黑名单中
    // 这是防止用户退出登录后继续使用旧令牌的关键机制
    if (isBlacklisted(token)) {
        throw createError(401, '令牌已失效，请重新登录');
    }

    try {
        // 安全检查4：验证令牌签名
        // 使用JWT库验证令牌签名，确保令牌未被篡改
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

        // 安全检查5：检查令牌是否过期
        // 即使JWT库会检查过期时间，这里进行双重检查以增强安全性
        const now = Math.floor(Date.now() / 1000);
        if (decoded.exp && decoded.exp < now) {
            throw createError(401, '令牌已过期，请重新登录');
        }

        // 安全措施：将用户信息添加到请求对象
        // 这样后续的中间件和路由处理程序可以访问已验证的用户信息
        req.user = decoded;
        
        // 安全措施：将原始令牌添加到请求对象，以便在退出登录时将其加入黑名单
        req.token = token;
        next();
    } catch (error) {
        // 安全措施：针对不同类型的令牌错误提供具体的错误信息
        // 这有助于调试，同时不向攻击者泄露过多信息
        if (error.name === 'TokenExpiredError') {
            throw createError(401, '令牌已过期，请重新登录');
        } else if (error.name === 'JsonWebTokenError') {
            throw createError(401, '无效的认证令牌');
        } else {
            throw error; // 传递其他错误
        }
    }
});

/**
 * 检查用户角色中间件 - 基于角色的访问控制(RBAC)
 * @param {string[]} roles - 允许的角色列表
 * @security 该中间件实现了以下安全机制：
 * 1. 认证前提 - 确保用户已通过认证
 * 2. 角色验证 - 验证用户是否具有执行操作所需的角色
 * 3. 超级管理员特权 - 为超级管理员提供所有权限
 * 4. 精确错误消息 - 区分未认证和未授权的情况
 * 5. 防止越权访问 - 阻止用户访问其角色权限之外的资源
 */
exports.authorize = (roles = []) => {
    return (req, res, next) => {
        // 安全检查1：确保用户已通过认证
        // 这是授权的前提条件，未认证用户不应进行授权检查
        if (!req.user) {
            throw createError(401, '未认证的用户');
        }

        // 安全措施：超级管理员拥有所有权限
        // 这是一种管理便利，允许系统管理员执行任何操作
        if (req.user.role === 'superadmin') {
            return next();
        }

        // 安全检查2：验证用户角色是否在允许列表中
        // 这是基于角色的访问控制(RBAC)的核心机制
        if (roles.length && !roles.includes(req.user.role)) {
            // 安全措施：使用403状态码表示已认证但未授权
            // 这比401更准确，因为用户已认证但权限不足
            throw createError(403, '没有权限执行此操作');
        }

        next();
    };
};