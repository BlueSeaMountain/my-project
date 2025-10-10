// 引入连接池
const { pool } = require("../utils/db");
// 引入商品数据模型
const Product = require("./product.model");

// 购物车类
class Cart {
  /**
   * 获取用户购物车
   * @param {number} userId - 用户 ID
   * @returns {Promise<Array>} 购物车商品列表
   */
  static async getCartItems(userId) {
    try {
      const [rows] = await pool.query(
        `SELECT c.id, c.user_id, c.product_id, c.quantity, c.created_at, c.updated_at, 
        p.name, p.price, p.image_url, p.stock, (p.price * c.quantity) as total_price 
        FROM cart_items c JOIN products p ON c.product_id = p.id WHERE c.user_id = ? ORDER BY c.created_at DESC`,
        [userId]
      );
      return rows;
    } catch (error) {
      console.error(`获取用户 ID = ${userId} 的购物车失败：`, error.message);
      throw error;
    }
  }

  /**
   * 获取购物车商品数量
   * @param {number} userId - 用户 ID
   * @returns {Promise<number>} 购物车商品总数
   */
  static async getCartItemCount(userId) {
    try {
      const [rows] = await pool.query(
        "SELECT SUM(quantity) as total FROM cart_items WHERE user_id = ?",
        [userId]
      );

      return rows[0].total || 0;
    } catch (error) {
      console.error("获取购物车商品数量失败：", error.message);
      throw error;
    }
  }

  /**
   * 添加商品到购物车
   * @param {number} userId - 用户 ID
   * @param {number} productId - 商品 ID
   * @param {number} quantity - 数量
   * @returns {Promise<Object>} 添加的购物车项
   */
  static async addToCart(userId, productId, quantity = 1) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 检查商品是否已在购物车中
      const [existingItems] = await connection.query(
        "SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?",
        [userId, productId]
      );

      let result;
      if (existingItems.length > 0) {
        // 如果已存在，更新数量
        const newQuantity = existingItems[0].quantity + quantity;

        // 减少商品库存
        await Product.reduceStock(productId, quantity);

        // 更新购物车数量
        await connection.query(
          "UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?",
          [newQuantity, userId, productId]
        );

        result = {
          ...existingItems[0],
          quantity: newQuantity,
        };
      } else {
        // 如果不存在，添加新项

        // 减少商品库存
        await Product.reduceStock(productId, quantity);

        // 添加到购物车
        const [insertResult] = await connection.query(
          "INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)",
          [userId, productId, quantity]
        );

        result = {
          id: insertResult.insertId,
          user_id: userId,
          product_id: productId,
          quantity,
        };
      }

      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      console.error(`添加商品ID=${productId}到购物车失败:`, error.message);
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * 更新购物车商品数量
   * @param {number} userId - 用户 ID
   * @param {number} productId - 商品 ID
   * @param {number} quantity - 新数量
   * @returns {Promise<boolean>} 是否更新成功
   */
  static async updateQuantity(userId, productId, quantity) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 获取当前购物车项
      const [currentItems] = await connection.query(
        "SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?",
        [userId, productId]
      );

      if (currentItems.length === 0) {
        throw new Error("购物车中没有此商品");
      }

      const currentQuantity = currentItems[0].quantity;

      // 计算库存变化
      if (quantity > currentQuantity) {
        // 如果新数量大于当前数量，需要减少库存
        const increaseAmount = quantity - currentQuantity;
        await Product.reduceStock(productId, increaseAmount);
      } else if (quantity < currentQuantity) {
        // 如果新数量小于当前数量，需要增加库存
        const decreaseAmount = currentQuantity - quantity;
        await Product.increaseStock(productId, decreaseAmount);
      } else {
        // 数量没变，不需要调整库存
        await connection.commit();
        return true;
      }

      // 更新购物车数量
      const [result] = await connection.query(
        "UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?",
        [quantity, userId, productId]
      );

      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      console.error(`更新购物车商品数量失败:`, error.message);
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * 从购物车中移除商品
   * @param {number} userId - 用户 ID
   * @param {number} productId - 商品 ID
   * @returns {Promise<boolean>} 是否删除成功
   */
  static async removeFromCart(userId, productId) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 获取当前购物车项
      const [currentItems] = await connection.query(
        "SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?",
        [userId, productId]
      );

      if (currentItems.length === 0) {
        throw new Error("购物车中没有此商品");
      }

      // 恢复库存
      const currentQuantity = currentItems[0].quantity;
      await Product.increaseStock(productId, currentQuantity);

      // 从购物车中删除
      const [result] = await connection.query(
        "DELETE FROM cart_items WHERE user_id = ? AND product_id = ?",
        [userId, productId]
      );

      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      console.error(`从购物车移除商品失败:`, error.message);
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * 清空用户购物车
   * @param {number} userId - 用户 ID
   * @returns {Promise<boolean>} 是否清空成功
   */
  static async clearCart(userId) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 获取当前购物车所有项
      const [cartItems] = await connection.query(
        "SELECT * FROM cart_items WHERE user_id = ?",
        [userId]
      );

      // 恢复所有商品库存
      for (const item of cartItems) {
        await Product.increaseStock(item.product_id, item.quantity);
      }

      // 清空购物车
      const [result] = await connection.query(
        "DELETE FROM cart_items WHERE user_id = ?",
        [userId]
      );

      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      console.error(`清空购物车失败:`, error.message);
      throw error;
    } finally {
      connection.release();
    }
  }
}

module.exports = Cart;
