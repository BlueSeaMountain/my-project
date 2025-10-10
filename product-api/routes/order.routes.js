// 引入 express 框架
const express = require("express");
// 创建路由实例对象
const router = express.Router();
// 引入订单控制器
const orderController = require("../controllers/order.controller");
// 引入 JWT 和 角色认证中间件
const { authenticate, authorize } = require("../middlewares/auth.middleware");
// 引入自定义限速中间件
const { createLimiter } = require("../middlewares/rate-limit.middleware");

// 创建特定的限速器
// 每分钟最多10次
const orderLimiter = createLimiter(
  60 * 1000,
  10,
  "订单操作过于频繁，请稍后再试"
);

// 所有订单路由都需要认证
router.use(authenticate);

// 创建订单
router.post("/", orderLimiter, orderController.createOrder);

// 获取用户所有订单
router.get("/", orderController.getUserOrders);

// 获取订单详情
router.get("/:id", orderController.getOrderById);

// 取消订单
router.put("/:id/cancel", orderLimiter, orderController.cancelOrder);

// 更新订单状态（管理员）
router.put(
  "/:id/status",
  authorize(["admin"]),
  orderLimiter,
  orderController.updateOrderStatus
);

// 更新支付状态（管理员）
router.put(
  "/:id/payment",
  authorize(["admin"]),
  orderLimiter,
  orderController.updatePaymentStatus
);

module.exports = router;
