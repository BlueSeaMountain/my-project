// 引入商品数据模型
const Product = require('../models/product.model');
// 引入异步处理器
const {
    asyncHandler
} = require('../middlewares/error.middleware');
// 引入响应工具
const {
    success,
    error,
    paginate
} = require('../utils/response');
// 引入 HTTP 错误处理依赖
const createError = require('http-errors');

/**
 * 获取所有商品
 * @route GET /api/products
 */
exports.getAllProducts = asyncHandler(async (req, res) => {
    // 解析查询参数
    const limit = parseInt(req.query.limit) || 10;
    const page = parseInt(req.query.page) || 1;
    const offset = (page - 1) * limit;
    const sortBy = req.query.sortBy || 'created_at';
    const order = req.query.order || 'DESC';

    // 获取商品列表
    const products = await Product.findAll(limit, offset, sortBy, order);

    // 返回分页响应
    return paginate(res, products);
});

/**
 * 获取单个商品
 * @route GET /api/products/:id
 */
exports.getProductById = asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id);

    // 验证ID
    if (isNaN(id)) {
        throw createError(400, '无效的商品ID');
    }

    // 获取商品
    const product = await Product.findById(id);

    // 检查商品是否存在
    if (!product) {
        throw createError(404, '商品不存在');
    }

    // 返回成功响应
    return success(res, 200, '获取商品成功', product);
});

/**
 * 搜索商品
 * @route GET /api/products/search
 */
exports.searchProducts = asyncHandler(async (req, res) => {
    const {
        keyword
    } = req.query;
    const limit = parseInt(req.query.limit) || 10;
    const page = parseInt(req.query.page) || 1;
    const offset = (page - 1) * limit;

    // 验证关键词
    if (!keyword) {
        throw createError(400, '搜索关键词不能为空');
    }

    // 搜索商品
    const products = await Product.search(keyword, limit, offset);

    // 返回分页响应
    return paginate(res, products, 200, '搜索商品成功');
});

/**
 * 获取所有商品分类
 * @route GET /api/products/categories
 */
exports.getAllCategories = asyncHandler(async (req, res) => {
    // 获取所有分类
    const categories = await Product.getAllCategories()

    // 返回成功响应
    return success(res, 200, '获取商品分类成功', categories)
})

/**
 * 按分类获取商品
 * @route GET /api/products/category/:category
 */
exports.getProductsByCategory = asyncHandler(async (req, res) => {
    const {
        category
    } = req.params;
    const limit = parseInt(req.query.limit) || 10;
    const page = parseInt(req.query.page) || 1;
    const offset = (page - 1) * limit;

    // 验证分类
    if (!category) {
        throw createError(400, '分类不能为空');
    }

    // 获取分类商品
    const products = await Product.findByCategory(category, limit, offset);

    // 返回分页响应
    return paginate(res, products, 200, `获取${category}分类商品成功`);
});

/**
 * 创建商品
 * @route POST /api/products
 */
exports.createProduct = asyncHandler(async (req, res) => {
    const {
        name,
        description,
        price,
        stock,
        category,
        image_url
    } = req.body;

    // 验证必填字段
    if (!name || !price) {
        throw createError(400, '商品名称和价格为必填项');
    }

    // 验证价格和库存
    if (isNaN(parseFloat(price)) || parseFloat(price) < 0) {
        throw createError(400, '商品价格必须是非负数');
    }

    if (stock !== undefined && (isNaN(parseInt(stock)) || parseInt(stock) < 0)) {
        throw createError(400, '商品库存必须是非负整数');
    }

    // 创建商品
    const product = await Product.create({
        name,
        description: description || '',
        price: parseFloat(price),
        stock: stock ? parseInt(stock) : 0,
        category: category || null,
        image_url: image_url || null
    });

    // 返回成功响应
    return success(res, 201, '商品创建成功', product);
});

/**
 * 更新商品
 * @route PUT /api/products/:id
 */
exports.updateProduct = asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id);
    const {
        name,
        description,
        price,
        stock,
        category,
        image_url
    } = req.body;

    // 验证ID
    if (isNaN(id)) {
        throw createError(400, '无效的商品ID');
    }

    // 检查商品是否存在
    const existingProduct = await Product.findById(id);
    if (!existingProduct) {
        throw createError(404, '商品不存在');
    }

    // 验证价格和库存
    if (price !== undefined && (isNaN(parseFloat(price)) || parseFloat(price) < 0)) {
        throw createError(400, '商品价格必须是非负数');
    }

    if (stock !== undefined && (isNaN(parseInt(stock)) || parseInt(stock) < 0)) {
        throw createError(400, '商品库存必须是非负整数');
    }

    // 更新商品
    const updatedProduct = {
        name: name || existingProduct.name,
        description: description !== undefined ? description : existingProduct.description,
        price: price !== undefined ? parseFloat(price) : existingProduct.price,
        stock: stock !== undefined ? parseInt(stock) : existingProduct.stock,
        category: category !== undefined ? category : existingProduct.category,
        image_url: image_url !== undefined ? image_url : existingProduct.image_url
    };

    const updateResult = await Product.update(id, updatedProduct);

    // 返回成功响应
    return success(res, 200, '商品更新成功', {
        id,
        ...updatedProduct
    });
});

/**
 * 删除商品
 * @route DELETE /api/products/:id
 */
exports.deleteProduct = asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id);

    // 验证ID
    if (isNaN(id)) {
        throw createError(400, '无效的商品ID');
    }

    // 检查商品是否存在
    const existingProduct = await Product.findById(id);
    if (!existingProduct) {
        throw createError(404, '商品不存在');
    }

    // 删除商品
    await Product.delete(id);

    // 返回成功响应
    return success(res, 200, '商品删除成功');
});