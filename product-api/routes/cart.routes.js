// 引入 express 框架
const express = require("express");
// 创建路由实例对象
const router = express.Router();
// 引入购物车控制器
const cartController = require("../controllers/cart.controller");
// 引入验证 JWT 令牌中间件
const { authenticate } = require("../middlewares/auth.middleware");
// 引入自定义限制中间件
const { createLimiter } = require("../middlewares/rate-limit.middleware");

// 创建特定的限速器
// 每分钟最多20次
const cartLimiter = createLimiter(
  60 * 1000,
  20,
  "购物车操作过于频繁，请稍后再试"
);

// 所有购物车路由都需要认证
router.use(authenticate);

// 获取购物车
router.get("/", cartController.getCart);

// 获取购物车商品数量
router.get("/count", cartController.getCartCount);

// 添加商品到购物车
router.post("/", cartLimiter, cartController.addToCart);

// 更新购物车商品数量
router.put("/:productId", cartLimiter, cartController.updateCartItem);

// 从购物车中移除商品
router.delete("/:productId", cartLimiter, cartController.removeFromCart);

// 清空购物车
router.delete("/", cartLimiter, cartController.clearCart);

module.exports = router;
