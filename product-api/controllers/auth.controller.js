// 引入用户类
const User = require('../models/user.model')
// 引入 JWT 认证依赖包
const jwt = require('jsonwebtoken')
// 引入 HTTP 错误处理依赖包
const createError = require('http-errors')
// 引入异步处理器
const {
    asyncHandler
} = require('../middlewares/error.middleware')
// 引入响应工具
const {
    success
} = require('../utils/response')
// 引入添加黑名单方法
const {
    addToBlacklist
} = require('../utils/tokenBlacklist')

/**
 * 用户注册
 * @route POST /api/auth/register
 */
exports.register = asyncHandler(async (req, res) => {
    // 解析请求参数
    const {
        username,
        email,
        password,
        role
    } = req.body

    // 验证请求数据
    if (!username || !email || !password) {
        throw createError(400, '请提供用户名、邮箱和密码')
    }

    // 检查用户名是否已经存在
    const existingUser = await User.findByUsername(username)
    if (existingUser) {
        throw createError(400, '用户名已存在')
    }

    // 确定用户角色，只有管理员可以创建超级管理员
    let userRole = 'user'
    if (req.user && req.user.role === 'superadmin' && role) {
        userRole = role
    }

    // 创建新用户
    const newUser = await User.create({
        username,
        email,
        password,
        role: userRole
    })

    // 返回结果
    return success(res, 201, '用户注册成功', newUser)
})

/**
 * 用户登录
 * @route POST /api/auth/login
 */
exports.login = asyncHandler(async (req, res) => {
    // 解析请求参数
    const {
        username,
        password
    } = req.body

    // 验证请求参数
    if (!username || !password) {
        throw createError(400, '请提供用户名和密码')
    }

    // 查找用户
    const user = await User.findByUsername(username)
    if (!user) {
        throw createError(401, '用户名或密码不正确')
    }

    // 验证密码
    const isPasswordValid = await User.verifyPassword(password, user.password)
    if (!isPasswordValid) {
        throw createError(401, '用户名或密码不正确')
    }

    // 生产 JWT 令牌
    const token = jwt.sign({
        id: user.id,
        username: user.username,
        role: user.role
    }, process.env.JWT_SECRET || 'your-secret-key', {
        expiresIn: process.env.JWT_EXPIRES_IN || '24h'
    })

    // 返回用户信息和令牌（不包含密码）
    const userResponse = {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        token
    }

    return success(res, 200, '登录成功', userResponse)
})

/**
 * 获取当前用户信息
 * @route GET /api/auth/me
 */
exports.getMe = asyncHandler(async (req, res) => {
    // 用户信息已在 auth 中间件中添加到 req 对象
    const user = await User.findById(req.user.id)

    // 验证用户是否存在
    if (!user) {
        throw createError(404, '用户不存在')
    }

    // 返回结果
    return success(res, 200, '获取用户信息成功', user)
})

/**
 * 更新用户基本信息
 * @route PUT /api/auth/update
 */
exports.updateUser = asyncHandler(async (req, res) => {
    // 解析请求参数
    const userId = req.user.id
    const {
        username,
        email
    } = req.body

    // 验证请求数据
    if (!username && !email) {
        throw createError(400, '请提供至少一个要更新的字段')
    }

    // 如果要更新用户名，检查是否存在
    if (username) {
        const isUsernameTaken = await User.isUsernameTaken(username, userId)
        if (isUsernameTaken) {
            throw createError(409, '用户已被占用')
        }
    }

    // 更新用户信息
    const updatedUser = await User.update(userId, {
        username,
        email
    })

    // 返回结果
    return success(res, 200, '用户信息更新成功', updatedUser)
})

/**
 * 更新用户密码
 * @route PUT /api/auth/password
 */
exports.updatePassword = asyncHandler(async (req, res) => {
    // 解析请求参数
    const userId = req.user.id
    const {
        currentPassword,
        newPassword
    } = req.body

    // 验证请求数据
    if (!currentPassword || !newPassword) {
        throw createError(400, '请提供当前密码和新密码')
    }

    // 获取用户信息
    const user = await User.findByUsername(req.user.username)
    if (!user) {
        throw createError(404, '用户不存在')
    }

    // 验证当前密码
    const isPasswordValid = await User.verifyPassword(currentPassword, user.password)
    if (!isPasswordValid) {
        throw createError(401, '当前密码不正确')
    }

    // 更新密码
    await User.updatePassword(userId, newPassword)

    // 返回结果
    return success(res, 200, '密码更新成功')
})

/**
 * 管理员更新用户信息
 * @route PUT /api/auth/admin/users/:id
 */
exports.adminUpdateUser = asyncHandler(async (req, res) => {
    // 解析请求参数
    const userId = parseInt(req.params.id)
    const {
        username,
        email,
        role
    } = req.body

    // 验证请求数据
    if (!username && !email && !role) {
        throw createError(400, '请提供至少一个要更新的字段')
    }

    // 检查用户是否存在
    const user = await User.findById(userId)
    if (!user) {
        throw createError(404, '用户不存在')
    }

    // 如果要更新用户名，检查是否已存在
    if (username) {
        const isUsernameTaken = await User.isUsernameTaken(username, userId)
        if (isUsernameTaken) {
            throw createError(409, '用户名已被占用')
        }
    }

    // 更新用户信息
    const updatedUser = await User.update(userId, {
        username,
        email,
        role
    })

    // 返回结果
    return success(res, 200, '用户信息更新成功', updatedUser)
})

