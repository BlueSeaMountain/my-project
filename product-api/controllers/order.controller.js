// 引入订单数据模型
const Order = require("../models/order.model");
// 引入异步处理器
const { asyncHandler } = require("../middlewares/error.middleware");
// 引入成功、失败、分页响应
const { success, error, paginate } = require("../utils/response");
// 引入 HTTP 错误处理依赖包
const createError = require("http-errors");

/**
 * 创建订单
 * @route POST /api/orders
 */
exports.createOrder = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const orderData = req.body;

  try {
    // 创建订单
    const order = await Order.create(userId, orderData);

    // 返回成功响应
    return success(res, 201, "订单创建成功", order);
  } catch (err) {
    if (err.message === "购物车为空，无法创建订单") {
      throw createError(400, "购物车为空，无法创建订单");
    }
    console.error("创建订单失败:", err);
    throw createError(500, "创建订单失败，请稍后重试");
  }
});

/**
 * 获取用户所有订单
 * @route GET /api/orders
 */
exports.getUserOrders = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const limit = parseInt(req.query.limit) || 10;
  const page = parseInt(req.query.page) || 1;
  const offset = (page - 1) * limit;

  // 获取用户订单
  const orders = await Order.findByUserId(userId, limit, offset);

  // 返回分页响应
  return paginate(res, orders, 200, "获取订单列表成功");
});

/**
 * 获取订单详情
 * @route GET /api/orders/:id
 */
exports.getOrderById = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const orderId = parseInt(req.params.id);

  // 验证订单ID
  if (isNaN(orderId)) {
    throw createError(400, "无效的订单ID");
  }

  // 获取订单
  const order = await Order.findById(orderId);

  // 检查订单是否存在
  if (!order) {
    throw createError(404, "订单不存在");
  }

  // 检查订单是否属于当前用户
  if (order.user_id !== userId && req.user.role !== "admin") {
    throw createError(403, "无权访问此订单");
  }

  // 返回成功响应
  return success(res, 200, "获取订单成功", order);
});

/**
 * 取消订单
 * @route PUT /api/orders/:id/cancel
 */
exports.cancelOrder = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const orderId = parseInt(req.params.id);

  // 验证订单ID
  if (isNaN(orderId)) {
    throw createError(400, "无效的订单ID");
  }

  // 获取订单
  const order = await Order.findById(orderId);

  // 检查订单是否存在
  if (!order) {
    throw createError(404, "订单不存在");
  }

  // 检查订单是否属于当前用户
  if (order.user_id !== userId && req.user.role !== "admin") {
    throw createError(403, "无权取消此订单");
  }

  try {
    // 取消订单
    await Order.cancel(orderId);

    // 返回成功响应
    return success(res, 200, "订单已取消");
  } catch (err) {
    if (err.message === "订单已取消") {
      throw createError(400, "订单已取消");
    }
    if (err.message === "订单已发货或已送达，无法取消") {
      throw createError(400, "订单已发货或已送达，无法取消");
    }
    console.error("取消订单失败:", err);
    throw createError(500, "取消订单失败，请稍后重试");
  }
});

/**
 * 更新订单状态（管理员）
 * @route PUT /api/orders/:id/status
 */
exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const orderId = parseInt(req.params.id);
  const { status } = req.body;

  // 验证订单ID
  if (isNaN(orderId)) {
    throw createError(400, "无效的订单ID");
  }

  // 验证状态
  if (!status) {
    throw createError(400, "订单状态不能为空");
  }

  // 获取订单
  const order = await Order.findById(orderId);

  // 检查订单是否存在
  if (!order) {
    throw createError(404, "订单不存在");
  }

  try {
    // 更新订单状态
    await Order.updateStatus(orderId, status);

    // 返回成功响应
    return success(res, 200, "订单状态已更新");
  } catch (err) {
    if (err.message === "无效的订单状态") {
      throw createError(400, "无效的订单状态");
    }
    console.error("更新订单状态失败:", err);
    throw createError(500, "更新订单状态失败，请稍后重试");
  }
});

/**
 * 更新支付状态（管理员）
 * @route PUT /api/orders/:id/payment
 */
exports.updatePaymentStatus = asyncHandler(async (req, res) => {
  const orderId = parseInt(req.params.id);
  const { payment_status } = req.body;

  // 验证订单ID
  if (isNaN(orderId)) {
    throw createError(400, "无效的订单ID");
  }

  // 验证支付状态
  if (!payment_status) {
    throw createError(400, "支付状态不能为空");
  }

  // 获取订单
  const order = await Order.findById(orderId);

  // 检查订单是否存在
  if (!order) {
    throw createError(404, "订单不存在");
  }

  try {
    // 更新支付状态
    await Order.updatePaymentStatus(orderId, payment_status);

    // 如果支付状态为已支付，同时更新订单状态为已支付
    if (payment_status === "paid" && order.status === "pending") {
      await Order.updateStatus(orderId, "paid");
    }

    // 返回成功响应
    return success(res, 200, "支付状态已更新");
  } catch (err) {
    if (err.message === "无效的支付状态") {
      throw createError(400, "无效的支付状态");
    }
    console.error("更新支付状态失败:", err);
    throw createError(500, "更新支付状态失败，请稍后重试");
  }
});
