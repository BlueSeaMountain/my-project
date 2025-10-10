//引入数据库连接池
const {
    pool
} = require('../utils/db');

async function createBannerTable() {
    try {
        //创建轮播图表
        await pool.query(`
            CREATE TABLE IF NOT EXISTS banners (
            id INT PRIMARY KEY AUTO_INCREMENT,
            title VARCHAR(100) NOT NULL COMMENT '轮播图标题',
            image_url VARCHAR(255) NOT NULL COMMENT '图片URL',
            link_url VARCHAR(255) COMMENT '点击跳转链接',
            sort_order INT NOT NULL DEFAULT 0 COMMENT '排序顺序，数字越小越靠前',
            status ENUM('active', 'inactive') NOT NULL DEFAULT 'active' COMMENT '状态：激活或未激活',
            start_time DATETIME NULL DEFAULT NULL COMMENT '展示开始时间',
            end_time DATETIME NULL DEFAULT NULL COMMENT '展示结束时间',
            created_by INT COMMENT '创建者 ID',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
            INDEX idx_status (status),
            INDEX idx_sort_order (sort_order)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

        console.log('轮播图表创建成功')
        return true
    } catch (error) {
        console.error('创建轮播图表失败：', error.message)
        return false
    }
}

//执行迁移
createBannerTable()
    .then(() => {
        console.log('轮播图表创建成功')
        process.exit(0)
    })
    .catch((err) => {
        console.error('轮播图表创建失败：', err)
        process.exit(1)
    })