/**
 * 超级管理员创建用户
 * @route POST /api/auth/admin/users
 */
exports.adminCreateUser = asyncHandler(async (req, res) => {
    // 解析请求参数
    const {
        username,
        email,
        password,
        role
    } = req.body

    // 验证请求数据
    if (!username || !email || !password) {
        throw createError(400, '请提供用户名、邮箱和密码')
    }

    // 检查用户名是否存在
    const existingUser = await User.findByUsername(username)
    if (existingUser) {
        throw createError(409, '用户名已存在')
    }

    // 创建新用户
    const newUser = await User.create({
        username,
        email,
        password,
        role: role || 'user'
    })

    // 返回结果
    return success(res, 201, '用户创建成功', newUser)
})

/**
 * 获取所有用户（超级管理员权限）
 * @route GET /api/auth/admin/users
 */
exports.adminGetAllUsers = asyncHandler(async (req, res) => {
    // 解析请求参数
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const offset = (page - 1) * limit

    // 获取用户列表和总数
    const users = await User.findAll(limit, offset)
    const total = await User.count()

    // 返回结果
    return success(res, 200, '获取用户列表成功', {
        users,
        pagination: {
            total,
            page,
            limit,
            pages: Math.ceil(total / limit)
        }
    })
})

/**
 * 超级管理员删除用户
 * @route DELETE /api/auth/admin/users/:id
 */
exports.adminDeleteUser = asyncHandler(async (req, res) => {
    // 解析请求参数
    const userId = parseInt(req.params.id)

    // 检查用户是否存在
    const user = await User.findById(userId)
    if (!user) {
        throw createError(404, '用户不存在')
    }

    // 防止超级管理删除自己
    if (userId === req.user.id) {
        throw createError(403, '不能删除当前登录的账户')
    }

    // 只有超级管理员可以删除用户
    if (req.user.role !== 'superadmin') {
        throw createError(403, '只有超级管理员可以删除用户')
    }

    // 执行删除操作
    const deleted = await User.delete(userId)
    if (!deleted) {
        throw createError(500, '删除用户失败')
    }

    // 返回结果
    return success(res, 200, '用户删除成功')
})

/**
 * 用户退出登录
 * @route POST /api/auth/logout
 * @security 该接口实现以下安全机制：
 * 1. 令牌黑名单 - 将有效的 JWT 令牌添加到黑名单中，防止退出登录后令牌被重用
 * 2. 令牌过期检查 - 检查令牌是否已过期，避免处理无效令牌
 * 3. 错误处理 - 即使在处理过程中出错，也会尝试将令牌加入黑名单
 * 4. 优雅降级 - 在各种异常情况下仍能正常响应，提高系统稳定性
 * 5. 安全日志 - 记录关键操作日志，便于安全审计和问题排查
 */
exports.logout = asyncHandler(async (req, res) => {
    // 获取当前令牌 - 从请求中提取 JWT 令牌
    const token = req.token

    // 安全检查：如果没有令牌，直接返回成功
    // 这是一种优雅降级策略，避免在异常情况下影响用户体验
    if(!token) {
        return success(res, 200, '退出登录成功')
    }

    try {
        // 解析令牌以获取过期时间 - 不验证签名，只解码内容
        const decoded = jwt.decode(token)
        let expiresIn = 0

        // 计算令牌剩余有效期（秒） - 安全措施：避免将已过期的令牌加入黑名单
        if(decoded && decoded.exp) {
            expiresIn = decoded.exp - Math.floor(Date.now() / 1000)
            // 安全优化：如果令牌已过期，无需加入黑名单，直接返回成功
            if(expiresIn <= 0) {
                return success(res, 200, '退出登录成功')
            }
        }

        // 安全核心：将令牌添加到黑名单，使其无法再被使用
        // 这是防止退出登录后令牌被重用的关键机制
        addToBlacklist(token, expiresIn > 0 ? expiresIn : 3600)
        console.log(`令牌已添加到黑名单，剩余有效期：${expiresIn}秒`)

        return success(res, 200, '退出登录成功')
    } catch (error) {
        console.error('退出登录失败：', error.message)
        // 安全保障：即使出错也尝试将令牌添加到黑名单
        // 这是一种防御性编程策略，确保在各种异常情况下仍然保持安全
        if(token) {
            try {
                // 使用默认过期时间添加到黑名单
                addToBlacklist(token, 3600)
                console.log('尽管出错，令牌已添加到黑名单')
            } catch (blacklistError) {
                console.error('添加令牌到黑名单失败：', blacklistError.message)
            }
        }
        // 安全措施：即使出错也返回成功，因为客户端会清除本地令牌
        // 这避免了因服务器错误导致用户无法退出的情况
        return success(res, 200, '退出登录成功')
    }
})