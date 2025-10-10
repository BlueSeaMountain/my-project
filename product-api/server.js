// 引入应用实例
const app = require('./app')
// 引入应用配置
const appConfig = require('./config/app.config')
// 引入数据库测试
const {
    testConnection
} = require('./utils/db')

// 启动函数
async function startServer() {
    try {
        // 测试数据库连接
        const dbConnected = await testConnection();
        if (!dbConnected) {
            console.error('无法连接到数据库，服务器启动失败');
            process.exit(1);
        }

        // 启动服务器
        const PORT = appConfig.port;
        app.listen(PORT, () => {
            console.log(`服务器运行在端口 ${PORT}，环境: ${appConfig.env}`);
            console.log(`API地址: http://localhost:${PORT}/api/products`);
        });
    } catch (error) {
        console.error('服务器启动失败:', error);
        process.exit(1);
    }
}

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
    console.error('未捕获的异常:', error);
    process.exit(1);
});

// 处理未处理的Promise拒绝
process.on('unhandledRejection', (reason, promise) => {
    console.error('未处理的Promise拒绝:', reason);
});

// 启动服务器
startServer();