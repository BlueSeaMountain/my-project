// 导入连接池
const { pool } = require("../utils/db");

// 定义商品类
class Product {
  /**
   * 获取所有商品
   * @param {number} limit - 每页数量
   * @param {number} offset - 偏移量
   * @param {string} sortBy - 排序字段
   * @param {string} order - 排序方式（ASC/DESC）
   * @returns {Promise<Array>} 商品列表
   */
  static async findAll(
    limit = 10,
    offset = 0,
    sortBy = "created_at",
    order = "DESC"
  ) {
    try {
      // 验证排序字段，防止 SQL 注入
      const validColumns = [
        "id",
        "name",
        "price",
        "stock",
        "category",
        "created_at",
        "updated_at",
      ];
      const column = validColumns.includes(sortBy) ? sortBy : "created_at";
      const direction = order.toUpperCase() === "ASC" ? "ASC" : "DESC";

      // 查询商品总数
      const [countResult] = await pool.query(
        "SELECT COUNT(*) as total FROM products"
      );
      const total = countResult[0].total;

      // 查询商品列表
      const [rows] = await pool.query(
        `SELECT * FROM products ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`,
        [limit, offset]
      );

      // 返回结果
      return {
        total,
        rows,
        limit,
        offset,
      };
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error("查询所有商品失败：", error.message);
      throw error;
    }
  }

  /**
   * 根据 ID 获取商品
   * @param {number} id - 商品 ID
   * @returns {Promise<Object>} 商品对象
   */
  static async findById(id) {
    try {
      // 根据 ID 获取商品
      const [rows] = await pool.query("SELECT * FROM products WHERE id = ?", [
        id,
      ]);

      // 返回结果
      return rows[0];
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error(`查询商品 ID=${id} 失败：`, error.message);
      throw error;
    }
  }

  /**
   * 搜索商品
   * @param {string} keyword - 搜索关键词
   * @param {number} limit - 每页数量
   * @param {number} offset - 偏移量
   * @returns {Promise<Array>} 商品列表
   */
  static async search(keyword, limit = 10, offset = 0) {
    try {
      // 查询匹配的商品总数
      const [countResult] = await pool.query(
        "SELECT COUNT(*) as total FROM products WHERE name LIKE ? OR description LIKE ? OR category LIKE ?",
        [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`]
      );
      const total = countResult[0].total;

      // 查询匹配的商品列表
      const [rows] = await pool.query(
        "SELECT * FROM products WHERE name LIKE ? OR description LIKE ? OR category LIKE ? LIMIT ? OFFSET ?",
        [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, limit, offset]
      );

      // 返回结果
      return {
        total,
        rows,
        limit,
        offset,
      };
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error(`搜索商品关键词= ${keyword} 失败：`, error.message);
      throw error;
    }
  }

  /**
   * 获取所有商品分类
   * @returns {Promise<Array>} 分类列表
   */
  static async getAllCategories() {
    try {
      // 查询所有不重复的分类
      const [rows] = await pool.query(
        'SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category != "" ORDER BY category ASC'
      );

      // 提取分类名称
      return rows.map((row) => row.category);
    } catch (error) {
      console.error("获取商品分类失败：", error.message);
      throw error;
    }
  }

  /**
   * 按分类获取商品
   * @param {string} category - 商品分类
   * @param {number} limit - 每页数量
   * @param {number} offset - 偏移量
   * @returns {Promise<Array>} 商品列表
   */
  static async findByCategory(category, limit = 10, offset = 0) {
    try {
      // 查询分类商品总数
      const [countResult] = await pool.query(
        "SELECT COUNT(*) as total FROM products WHERE category = ?",
        [category]
      );
      const total = countResult[0].total;

      // 查询分类商品列表
      const [rows] = await pool.query(
        "SELECT * FROM products WHERE category = ? LIMIT ? OFFSET ?",
        [category, limit, offset]
      );

      // 返回结果
      return {
        total,
        rows,
        limit,
        offset,
      };
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error(`查询分类= ${category} 商品失败：`, error.message);
      throw error;
    }
  }

  /**
   * 创建商品
   * @param {Object} product - 商品对象
   * @returns {Promise<Object>} 创建的商品
   */
  static async create(product) {
    try {
      // 对象解构
      const { name, description, price, stock, category, image_url } = product;

      // 创建商品
      const [result] = await pool.query(
        "INSERT INTO products (name, description, price, stock, category, image_url) VALUES (?, ?, ?, ?, ?, ?)",
        [name, description, price, stock, category, image_url]
      );
      const id = result.insertId;

      // 返回结果
      return {
        id,
        ...product,
      };
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error("创建商品失败：", error.message);
      throw error;
    }
  }

  /**
   * 更新商品
   * @param {number} id - 商品 ID
   * @param {Object} product - 商品对象
   * @returns {Promise<boolean>} 是否更新成功
   */
  static async update(id, product) {
    try {
      // 对象解构
      const { name, description, price, stock, category, image_url } = product;

      // 更新商品
      const [result] = await pool.query(
        "UPDATE products SET name = ?, description = ?, price = ?, stock = ?, category = ?, image_url = ? WHERE id = ?",
        [name, description, price, stock, category, image_url, id]
      );

      // 返回结果
      return result.affectedRows > 0;
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error(`更新商品 ID=${id} 失败：`, error.message);
      throw error;
    }
  }

  /**
   * 删除商品
   * @param {number} id - 商品 ID
   * @returns {Promise<boolean>} 是否删除成功
   */
  static async delete(id) {
    try {
      // 删除商品
      const [result] = await pool.query("DELETE FROM products WHERE id = ?", [
        id,
      ]);

      // 返回结果
      return result.affectedRows > 0;
    } catch (error) {
      // 打印错误信息并且抛出异常
      console.error(`删除商品 ID=${id} 失败：`, error.message);
      throw error;
    }
  }

  /**
   * 减少商品库存
   * @param {number} id - 商品ID
   * @param {number} quantity - 减少的数量
   * @returns {Promise<boolean>} 是否更新成功
   */
  static async reduceStock(id, quantity) {
    try {
      // 首先检查当前库存
      const product = await this.findById(id);
      if (!product) {
        throw new Error("商品不存在");
      }

      if (product.stock < quantity) {
        throw new Error("商品库存不足");
      }

      // 更新库存
      const [result] = await pool.query(
        "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
        [quantity, id, quantity]
      );

      return result.affectedRows > 0;
    } catch (error) {
      console.error(`减少商品ID=${id}库存失败:`, error.message);
      throw error;
    }
  }

  /**
   * 增加商品库存
   * @param {number} id - 商品ID
   * @param {number} quantity - 增加的数量
   * @returns {Promise<boolean>} 是否更新成功
   */
  static async increaseStock(id, quantity) {
    try {
      // 更新库存
      const [result] = await pool.query(
        "UPDATE products SET stock = stock + ? WHERE id = ?",
        [quantity, id]
      );

      return result.affectedRows > 0;
    } catch (error) {
      console.error(`增加商品ID=${id}库存失败:`, error.message);
      throw error;
    }
  }
}

// 导出商品类
module.exports = Product;
