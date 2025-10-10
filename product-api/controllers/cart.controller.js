// 引入购物车数据模型
const Cart = require("../models/cart.model");
// 引入商品数据模型
const Product = require("../models/product.model");
// 引入异步处理器
const { asyncHandler } = require("../middlewares/error.middleware");
// 引入成功、失败响应
const { success, error } = require("../utils/response");
// 引入 HTTP 错误处理依赖
const createError = require("http-errors");

/**
 * 获取用户购物车
 * @route GET /api/cart
 */
exports.getCart = asyncHandler(async (req, res) => {
  // 解析请求参数
  const userId = req.user.id;

  // 获取购物车商品
  const cartItems = await Cart.getCartItems(userId);

  // 计算总价
  const totalPrice = cartItems.reduce((sum, item) => sum + item.total_price, 0);

  // 返回成功响应
  return success(res, 200, "获取购物车成功", {
    items: cartItems,
    total_price: totalPrice,
    item_count: cartItems.length,
  });
});

/**
 * 获取购物车商品数量
 * @route GET /api/cart/count
 */
exports.getCartCount = asyncHandler(async (req, res) => {
  // 解析请求参数
  const userId = req.user.id;

  try {
    // 获取购物车商品数量
    const count = await Cart.getCartItemCount(userId);

    // 返回成功响应
    return success(res, 200, "获取购物车商品数量成功", {
      count,
    });
  } catch (error) {
    // 捕获可能的错误
    console.error("获取购物车商品数量失败：", error);
    throw createError(500, "获取购物车商品数量失败，请稍后再试");
  }
});

/**
 * 添加商品到购物车
 * @route POST /api/cart
 */
exports.addToCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { product_id, quantity = 1 } = req.body;

  // 验证商品ID
  if (!product_id) {
    throw createError(400, "商品ID不能为空");
  }

  // 验证数量
  const qty = parseInt(quantity);
  if (isNaN(qty) || qty <= 0) {
    throw createError(400, "商品数量必须是正整数");
  }

  // 检查商品是否存在
  const product = await Product.findById(product_id);
  if (!product) {
    throw createError(404, "商品不存在");
  }

  // 检查库存 - 这个初步检查可以保留，但实际的库存减少会在Cart.addToCart中处理
  if (product.stock < qty) {
    throw createError(400, "商品库存不足");
  }

  try {
    // 添加到购物车（包含减少库存的操作）
    await Cart.addToCart(userId, product_id, qty);

    // 获取更新后的购物车
    const cartItems = await Cart.getCartItems(userId);
    const totalPrice = cartItems.reduce(
      (sum, item) => sum + item.total_price,
      0
    );

    // 返回成功响应
    return success(res, 200, "商品已添加到购物车", {
      items: cartItems,
      total_price: totalPrice,
      item_count: cartItems.length,
    });
  } catch (err) {
    // 捕获特定的库存错误
    if (err.message && err.message.includes("库存不足")) {
      throw createError(400, "商品库存不足");
    }
    // 捕获其他可能的错误
    console.error("添加商品到购物车失败:", err);
    throw createError(500, "添加商品到购物车失败，请稍后重试");
  }
});

/**
 * 更新购物车商品数量
 * @route PUT /api/cart/:productId
 */
exports.updateCartItem = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const productId = parseInt(req.params.productId);
  const { quantity } = req.body;

  // 验证商品ID
  if (isNaN(productId)) {
    throw createError(400, "无效的商品ID");
  }

  // 验证数量
  const qty = parseInt(quantity);
  if (isNaN(qty) || qty <= 0) {
    throw createError(400, "商品数量必须是正整数");
  }

  // 检查商品是否存在
  const product = await Product.findById(productId);
  if (!product) {
    throw createError(404, "商品不存在");
  }

  // 获取当前购物车项，检查是否存在
  const cartItems = await Cart.getCartItems(userId);
  const currentItem = cartItems.find((item) => item.product_id === productId);

  if (!currentItem) {
    throw createError(404, "购物车中没有此商品");
  }

  // 如果要增加数量，检查库存是否足够
  if (qty > currentItem.quantity) {
    const additionalQty = qty - currentItem.quantity;
    if (product.stock < additionalQty) {
      throw createError(400, "商品库存不足");
    }
  }

  try {
    // 更新购物车（包含库存调整的操作）
    const updated = await Cart.updateQuantity(userId, productId, qty);
    if (!updated) {
      throw createError(404, "购物车中没有此商品");
    }

    // 获取更新后的购物车
    const updatedCartItems = await Cart.getCartItems(userId);
    const totalPrice = updatedCartItems.reduce(
      (sum, item) => sum + item.total_price,
      0
    );

    // 返回成功响应
    return success(res, 200, "购物车已更新", {
      items: updatedCartItems,
      total_price: totalPrice,
      item_count: updatedCartItems.length,
    });
  } catch (err) {
    // 捕获特定的库存错误
    if (err.message && err.message.includes("库存不足")) {
      throw createError(400, "商品库存不足");
    }
    // 捕获购物车项不存在的错误
    if (err.message && err.message.includes("购物车中没有此商品")) {
      throw createError(404, "购物车中没有此商品");
    }
    // 捕获其他可能的错误
    console.error("更新购物车失败:", err);
    throw createError(500, "更新购物车失败，请稍后重试");
  }
});

/**
 * 从购物车中移除商品
 * @route DELETE /api/cart/:productId
 */
exports.removeFromCart = asyncHandler(async (req, res) => {
  // 解析请求参数
  const userId = req.user.id;
  const productId = parseInt(req.params.productId);

  // 验证商品 ID
  if (isNaN(productId)) {
    throw createError(400, "无效的商品 ID");
  }

  try {
    // 从购物车中移除
    const removed = await Cart.removeFromCart(userId, productId);
    if (!removed) {
      throw createError(404, "购物车中没有此商品");
    }

    // 获取更新后的购物车
    const cartItems = await Cart.getCartItems(userId);
    const totalPrice = cartItems.reduce(
      (sum, item) => sum + item.total_price,
      0
    );

    // 返回成功响应
    return success(res, 200, "商品已从购物车中移除", {
      items: cartItems,
      total_price: totalPrice,
      item_count: cartItems.length,
    });
  } catch (error) {
    // 捕获购物车项不存在的错误
    if (error.message && error.message.includes("购物车中没有此商品")) {
      throw createError(404, "购物车中没有此商品");
    }
    // 捕获其他可能的错误
    console.error("从购物车移除商品失败：", error);
    throw createError(500, "从购物车移除商品失败，请稍后再试");
  }
});

/**
 * 清空购物车
 * @route DELETE /api/cart
 */
exports.clearCart = asyncHandler(async (req, res) => {
  // 解析请求参数
  const userId = req.user.id;

  try {
    // 清空购物车
    await Cart.clearCart(userId);

    // 返回成功响应
    return success(res, 200, "购物车已清空", {
      items: [],
      total_price: 0,
      item_count: 0,
    });
  } catch (error) {
    // 捕获可能的错误
    console.error("清空购车失败：", error);
    throw createError(500, "清空购物车失败，请稍后再试");
  }
});
