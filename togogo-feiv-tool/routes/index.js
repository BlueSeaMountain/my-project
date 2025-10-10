// 导入模块
var fs = require('fs')

// 保存名称
function saveName(obj) {
    // 存储文件名和 url 到 ajaxapilist 文件
    // 定义一个 json 文件
    var jsonName = './public/jsonfile/ajaxapilist.json'
    // 创建一个读取 json 文件的 Promise 对象
    var read = new Promise(function (resolve, reject) {
        resolve(fs.readFileSync(jsonName))
    })

    // 创建一个写入 json 文件 Promise 对象
    var _write = new Promise(function (resolve, reject) {
        read.then(function (response) {
            var list = JSON.parse(response).dataList
            // 判断如果是删除则不需要这个新数据
            var new_arr = obj.del ? [] : [{
                "name": obj.name,
                "url": obj.url,
                "createTime": obj.createTime || new Date().toLocaleString(),
                "updateTime": obj.updateTime || new Date().toLocaleString(),
                multi: obj.multi || false
            }]
            // 合并 json
            if (list) {
                for (let i = 0; i < list.length; i++) {
                    // 判断传入的 url 是否与 list 中的 url 重复
                    if (obj.url != list[i].url) {
                        new_arr.push(list[i])
                        continue
                    }
                }
            }
            resolve(fs.writeFileSync(jsonName, JSON.stringify({
                "warn": "存放所有的关系表，建议不要手动修改",
                "dataList": new_arr
            })))
        }).catch(function (response) {
            console.log('重置')
            resolve(fs.writeFileSync(jsonName, JSON.stringify({
                "warn": "存放所有的关系表，建议不要手动修改",
                "dataList": [{
                    "name": obj.name,
                    "url": obj.url,
                    "createTime": new Date().toLocaleString(),
                    "updateTime": new Date().toLocaleString()
                }]
            })))
        })
    })
    _write.then(function () {

    }).catch(function () {

    })
}

