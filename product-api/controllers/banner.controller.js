//引入轮播图数据模型
const Banner = require('../models/banner.model')
//引入异步处理器
const { asyncHandler } = require('../middlewares/error.middleware')
//引入成功、失败和分页响应
const { success, error, paginate } = require('../utils/response')
//引入 HTTP 错误处理依赖
const createError = require('http-errors')

/**
 * 创建轮播图
 * @route POST /api/banners
 * @access 仅限管理员和超级管理员
 */
exports.createBanner = asyncHandler(async (req, res) => {
    //获取请求数据
    const bannerData = req.body
    const userId = req.user.id

    //验证必填字段
    if(!bannerData.title || !bannerData.image_url) {
        throw createError(400, '标题和图片 URL 为必填项')
    }

    //创建轮播图
    const banner = await Banner.create(bannerData, userId)

    //返回成功响应
    return success(res, 201, '创建轮播图成功', banner)
})

/**
 * 获取所有轮播图（管理员接口，包含所有状态）
 * @route GET /api/banners/admin
 * @access 仅限管理员和超级管理员
 */
exports.getAllBanners = asyncHandler(async (req, res) => {
    //解析请求参数
    const limit = parseInt(req.query.limit) || 10
    const page = parseInt(req.query.page) || 1
    const offset = (page - 1) * limit
    const status = req.query.status
    const sortBy = req.query.sortBy || 'sort_order'
    const order = req.query.order || 'ASC'

    //查询轮播图列表
    const banners = await Banner.findAll({
        limit,
        offset,
        status,
        sortBy,
        order
    })

    //返回分页响应
    return paginate(res, banners)
})

/**
 * 根据 ID 获取轮播图
 * @route GET /api/banners/:id
 * @access 仅限管理员和超级管理员
 */
exports.getBannerById = asyncHandler(async (req, res) => {
    //解析请求参数
    const id = parseInt(req.params.id)

    //验证 ID
    if(isNaN(id)) {
        throw createError(400, '无效的轮播图 ID')
    }

    //查询轮播图
    const banner = await Banner.findById(id)

    //检查轮播图是否存在
    if(!banner) {
        throw createError(404, '轮播图不存在')
    }

    //返回成功响应
    return success(res, 200, '获取轮播图成功', banner)
})

/**
 * 获取活跃的轮播图（公开接口，仅包含活跃状态且在展示时间范围内的轮播图）
 *@route GET /api/banners
 * @access 公开
 */
exports.getActiveBanners = asyncHandler(async (req, res) => {
    //获取活跃轮播图
    const banners = await Banner.getActiveBanners()

    //返回成功响应
    return success(res, 200, '获取轮播图成功', banners)
})

/**
 * 更新轮播图
 * @route PUT /api/banners/:id
 * @access 仅限管理员和超级管理员
 */
exports.updateBanner = asyncHandler(async (req, res) => {
    //解析请求参数
    const id = parseInt(req.params.id)
    const bannerData = req.body

    //验证 ID
    if(isNaN(id)) {
        throw createError(400, '无效的轮播图 ID')
    }

    //检查轮播图是否存在
    const existingBanner = await Banner.findById(id)
    if(!existingBanner) {
        throw createError(404, '轮播图不存在')
    }

    //更新轮播图
    const updated = await Banner.update(id, bannerData)

    if(!updated) {
        throw createError(400, '更新失败，请检查提供的数据')
    }

    //获取更新后的轮播图
    const updatedBanner = await Banner.findById(id)

    //返回成功的响应
    return success(res, 200, '轮播图更新成功', updatedBanner)
})

/**
 * 删除轮播图
 * @route DELETE /api/banners/:id
 * @access 仅限管理员和超级管理员
 */
exports.deleteBanner = asyncHandler(async (req,res) => {
    //解析请求参数
    const id = parseInt(req.params.id)

    //验证 ID
    if(isNaN(id)) {
        throw createError(400, '无效的轮播图 ID')
    }

    //检查轮播图是否存在
    const existingBanner = await Banner.findById(id)
    if(!existingBanner) {
        throw createError(404, '轮播图不存在')
    }

    //删除轮播图
    await Banner.delete(id)

    //返回成功响应
    return success(res, 200, '删除轮播图成功')
})