// 导入模块
var express = require('express')
var routes = require('./routes/index.js')
var session = require('express-session')
var cookieParser = require('cookie-parser')

// 创建 express 服务对象
var app = module.exports = express.createServer()

// 基于 app 进行配置
app.configure(function () {
    // 配置页面模板
    app.set('views', __dirname + '/views')
    // 配置页面的模板引擎
    app.set('view engine', 'ejs')
    // 配置 express 服务
    app.use(express.bodyParser())
    app.use(express.methodOverride())
    //配置 cookie
    app.use(cookieParser())
    //配置 session
    app.use(session({
        secret: 'togogo-feiv-tool',
        resave: false,
        saveUninitialized: true,
        cookie: {
            maxAge: 3600000
        }
    }))
    //  配置 express 路由自动解析
    app.use(express.router(routes))
    // 配置公共静态资源路径
    app.use(express.static(__dirname + '/public'))
})

// 针对开发环境对 app 进行配置
app.configure('development', function () {
    // 配置开发环境的错误处理
    app.use(express.errorHandler({
        dumpExceptions: true,
        showStack: true
    }))
})

// 针对生产环境对 app 进行配置
app.configure('production', function () {
    // 配置生产环境的错误处理
    app.use(express.errorHandler())
})

// 监听端口
app.listen(3000)
console.log('Express server listening on port %d in %s mode', app.address().port, app.settings.env)