// 引入 express 框架
const express = require('express')
// 创建路由实例
const router = express.Router()
// 引入商品控制器
const productController = require('../controllers/product.controller')
// 引入自定义限制中间件
const {
    createLimiter
} = require('../middlewares/rate-limit.middleware')
// 引入用户认证中间件
const {
    authenticate,
    authorize
} = require('../middlewares/auth.middleware')

// 创建特定的限速器，写操作限制更严格
const createRateLimiter = createLimiter(60 * 1000, 5, '创建操作过于频繁，请稍后再试'); // 每分钟最多5次
const updateLimiter = createLimiter(60 * 1000, 10, '更新操作过于频繁，请稍后再试'); // 每分钟最多10次

// 公开路由 - 无需认证
// 获取所有商品
router.get('/', productController.getAllProducts);

// 搜索商品
router.get('/search', productController.searchProducts);

// 获取所有商品分类
router.get('/categories', productController.getAllCategories)

// 获取单个商品
router.get('/:id', productController.getProductById);

// 按分类获取商品
router.get('/category/:category', productController.getProductsByCategory);

// 受保护路由 - 需要认证和授权
// 创建商品 - 仅限管理员和超级管理员
router.post('/', authenticate, authorize(['admin', 'user']), createRateLimiter, productController.createProduct);

// 更新商品 - 仅限管理员和超级管理员
router.put('/:id', authenticate, authorize(['admin', 'user']), updateLimiter, productController.updateProduct);

// 删除商品 - 仅限管理员和超级管理员
router.delete('/:id', authenticate, authorize(['admin', 'user']), updateLimiter, productController.deleteProduct);

module.exports = router;