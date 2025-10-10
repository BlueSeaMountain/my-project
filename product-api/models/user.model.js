// 引入数据库连接池
const {
    pool
} = require('../utils/db')
// 引入 bcryptjs 依赖包
const bcrypt = require('bcryptjs')

// 定义用户类
class User {
    /**
     * 创建新用户
     * @param {Object} userData - 用户数据
     * @param {string} userData.username - 用户名
     * @param {string} userData.email - 邮箱
     * @param {string} userData.password - 密码
     * @param {string} userData.role - 角色
     * @returns {Promise<Object>} 创建的用户对象
     */
    static async create(userData) {
        try {
            // 加密密码
            const salt = await bcrypt.genSalt(10)
            const hashedPassword = await bcrypt.hash(userData.password, salt)

            // 插入用户数据
            const [result] = await pool.query('INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)', [userData.username, userData.email, hashedPassword, userData.role || 'user'])

            // 返回创建的用户（不包含密码）
            return {
                id: result.insertId,
                username: userData.username,
                email: userData.email,
                role: userData.role || 'user'
            }
        } catch (error) {
            console.error('创建用户失败：', error.message)
            throw error
        }
    }

    /**
     * 根据用户名查找用户
     * @param {string} username - 用户名
     * @returns {Promise<Object|null>} 用户对象或 null
     */
    static async findByUsername(username) {
        try {
            // 根据用户查找用户
            const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username])

            // 返回查找结果
            return rows.length ? rows[0] : null
        } catch (error) {
            console.error('查询用户失败：', error.message)
            throw error
        }
    }

    /**
     * 根据 ID 查找用户
     * @param {number} id - 用户 ID
     * @returns {Promise<Object>|null} 用户对象或null
     */
    static async findById(id) {
        try {
            // 根据 ID 查找用户
            const [rows] = await pool.query('SELECT id, username, email, role, created_at, updated_at FROM users WHERE id = ?', [id])

            // 返回查找结果
            return rows.length ? rows[0] : null
        } catch (error) {
            console.error('查询用户失败：', error.message)
            throw error
        }
    }

    /**
     * 获取所有用户
     * @param {number} limit - 限制返回的用户数量
     * @param {number} offset - 偏移量，用于分页
     * @returns {Promise<Array>} 用户列表
     */
    static async findAll(limit = 10, offset = 0) {
        try {
            const [rows] = await pool.query('SELECT id, username, email, role, created_at, updated_at FROM users LIMIT ? OFFSET ?', [limit, offset])
            return rows
        } catch (error) {
            console.error('获取用户列表失败：', error.message)
            throw error
        }
    }

    /**
     * 获取用户总数
     * @returns {Promise<number>} 用户总数
     */
    static async count() {
        try {
            const [rows] = await pool.query('SELECT COUNT(*) as count FROM users')
            return rows[0].count
        } catch (error) {
            console.error('获取用户总数失败：', error.message)
            throw error
        }
    }

    /**
     * 更新用户基本信息
     * @param {number} id - 用户 ID
     * @param {Object} userData - 要更新的用户数据
     * @returns {Promise<Object>} 更新后的用户对象
     */
    static async update(id, userData) {
        try {
            // 构建更新字段和值
            const updateFields = []
            const updateValues = []

            // 只更新提供的字段
            if(userData.username) {
                updateFields.push('username = ?')
                updateValues.push(userData.username)
            }

            if(userData.email) {
                updateFields.push('email = ?')
                updateValues.push(userData.email)
            }

            // 添加对 role 字段的处理
            if(userData.role) {
                updateFields.push('role = ?')
                updateValues.push(userData.role)
            }

            // 如何没有要更新的字段，直接返回
            if(updateFields.length === 0) {
                return await this.findById(id)
            }

            // 添加更新时间
            updateFields.push('updated_at = NOW()')

            // 添加 ID 到值数据的最后
            updateValues.push(id)

            // 执行更新
            await pool.query(`UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`, updateValues)

            // 返回更新后的用户
            return await this.findById(id)
        } catch (error) {
            console.error('更新用户失败：', error.message)
            throw error
        }
    }

    /**
     * 更新用户密码
     * @param {number} id - 用户 ID
     * @param {string} newPassword - 新密码
     * @returns {Promise<boolean>} 是否更新成功
     */
    static async updatePassword(id, newPassword) {
        try {
            // 加密新密码
            const salt = await bcrypt.genSalt(10)
            const hashedPassword = await bcrypt.hash(newPassword, salt)

            // 更新密码
            await pool.query('UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?', [hashedPassword, id])

            // 返回更新结果
            return true
        } catch (error) {
            console.error('更新密码失败：', error.message)
            throw error
        }
    }

    /**
     * 删除用户
     * @param {number} id - 要删除的用户ID
     * @returns {Promise<boolean>} 是否删除成功
     */
    static async delete(id) {
        try {
            // 检查用户是否存在
            const user = await this.findById(id)
            if(!user) {
                return false
            }

            // 执行删除操作
            const [result] = await pool.query('DELETE FROM users WHERE id = ?', [id])

            // 返回删除结果
            return result.affectedRows > 0
        } catch (error) {
            console.error('删除用户失败：', error.message)
            throw error
        }
    }

    /**
     * 验证用户密码
     * @param {string} password - 明文密码
     * @param {string} hashedPassword - 加密后的密码
     * @returns {Promise<boolean>} 密码是否匹配
     */
    static async verifyPassword(password, hashedPassword) {
        return await bcrypt.compare(password, hashedPassword)
    }

    /**
     * 检查用户名是否已存在（排除当前用户）
     * @param {string} username - 用户名
     * @param {number} excludeId - 要排除的用户 ID
     * @returns {Promise<boolean>} 是否存在
     */
    static async isUsernameTaken(username, excludeId) {
        try {
            const [rows] = await pool.query('SELECT id FROM users WHERE username = ? AND id != ?', [username, excludeId])
            return rows.length > 0
        } catch (error) {
            console.error('检查用户名失败：', error.message)
            throw error
        }
    }
}

// 导出用户类
module.exports = User