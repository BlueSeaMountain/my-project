// 引入 express 框架
const express = require('express')
// 创建路由实例
const router = express.Router()
// 引入认证控制器
const authController = require('../controllers/auth.controller')
// 引入认证中间件
const {
    authenticate,
    authorize
} = require('../middlewares/auth.middleware')
// 引入自定义限制中间件
const {
    createLimiter
} = require('../middlewares/rate-limit.middleware')

// 创建特定的限速器
// 每小时最多5次
const registerLimiter = createLimiter(60 * 60 * 1000, 5, '注册操作过于频繁，请稍后再试')
// 每15分钟最多10次
const loginLimiter = createLimiter(15 * 60 * 1000, 10, '登录操作过于频繁，请稍后再试')
// 每5分钟最多5次
const updateLimiter = createLimiter(5 * 60 * 1000, 5, '更新操作过于频繁，请稍后再试')

// 注册路由
router.post('/register', registerLimiter, authController.register)

// 登录路由
router.post('/login', loginLimiter, authController.login)

// 获取当前用户信息（需要认证）
router.get('/me', authenticate, authController.getMe)

// 更新用户基本信息（需要认证）
router.put('/update', authenticate, updateLimiter, authController.updateUser)

// 更新用户密码（需要认证）
router.put('/password', authenticate, updateLimiter, authController.updatePassword)

// 管理员更新用户信息（需要认证和管理员权限）
router.put('/admin/users/:id', authenticate, authorize(['admin']), updateLimiter, authController.adminUpdateUser)

// 超级管理员创建用户（需要认证和超级管理员权限）
router.post('/admin/users', authenticate, authorize(['superadmin']), authController.adminCreateUser)

// 超级管理员获取所有用户（需要认证和超级管理员权限）
router.get('/admin/users', authenticate, authorize(['superadmin']), authController.adminGetAllUsers)

// 超级管理员删除用户（需要认证和超级管理员权限）
router.delete('/admin/users/:id', authenticate, authorize(['superadmin']), authController.adminDeleteUser)

// 退出登录（需要认证）
router.post('/logout', authenticate, authController.logout)

module.exports = router