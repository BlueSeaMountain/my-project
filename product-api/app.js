// 引入 express 框架依赖包
const express = require('express')
// 引入 cors 依赖包
const cors = require('cors')
// 引入 helmet 依赖包
const helmet = require('helmet')
// 引入 morgan 依赖包
const morgan = require('morgan')
// 引入应用配置
const appConfig = require('./config/app.config')
// 引入全局请求限制中间件
const {
    globalLimiter
} = require('./middlewares/rate-limit.middleware')
// 引入错误处理中间件
const {
    notFoundHandler,
    errorHandler
} = require('./middlewares/error.middleware')
// 引入商品路由
const productRoutes = require('./routes/product.routes')
// 引入认证路由
const authRoutes = require('./routes/auth.routes')
// 引入购物车路由
const cartRoutes = require('./routes/cart.routes')
// 引入订单路由
const orderRoutes = require('./routes/order.routes')
//引入轮播图路由
const bannerRoutes = require('./routes/banner.routes')

// 初始化Express应用
const app = express();

// 日志中间件
app.use(morgan(appConfig.env === 'development' ? 'dev' : 'combined'));

// 安全中间件
app.use(helmet());

// 跨域中间件
app.use(cors({
    origin: (origin, callback) => {
        // 允许没有来源的请求（如移动应用）
        if (!origin) return callback(null, true);

        // 检查来源是否在允许列表中
        const allowedOrigins = appConfig.allowedOrigins;
        if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('不允许的跨域请求'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400 // 预检请求缓存24小时
}));

// 请求体解析中间件
app.use(express.json({
    limit: '10kb'
}));
app.use(express.urlencoded({
    extended: true,
    limit: '10kb'
}));

// 全局请求限制中间件
app.use(globalLimiter);

// 健康检查路由
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        timestamp: new Date().toISOString()
    });
});

// API路由
app.use('/api/auth', authRoutes)
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/banners', bannerRoutes)

// 404处理中间件
app.use(notFoundHandler);

// 错误处理中间件
app.use(errorHandler);

module.exports = app;