// 处理多级 url
function urlToName(url) {
    var multi = false
    if (/\//.test(url)) {
        multi = true
    }
    return {
        fileName: url.replace(/\//g, '.'),
        url: url,
        multi: multi
    }
}

//中间件,检查用户是否登录
function checkLogin(req, res, next) {
    //判断如果没有登录，则跳转到登录
    if (!req.session.user) {
        return res.redirect('/login')
    }
    //放行
    next()
}
module.exports = function (app) {
    // 访问登录页
    app.get('/login', function (req, res) {
        // 渲染登录页，传递可能的错误信息（初始为空）
        res.render('login', {
            error: req.query.error
        });
    });

    // 处理登录表单提交（POST请求）,登录校验
    app.post('/login', function (req, res) {
        //取出请求参数中的用户名和密码
        var username = req.body.username
        var password = req.body.password
        try {
            //取出已存在用户信息
            var userData = JSON.parse(fs.readFileSync('./public/jsonfile/users.json'))
            //查找匹配用户信息
            //1、匹配用户名
            var user = userData.users.find(function (item) {
                return item.username === username
            })
            //2、匹配密码
            if (user && (user.password === password)) {
                //保存用户信息到 session
                req.session.user = {
                    username: user.username,
                    role: user.role
                }
                //跳转到首页
                res.redirect('/')
            } else {
                //登录失败
                res.render('login', {
                    error: '用户名或密码错误！'
                })
            }
        } catch (e) {
            res.render('login', {
                error: '登录系统错误！'
            })
        }
    })
    //退出登录
    app.get('/logout', function (req, res) {
        //清除缓存
        req.session.destroy
        //跳转到登录页
        res.redirect('/login')
    })
    // 接口首页
    app.get('/', checkLogin, function (req, res) {
        // 定义一个 json 文件
        var jsonName = './public/jsonfile/ajaxapilist.json'
        // 创建一个读取 json 文件的 Promise 对象
        var read = new Promise(function (resolve, reject) {
            resolve(fs.readFileSync(jsonName))
        })
        read.then(function (response) {
            response = JSON.parse(response)
            if (response.dataList) {
                res.render('index', {
                    haveList: true,
                    list: response.dataList,
                    user: req.session.user
                })
            } else {
                res.render('index', {
                    haveList: false,
                    list: [],
                    user: req.session.user
                })
            }
        }).catch(function (response) {
            res.render('index', {
                haveList: false,
                list: [],
                user: req.session.user
            })
        })
    })
    // 获取一个数据文件（处理多级 url）
    app.get('/togogoAPI/*', function (req, res) {
        // 获取请求数据中的 url 和 接口名称
        var jsonUrl = urlToName(req.params[0])
        var jsonName = './public/jsonfile/' + jsonUrl.fileName + '.json'
        // 创建一个读取 json 文件的 Promise 对象
        var read = new Promise(function (resolve, reject) {
            resolve(fs.readFileSync(jsonName))
        })
        read.then(function (response) {
            // 设置请求头（解决跨域）
            res.header("Access-Control-Allow-Origin", "*")
            res.header('Access-Control-Allow-Methods', "PUT,POST,GET,DELETE,OPTIONS")
            res.header('Access-Control-Allow-Headers', "Content-Type, Content-Length, Authorization, Accept, X-Requested-With")

            // 解析存储的数据
            var storedData = JSON.parse(response)
            // 解析实际接口数据
            var apiData = JSON.parse(storedData.detail)

            // 添加时间信息到返回数据
            apiData.meta = apiData.meta || {}
            apiData.meta.createdAt = storedData.createTime
            apiData.meta.updatedAt = storedData.updateTime

            // 返回包含时间信息的完整数据
            res.json(apiData)
        }).catch(function (response) {
            res.render('noresult')
        })
    })
    // 创建接口页面
    app.get('/create', checkLogin, function (req, res) {
        res.render('create', {
            isEdit: false,
            user: req.session.user
        })
    })
    // 存储 json
    app.post('/save', checkLogin, function (req, res) {
        var urlName = req.body.name.replace(/\s/g, '')
        var jsonUrl = urlToName(req.body.url.replace(/\s/g, ''))
        var jsonString = req.body.data
        var jsonName = './public/jsonfile/' + jsonUrl.fileName + '.json'

        // 解析传入的数据
        var dataObj = JSON.parse(jsonString)

        // 添加或更新时间信息
        var currentTime = new Date().toLocaleString()
        if (!dataObj.createTime) {
            dataObj.createTime = currentTime // 如果是新创建，设置创建时间
        }
        dataObj.updateTime = currentTime // 总是更新修改时间

        // 重新序列化为JSON字符串
        var updatedJsonString = JSON.stringify(dataObj)

        if (urlName && jsonUrl) {
            // 创建一个读取 json 文件的 Promise 对象
            var read = new Promise(function (resolve, reject) {
                resolve(fs.writeFileSync(jsonName, updatedJsonString))
            })
            // 把新的关系表保存到 ajaxapilist
            saveName({
                name: urlName,
                url: jsonUrl.url,
                multi: jsonUrl.multi
            })
            read.then(function (response) {
                res.json({
                    success: true,
                    message: "保存成功"
                })
            }).catch(function (response) {
                res.json({
                    success: false,
                    message: response
                })
            })
        } else {
            // 拦截文件名和 url 为空
            res.json({
                success: false,
                message: "名称或url不能为空"
            })
        }
    })
    // 编辑接口
    app.get('/edit/*', checkLogin, function (req, res) {
        var jsonUrl = urlToName(req.params[0])
        var jsonName = './public/jsonfile/' + jsonUrl.fileName + '.json'
        if (!jsonUrl) {
            // 重定向到首页
            res.redirect('/')
        } else {
            // 创建一个读取 json 文件的 Promise 对象
            var read = new Promise(function (resolve, reject) {
                resolve(fs.readFileSync(jsonName))
            })
            read.then(function (response) {
                var jsonData = JSON.parse(response)
                // 确保有时间字段
                if (!jsonData.createTime) {
                    jsonData.createTime = "无记录"
                }
                if (!jsonData.updateTime) {
                    jsonData.updateTime = "无记录"
                }
                res.render('create', {
                    isEdit: true,
                    stringValueJson: JSON.parse(response),
                    user: req.session.user
                })
            }).catch(function (response) {
                res.render('noresult'), {
                    user: req.session.user
                }
            })
        }
    })
    // 搜索接口
    app.get('/search/:keyword', checkLogin, function (req, res) {
        var keyword = req.params.keyword.replace(/\s/g, '')
        // 定义一个 json 文件
        var jsonName = './public/jsonfile/ajaxapilist.json'
        // 创建一个读取 json 文件的 Promise 对象
        var read = new Promise(function (resolve, reject) {
            resolve(fs.readFileSync(jsonName))
        })
        read.then(function (response) {
            response = JSON.parse(response)
            if (response.dataList) {
                var list = response.dataList
                var new_arr = []
                for (let i = 0; i < list.length; i++) {
                    if (list[i].name.match(keyword) || list[i].url.match(keyword)) {
                        new_arr.push(list[i])
                    }
                }
                if (new_arr.length) {
                    res.render('index', {
                        haveList: true,
                        list: new_arr,
                        user: req.session.user
                    })
                } else {
                    res.render('index', {
                        haveList: false,
                        list: [],
                        user: req.session.user
                    })
                }
            } else {
                res.render('index', {
                    haveList: false,
                    list: [],
                    user: req.session.user
                })
            }
        }).catch(function (response) {
            res.render('index', {
                haveList: false,
                list: [],
                user: req.session.user
            })
        })
    })
    // 检查接口是否重复
    app.get('/repeat', function (req, res) {
        var apiurl = req.query.apiurl.replace(/\s/g, '')
        // 定义一个 json 文件
        var jsonName = './public/jsonfile/ajaxapilist.json'
        // 创建一个读取 json 文件的 Promise 对象
        var read = new Promise(function (resolve, reject) {
            resolve(fs.readFileSync(jsonName))
        })
        read.then(function (response) {
            response = JSON.parse(response)
            if (response.dataList) {
                var list = response.dataList
                for (let i = 0; i < list.length; i++) {
                    // 匹配到重复的
                    if (list[i].url == apiurl) {
                        res.json({
                            repeat: true,
                            success: true
                        })
                        return
                    }
                }
                // 没有重复的
                res.json({
                    repeat: false,
                    success: true
                })
            } else {
                res.json({
                    repeat: false,
                    success: true
                })
            }
        }).catch(function (response) {
            res.json({
                repeat: false,
                success: true
            })
        })
    })
    // 删除接口
    app.post('/delete', checkLogin, function (req, res) {
        var jsonUrl = urlToName(req.body.url.replace(/\s/g, ''))
        // 定义一个 json 文件
        var jsonName = './public/jsonfile/' + jsonUrl.fileName + '.json'
        // 创建一个读取 json 文件的 Promise 对象
        var del = new Promise(function (resolve, reject) {
            resolve(fs.unlinkSync(jsonName))
        })
        saveName({
            name: jsonName,
            url: jsonUrl.url,
            multi: jsonUrl.multi,
            del: true
        })
        del.then(function (response) {
            res.json({
                code: 0,
                success: true
            })
        }).catch(function (e) {
            res.json({
                code: 1,
                success: false,
                info: e
            })
        })
    })
    // 显示全部接口
    app.get('/showAll', function (req, res) {
        var jsonName = './public/jsonfile/ajaxapilist.json';
        var read = new Promise(function (resolve, reject) {
            resolve(fs.readFileSync(jsonName));
        });
        read.then(function (response) {
            response = JSON.parse(response);
            if (response.dataList) {
                res.render('index', {
                    haveList: true,
                    list: response.dataList,
                    user: req.session.user
                });
            } else {
                res.render('index', {
                    haveList: false,
                    list: [],
                    user: req.session.user
                });
            }
        }).catch(function (response) {
            res.render('index', {
                haveList: false,
                list: [],
                user: req.session.user
            });
        });
    });
}