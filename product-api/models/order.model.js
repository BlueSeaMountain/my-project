// 引入数据库连接池
const { pool } = require("../utils/db");
// 引入购物车数据模型
const Cart = require("./cart.model");
// 引入商品数据模型
const Product = require("./product.model");

class Order {
  /**
   * 创建订单
   * @param {number} userId - 用户 ID
   * @param {Object} orderData - 订单数据
   * @returns {Promise<Object>} 创建的订单
   */
  static async create(userId, orderData) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. 获取用户购物车
      const cartItems = await Cart.getCartItems(userId);
      if (cartItems.length === 0) {
        throw new Error("购物车为空，无法创建订单");
      }

      // 2. 计算订单总金额
      const totalAmount = cartItems.reduce(
        (sum, item) => sum + item.total_price,
        0
      );

      // 3. 生成订单号 (年月日时分秒+4位随机数)
      const now = new Date();
      const orderNumber = `ORD${now.getFullYear()}${String(
        now.getMonth() + 1
      ).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(
        now.getHours()
      ).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(
        now.getSeconds()
      ).padStart(2, "0")}${Math.floor(1000 + Math.random() * 9000)}`;

      // 4. 创建订单主表记录
      const [orderResult] = await connection.query(
        `INSERT INTO orders (
                user_id, order_number, total_amount, status, 
                shipping_address, contact_phone, payment_method, payment_status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          orderNumber,
          totalAmount,
          orderData.status || "pending",
          orderData.shipping_address || "",
          orderData.contact_phone || "",
          orderData.payment_method || "",
          orderData.payment_status || "unpaid",
          orderData.notes || "",
        ]
      );

      const orderId = orderResult.insertId;

      // 5. 创建订单项记录 - 修改这部分以更好地处理多个商品
      for (const item of cartItems) {
        try {
          await connection.query(
            `INSERT INTO order_items (
                        order_id, product_id, quantity, price, total_price
                    ) VALUES (?, ?, ?, ?, ?)`,
            [
              orderId,
              item.product_id,
              item.quantity,
              item.price,
              item.total_price,
            ]
          );
        } catch (itemError) {
          console.error(
            `创建订单项失败 - 商品 ID: ${item.product_id}, 错误:`,
            itemError
          );
          throw new Error(
            `创建订单项失败 - 商品 ID: ${item.product_id}: ${itemError.message}`
          );
        }
      }

      // 6. 清空购物车（不恢复库存，因为库存已经被扣减）
      await connection.query("DELETE FROM cart_items WHERE user_id = ?", [
        userId,
      ]);

      // 7. 获取创建的订单详情
      const [orderRows] = await connection.query(
        "SELECT * FROM orders WHERE id = ?",
        [orderId]
      );
      const order = orderRows[0];

      // 8. 获取订单项
      const [orderItemsRows] = await connection.query(
        `SELECT oi.*, p.name, p.image_url 
            FROM order_items oi 
            JOIN products p ON oi.product_id = p.id 
            WHERE oi.order_id = ?`,
        [orderId]
      );

      await connection.commit();

      // 返回完整订单信息
      return {
        ...order,
        items: orderItemsRows,
      };
    } catch (error) {
      await connection.rollback();
      // 增强错误日志，便于调试
      console.error("创建订单失败:", error.message, "\n详细错误:", error.stack);
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * 获取用户所有订单
   * @param {number} userId - 用户 ID
   * @param {number} limit - 每页数量
   * @param {number} offset - 偏移量
   * @returns {Promise<Array>} 订单列表
   */
  static async findByUserId(userId, limit = 10, offset = 0) {
    try {
      // 查询订单总数
      const [countResult] = await pool.query(
        "SELECT COUNT(*) as total FROM orders WHERE user_id = ?",
        [userId]
      );
      const total = countResult[0].total;

      // 查询订单列表
      const [orders] = await pool.query(
        "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
        [userId, limit, offset]
      );

      // 查询每个订单的订单项
      for (const order of orders) {
        const [items] = await pool.query(
          `SELECT oi.*, p.name, p.image_url 
                    FROM order_items oi 
                    JOIN products p ON oi.product_id = p.id 
                    WHERE oi.order_id = ?`,
          [order.id]
        );
        order.items = items;
      }

      return {
        total,
        rows: orders,
        limit,
        offset,
      };
    } catch (error) {
      console.error(`获取用户 ID =${userId}的订单失败:`, error.message);
      throw error;
    }
  }

  /**
   * 根据 ID 获取订单
   * @param {number} id - 订单 ID
   * @returns {Promise<Object>} 订单对象
   */
  static async findById(id) {
    try {
      const [orders] = await pool.query("SELECT * FROM orders WHERE id = ?", [
        id,
      ]);
      if (orders.length === 0) {
        return null;
      }

      const order = orders[0];

      // 查询订单项
      const [items] = await pool.query(
        `SELECT oi.*, p.name, p.image_url 
                FROM order_items oi 
                JOIN products p ON oi.product_id = p.id 
                WHERE oi.order_id = ?`,
        [id]
      );
      order.items = items;

      return order;
    } catch (error) {
      console.error(`查询订单 ID =${id}失败:`, error.message);
      throw error;
    }
  }

  /**
   * 根据订单号获取订单
   * @param {string} orderNumber - 订单号
   * @returns {Promise<Object>} 订单对象
   */
  static async findByOrderNumber(orderNumber) {
    try {
      const [orders] = await pool.query(
        "SELECT * FROM orders WHERE order_number = ?",
        [orderNumber]
      );
      if (orders.length === 0) {
        return null;
      }

      const order = orders[0];

      // 查询订单项
      const [items] = await pool.query(
        `SELECT oi.*, p.name, p.image_url 
                FROM order_items oi 
                JOIN products p ON oi.product_id = p.id 
                WHERE oi.order_id = ?`,
        [order.id]
      );
      order.items = items;

      return order;
    } catch (error) {
      console.error(`查询订单号=${orderNumber}失败:`, error.message);
      throw error;
    }
  }

  /**
   * 更新订单状态
   * @param {number} id - 订单 ID
   * @param {string} status - 新状态
   * @returns {Promise<boolean>} 是否更新成功
   */
  static async updateStatus(id, status) {
    try {
      const validStatuses = [
        "pending",
        "paid",
        "shipped",
        "delivered",
        "cancelled",
      ];
      if (!validStatuses.includes(status)) {
        throw new Error("无效的订单状态");
      }

      const [result] = await pool.query(
        "UPDATE orders SET status = ? WHERE id = ?",
        [status, id]
      );

      return result.affectedRows > 0;
    } catch (error) {
      console.error(`更新订单 ID =${id}状态失败:`, error.message);
      throw error;
    }
  }

  /**
   * 更新支付状态
   * @param {number} id - 订单 ID
   * @param {string} paymentStatus - 新支付状态
   * @returns {Promise<boolean>} 是否更新成功
   */
  static async updatePaymentStatus(id, paymentStatus) {
    try {
      const validStatuses = ["unpaid", "paid", "refunded"];
      if (!validStatuses.includes(paymentStatus)) {
        throw new Error("无效的支付状态");
      }

      const [result] = await pool.query(
        "UPDATE orders SET payment_status = ? WHERE id = ?",
        [paymentStatus, id]
      );

      return result.affectedRows > 0;
    } catch (error) {
      console.error(`更新订单 ID =${id}支付状态失败:`, error.message);
      throw error;
    }
  }

  /**
   * 取消订单
   * @param {number} id - 订单 ID
   * @returns {Promise<boolean>} 是否取消成功
   */
  static async cancel(id) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 获取订单信息
      const [orders] = await connection.query(
        "SELECT * FROM orders WHERE id = ?",
        [id]
      );
      if (orders.length === 0) {
        throw new Error("订单不存在");
      }

      const order = orders[0];
      if (order.status === "cancelled") {
        throw new Error("订单已取消");
      }

      if (["shipped", "delivered"].includes(order.status)) {
        throw new Error("订单已发货或已送达，无法取消");
      }

      // 获取订单项
      const [items] = await connection.query(
        "SELECT * FROM order_items WHERE order_id = ?",
        [id]
      );

      // 恢复库存
      for (const item of items) {
        await Product.increaseStock(item.product_id, item.quantity);
      }

      // 更新订单状态
      await connection.query(
        "UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?",
        ["cancelled", id]
      );

      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      console.error(`取消订单 ID =${id}失败:`, error.message);
      throw error;
    } finally {
      connection.release();
    }
  }
}

module.exports = Order;
