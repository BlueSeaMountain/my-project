// 引入数据库连接池
const { pool } = require("../utils/db");

async function createCartTable() {
  try {
    // 创建购物车表
    await pool.query(`
            CREATE TABLE IF NOT EXISTS cart_items (
                id INT PRIMARY KEY AUTO_INCREMENT,
                user_id INT NOT NULL,
                product_id INT NOT NULL,
                quantity INT NOT NULL DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
                UNIQUE KEY user_product (user_id, product_id)
            )
            `);

    console.log("购物车表创建成功");
    return true;
  } catch (error) {
    console.error("创建购物车表失败：", error.message);
    return false;
  }
}

// 执行迁移
createCartTable()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
