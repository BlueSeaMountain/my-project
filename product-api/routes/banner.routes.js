// 引入 express 框架
const express = require("express");
// 创建路由实例对象
const router = express.Router();
//引入轮播图控制器
const bannerController = require('../controllers/banner.controller')
// 引入 JWT 认证和角色中间件
const {
    authenticate,
    authorize
} = require('../middlewares/auth.middleware')
// 引入自定义限制中间件
const {
    createLimiter
} = require('../middlewares/rate-limit.middleware')

// 创建特定的限速器
// 每分钟最多5次
const createBannerLimiter = createLimiter(
    60 * 1000,
    5,
    "创建操作过于频繁，请稍后再试"
);
//每分钟最多10次
const updateBannerLimiter = createLimiter(60 * 1000, 10, '更新操作过于频繁，请稍后再试')

/**
 * 轮播图路由配置
 * 安全说明：
 * 1. 创建、更新和删除操作仅限管理员和超级管理员
 * 2. 获取活跃轮播图为公开路由，无需认证
 * 3. 管理员查看所有轮播图需要认证和授权
 */

//获取活跃轮播图（公开路由，无需认证）
router.get('/', bannerController.getActiveBanners)

//以下路由需要认证和管理员权限

//创建轮播图路由（仅限管理员和超级管理员）
router.post('/', authenticate, authorize(['admin', 'superadmin']), createBannerLimiter, bannerController.createBanner)

// 获取所有轮播图（仅限管理员和超级管理员）
router.get('/admin', authenticate, authorize(['admin', 'superadmin']), bannerController.getAllBanners)

//获取单个轮播图（仅限管理员和超级管理员）
router.get('/:id', authenticate, authorize(['admin', 'superadmin']), bannerController.getBannerById)

//更新轮播图（仅限管理员和超级管理员）
router.put('/:id', authenticate, authorize(['admin', 'superadmin']), updateBannerLimiter, bannerController.updateBanner)

//删除轮播图（仅限管理员和超级管理员）
router.delete('/:id', authenticate, authorize(['admin', 'superadmin']), updateBannerLimiter, bannerController.deleteBanner)

module.exports = router;