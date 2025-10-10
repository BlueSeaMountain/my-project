//引入数据库连接池
const {
    user
} = require('../config/db.config');
const {
    pool
} = require('../utils/db')

//创建轮播图类
class Banner {
    /**
     * 创建轮播图
     * @param {Object} bannerData - 轮播图数据
     * @param {number} userId - 创建者 ID
     * @returns {Promise<Object>} 创建的轮播图
     */
    static async create(bannerData, userId) {
        try {
            const {
                title,
                image_url,
                link_url,
                sort_order,
                status,
                start_time,
                end_time,
            } = bannerData;

            //处理日期时间格式，移除 ISO 格式中的 'Z' 后缀并转换为 MySQL 兼容格式
            const formatDateTime = (dateTimeStr) => {
                if (!dateTimeStr) return null
                //移除 ISO 格式中的 'Z' 后缀并转换为 MySQL 兼容格式，YYYY-MM-DD HH:mm:ss
                return dateTimeStr.replace('Z', '').replace('T', ' ').substring(0, 19)
            }

            //执行插入操作
            const [result] = await pool.query(`INSERT INTO banners (
                title, image_url, link_url, sort_order, status, start_time, end_time, created_by
                ) VALUES( ? , ? , ? , ? , ? , ? , ? , ? )`,
                [title,
                    image_url,
                    link_url || null,
                    sort_order || 0,
                    status || 'active',
                    formatDateTime(start_time),
                    formatDateTime(end_time),
                    userId
                ])

            //返回创建的轮播图数据
            return {
                id: result.insertId,
                ...bannerData,
                created_by: userId,
                created_at: new Date()
            }
        } catch (error) {
            console.error('创建轮播图失败：', error.message)
            throw error
        }
    }

    /**
     * 获取所有轮播图
     * @param {Object} options - 查询选项
     * @param {number} options.limit - 每页数量
     * @param {number} options.offset - 偏移量
     * @param {string} options.status - 状态过滤
     * @param {string} options.sortBy - 排序字段
     * @param {string} options.order - 排序方式
     * @returns {Promise<Object>} 轮播图列表和分页信息
     */
    static async findAll(options = {}) {
        try {
            const {
                limit = 10,
                    offset = 0,
                    status,
                    sortBy = 'sort_order',
                    order = 'ASC'
            } = options

            //验证排序字段，防止 SQL 注入
            const validColumns = [
                "id",
                "title",
                "sort_order",
                "status",
                "created_at",
                "updated_at"
            ]
            const column = validColumns.includes(sortBy) ? sortBy : "sort_order"
            const direction = order.toUpperCase() === "DESC" ? "DESC" : "ASC"

            //构建查询条件
            let conditions = []
            let params = []

            //添加状态过滤
            if (status) {
                conditions.push("status = ?")
                params.push(status)
            }

            //构建 WHERE 子句
            const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

            //查询轮播图总数
            const [countResult] = await pool.query(
                `SELECT COUNT(*) as total FROM banners ${whereClause}`,
                params
            )
            const total = countResult[0].total

            //查询轮播图列表
            const [rows] = await pool.query(
                `SELECT b.*, u.username as creator_name FROM banners b LEFT JOIN users u ON b.created_by = u.id ${whereClause} ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`,
                [...params, limit, offset]
            )

            return {
                total,
                rows,
                limit,
                offset
            }
        } catch (error) {
            console.error('查询轮播图列表失败：', error.message)
            throw error
        }
    }

    /**
     * 根据 ID 获取轮播图
     * @param {number} id - 轮播图 ID
     * @returns {Promise<Object|null>} - 轮播图对象或者 null
     */
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT b.*, u.username as creator_name FROM banners b LEFT JOIN users u ON b.created_by = u.id WHERE b.id = ?`,
                [id]
            )
            return rows.length ? rows[0] : null
        } catch (error) {
            console.error(`查询轮播图 ID= ${id} 失败：`, error.message)
            throw error
        }
    }

    /**
     * 获取活跃的轮播图列表（用于前端展示）
     * @returns {Promise<Array>} 轮播图列表
     */
    static async getActiveBanners() {
        try {
            //先查询所有轮播图，检查是否有数据
            const [allRows] = await pool.query('SELECT * FROM banners')
            console.log("数据库中所以轮播图数量：", allRows.length)
            if (allRows.length > 0) {
                console.log("实例轮播图数据：", JSON.stringify(allRows[0], null, 2))
            }

            //直接返回所有活跃的轮播图，不用进行时间过滤
            const [rows] = await pool.query(`SELECT * FROM banners WHERE status = 'active' ORDER BY sort_order ASC`)

            console.log("符合条件的轮播图数量：", rows.length)
            return rows
        } catch (error) {
            console.error('获取活跃轮播图失败：', error.message)
            throw error
        }
    }

    /**
     * 更新轮播图
     * @param {number} id - 轮播图 ID
     * @param {Object} bannerData - 轮播图数据
     * @returns {Promise<boolean>} 是否更新成功
     */
    static async update(id, bannerData) {
        try {
            //处理日期时间格式，移除 ISO 格式中的 'Z' 后缀并转换成 MySQL 兼容格式
            const formatDateTime = (dateTimeStr) => {
                if (!dateTimeStr) return null
                //移除 ISO 格式中的 'Z' 后缀并转换为 MySQL 兼容格式，YYYY-MM-DD HH:mm:ss
                return dateTimeStr.replace('Z', '').replace('T', ' ').substring(0, 19)
            }

            //处理日期时间字段
            if (bannerData.start_time) {
                bannerData.start_time = formatDateTime(bannerData.start_time)
            }
            if (bannerData.end_time) {
                bannerData.end_time = formatDateTime(bannerData.end_time)
            }

            //构建更新字段和值
            const updateFields = []
            const updateValues = []

            //遍历可更新的字段
            const updatableFields = [
                "title",
                "image_url",
                "link_url",
                "sort_order",
                "status",
                "start_time",
                "end_time"
            ]

            for (const field of updatableFields) {
                if (bannerData[field] !== undefined) {
                    updateFields.push(`${field} = ?`)
                    updateValues.push(bannerData[field])
                }
            }

            //如果没有要更新的字段，直接返回
            if (updateFields.length === 0) {
                return false
            }

            //添加 ID 到数组值的最后
            updateValues.push(id)

            //执行更新
            const [result] = await pool.query(`UPDATE banners SET ${updateFields.join(', ')} WHERE id = ?`, updateValues)

            return result.affectedRows > 0
        } catch (error) {
            console.error(`更新轮播图 ID = ${id} 失败：`, error.message)
            throw error
        }
    }

    /**
     * 删除轮播图
     * @param {number} id - 轮播图 ID
     * @returns {Promise<boolean>} 是否删除成功
     */
    static async delete(id) {
        try {
            const [result] = await pool.query('DELETE FROM banners WHERE id = ?', [id])
            return result.affectedRows > 0
        } catch (error) {
            console.error(`删除轮播图 ID = ${id} 失败：`, error.message)
            throw error
        }
    }
}

module.exports = Banner