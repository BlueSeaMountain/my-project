module.exports = {
    apps: [{
        // 项目名称
        name: 'product-api',
        // 服务器入口
        script: 'server.js',
        // 服务器速率
        instances: 'max',
        // 自动挂载到服务器
        autorestart: true,
        // 服务器监控
        watch: false,
        // 服务器重启占用最大内存
        max_memory_restart: '1G',
        // 服务器环境
        env: {
            NODE_ENV: 'development'
        },
        // 专门指定的服务器生产环境
        env_production: {
            NODE_ENV: 'production',
            PORT: 3000
        }
    }]
}