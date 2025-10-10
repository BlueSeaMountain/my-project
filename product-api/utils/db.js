// 引入数据库驱动
const mysql = require('mysql2')
// 引入数据配置对象
const dbConfig = require('../config/db.config')

// 创建连接池
const pool = mysql.createPool({
    // 数据库域名
    host: dbConfig.host,
    // 数据库用户名
    user: dbConfig.user,
    // 数据库密码
    password: dbConfig.password,
    // 数据库名称
    database: dbConfig.database,
    // 连接池满时是否等待
    waitForConnections: dbConfig.waitForConnections,
    // 连接池大小
    connectionLimit: dbConfig.connectionLimit,
    // 队列限制（0表示无限）
    queueLimit: dbConfig.queueLimit,
    // 保持连接活跃
    enableKeepAlive: dbConfig.enableKeepAlive,
    // 保持连接活跃的初始延迟
    keepAliveInitialDelay: dbConfig.keepAliveInitialDelay
})

// 将连接池导出为 promise，以便使用 async/await
const promisePool = pool.promise()

// 测试数据库连接
const testConnection = async () => {
    try {
        const [rows] = await promisePool.query('SELECT 1')
        console.log('数据库连接成功')
        return true
    } catch (error) {
        console.log('数据库连接失败：', error.message)
        return false
    }
}

// 导出连接池和测试函数
module.exports = {
    pool: promisePool,
    testConnection
}