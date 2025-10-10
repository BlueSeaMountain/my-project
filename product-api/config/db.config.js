// 导入 dotenv 以使用环境变量
require('dotenv').config()

// 数据库配置对象
module.exports = {
    // 数据库连接信息
    // 数据库域名
    host: process.env.DB_HOST || 'localhost',
    // 数据库用户名
    user: process.env.DB_USER || 'root',
    // 数据库密码
    password: process.env.DB_PASSWORD || '',
    // 数据库名称
    database: process.env.DB_NAME || 'product_db2',

    // 连接池配置
    pool: {
        // 最小连接数
        min: 0,
        // 最大连接数
        max: 10,
        // 连接超时时间（毫秒）
        acquire: 30000,
        // 空闲连接超时时间（毫秒）
        idle: 10000
    },

    // MySQL 高级配置
    // 连接池满时是否等待
    waitForConnections: true,
    // 连接池大小
    connectionLimit: 10,
    // 队列限制（0表示无限制）
    queueLimit: 0,
    // 保持连接活跃
    enableKeepAlive: true,
    // 保持连接活跃的初始延迟
    keepAliveInitialDelay: 0
}