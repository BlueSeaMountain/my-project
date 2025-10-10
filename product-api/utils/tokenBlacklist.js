// 引入 fs 依赖包
const fs = require("fs");
// 引入 path 依赖包
const path = require("path");
// 引入 crypto 依赖包
const crypto = require("crypto");

// 配置项
const CONFIG = {
  // 日志级别: debug, info, warn, error
  LOG_LEVEL: process.env.TOKEN_BLACKLIST_LOG_LEVEL || "info",
  // 清理间隔，默认1小时
  CLEANUP_INTERVAL: parseInt(
    process.env.TOKEN_BLACKLIST_CLEANUP_INTERVAL || 3600000
  ),
  // 黑名单最大条目数
  MAX_BLACKLIST_SIZE: parseInt(process.env.TOKEN_BLACKLIST_MAX_SIZE || 10000),
  // 保存延迟，默认5秒
  SAVE_DELAY: parseInt(process.env.TOKEN_BLACKLIST_SAVE_DELAY || 5000),
  // 是否启用备份
  BACKUP_ENABLED: process.env.TOKEN_BLACKLIST_BACKUP_ENABLED !== "false",
  // 默认过期时间（秒）
  DEFAULT_EXPIRY: parseInt(process.env.TOKEN_BLACKLIST_DEFAULT_EXPIRY || 86400),
};

// 黑名单文件路径
const blacklistFile = path.join(__dirname, "..", "data", "tokenBlacklist.json");

// 内存中的黑名单
let tokenBlacklist = {};

// 文件写入控制
let isWriting = false;
let writeQueue = [];
let lastSaveTime = Date.now();
let saveTimeout = null;

/**
 * 日志工具函数
 * 根据配置的日志级别记录日志
 */
const logger = {
  debug: (message, data) => {
    if (["debug"].includes(CONFIG.LOG_LEVEL)) {
      console.debug(`[TokenBlacklist] ${message}`, data || "");
    }
  },
  info: (message, data) => {
    if (["debug", "info"].includes(CONFIG.LOG_LEVEL)) {
      console.info(`[TokenBlacklist] ${message}`, data || "");
    }
  },
  warn: (message, data) => {
    if (["debug", "info", "warn"].includes(CONFIG.LOG_LEVEL)) {
      console.warn(`[TokenBlacklist] ${message}`, data || "");
    }
  },
  error: (message, error) => {
    if (["debug", "info", "warn", "error"].includes(CONFIG.LOG_LEVEL)) {
      console.error(`[TokenBlacklist] ${message}`, error || "");
    }
  },
};

/**
 * 对令牌进行哈希处理，增加安全性
 * 使用SHA-256算法对令牌进行单向哈希，避免明文存储
 * @param {string} token - 原始令牌
 * @returns {string} 哈希后的令牌
 */
const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

/**
 * 确保目录存在
 * @param {string} filePath - 文件路径
 */
const ensureDirectoryExists = (filePath) => {
  try {
    const dirname = path.dirname(filePath);
    if (fs.existsSync(dirname)) {
      return true;
    }
    fs.mkdirSync(dirname, { recursive: true });
    logger.info(`创建目录成功: ${dirname}`);
    return true;
  } catch (error) {
    logger.error(`创建目录失败: ${path.dirname(filePath)}`, error);
    return false;
  }
};

/**
 * 从文件加载黑名单
 * 增强的错误处理和过期令牌清理
 * @returns {Object} 黑名单对象
 */
const loadBlacklist = () => {
  try {
    if (!ensureDirectoryExists(blacklistFile)) {
      return {};
    }

    if (fs.existsSync(blacklistFile)) {
      const startTime = Date.now();
      const data = fs.readFileSync(blacklistFile, "utf8");

      if (!data || data.trim() === "") {
        logger.warn("黑名单文件为空");
        return {};
      }

      let parsed;
      try {
        parsed = JSON.parse(data);
      } catch (parseError) {
        logger.error("解析黑名单文件失败，文件可能已损坏", parseError);
        // 备份损坏的文件
        const backupFile = `${blacklistFile}.${Date.now()}.bak`;
        fs.copyFileSync(blacklistFile, backupFile);
        logger.info(`已创建损坏文件备份: ${backupFile}`);
        return {};
      }

      // 过滤掉已过期的令牌
      const now = Math.floor(Date.now() / 1000);
      const validTokens = {};
      let expiredCount = 0;

      Object.keys(parsed).forEach((token) => {
        if (parsed[token] > now) {
          validTokens[token] = parsed[token];
        } else {
          expiredCount++;
        }
      });

      const loadTime = Date.now() - startTime;
      logger.info(
        `加载黑名单成功，有效令牌: ${
          Object.keys(validTokens).length
        }, 已过期: ${expiredCount}, 耗时: ${loadTime}ms`
      );

      return validTokens;
    } else {
      logger.info("黑名单文件不存在，将创建新文件");
      return {};
    }
  } catch (error) {
    logger.error("加载令牌黑名单失败", error);
    return {};
  }
};

/**
 * 保存黑名单到文件
 * 增强的并发控制和错误处理
 * @param {Object} blacklist - 黑名单对象
 */
const saveBlacklist = (blacklist) => {
  // 如果已经在写入，加入队列
  if (isWriting) {
    writeQueue.push(blacklist);
    logger.debug("文件正在写入中，已加入队列");
    return;
  }

  // 设置写入锁
  isWriting = true;
  lastSaveTime = Date.now();

  try {
    if (!ensureDirectoryExists(blacklistFile)) {
      isWriting = false;
      return;
    }

    // 检查黑名单大小
    const tokenCount = Object.keys(blacklist).length;
    if (tokenCount > CONFIG.MAX_BLACKLIST_SIZE) {
      logger.warn(
        `黑名单大小超过限制: ${tokenCount}/${CONFIG.MAX_BLACKLIST_SIZE}`
      );
      // 可以在这里实现清理策略，例如删除最早过期的令牌
    }

    // 写入文件
    const jsonData = JSON.stringify(blacklist);
    fs.writeFile(blacklistFile, jsonData, "utf8", (err) => {
      if (err) {
        logger.error("保存令牌黑名单失败", err);
      } else {
        logger.debug(
          `保存黑名单成功，共 ${Object.keys(blacklist).length} 个令牌`
        );
      }

      // 释放写入锁
      isWriting = false;

      // 处理队列中的下一个写入请求
      if (writeQueue.length > 0) {
        const nextBlacklist = writeQueue.pop();
        writeQueue = []; // 清空队列，只处理最新的状态
        saveBlacklist(nextBlacklist);
      }
    });
  } catch (error) {
    logger.error("保存令牌黑名单失败", error);
    isWriting = false;
  }
};

/**
 * 清理过期的令牌
 * 定期执行以移除已过期的令牌，减少内存占用和文件大小
 */
const cleanExpiredTokens = () => {
  const startTime = Date.now();
  const now = Math.floor(startTime / 1000);
  let expiredCount = 0;

  // 清理内存中的过期令牌
  Object.keys(tokenBlacklist).forEach((token) => {
    if (tokenBlacklist[token] < now) {
      delete tokenBlacklist[token];
      expiredCount++;
    }
  });

  // 如果有令牌被清理，则保存更新后的黑名单
  if (expiredCount > 0) {
    logger.info(
      `清理了 ${expiredCount} 个过期令牌，耗时: ${Date.now() - startTime}ms`
    );
    saveBlacklist(tokenBlacklist);
  } else {
    logger.debug("没有发现过期令牌");
  }

  // 返回清理的令牌数量，用于测试和监控
  return expiredCount;
};

/**
 * 初始化黑名单
 * 加载黑名单数据并设置定期清理任务
 */
const init = () => {
  // 从文件加载黑名单
  tokenBlacklist = loadBlacklist();

  // 设置定期清理过期令牌的任务
  setInterval(() => {
    cleanExpiredTokens();
  }, CONFIG.CLEANUP_INTERVAL);

  // 如果启用了备份，设置定期备份
  if (CONFIG.BACKUP_ENABLED) {
    setInterval(() => {
      backupBlacklist();
    }, CONFIG.CLEANUP_INTERVAL * 24); // 每天备份一次
  }

  logger.info("令牌黑名单系统初始化完成");
};

/**
 * 创建黑名单备份
 */
const backupBlacklist = () => {
  try {
    if (fs.existsSync(blacklistFile)) {
      const backupFile = `${blacklistFile}.${new Date()
        .toISOString()
        .replace(/:/g, "-")}.bak`;
      fs.copyFileSync(blacklistFile, backupFile);
      logger.info(`已创建黑名单备份: ${backupFile}`);
    }
  } catch (error) {
    logger.error("创建黑名单备份失败", error);
  }
};

/**
 * 添加令牌到黑名单
 * @param {string} token - 要加入黑名单的令牌
 * @param {number} expiresIn - 令牌过期时间（秒），用于自动清理黑名单
 */
exports.addToBlacklist = (token, expiresIn = CONFIG.DEFAULT_EXPIRY) => {
  try {
    // 对令牌进行哈希处理
    const hashedToken = hashToken(token);

    // 计算过期时间戳
    const expiryTime = Math.floor(Date.now() / 1000) + expiresIn;

    // 添加到内存黑名单
    tokenBlacklist[hashedToken] = expiryTime;

    // 使用延迟保存策略，避免频繁写入
    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }

    // 如果距离上次保存时间超过阈值，立即保存
    if (Date.now() - lastSaveTime > CONFIG.SAVE_DELAY) {
      saveBlacklist(tokenBlacklist);
    } else {
      // 否则延迟保存
      saveTimeout = setTimeout(() => {
        saveBlacklist(tokenBlacklist);
      }, CONFIG.SAVE_DELAY);
    }

    // 设置定时器，在令牌过期后从内存黑名单中移除
    setTimeout(() => {
      delete tokenBlacklist[hashedToken];
    }, expiresIn * 1000);

    logger.debug(
      `令牌已添加到黑名单，过期时间: ${new Date(
        expiryTime * 1000
      ).toISOString()}`
    );
    return true;
  } catch (error) {
    logger.error("添加令牌到黑名单失败", error);
    return false;
  }
};

/**
 * 检查令牌是否在黑名单中
 * @param {string} token - 要检查的令牌
 * @returns {boolean} 如果令牌在黑名单中且未过期返回true，否则返回false
 */
exports.isBlacklisted = (token) => {
  try {
    // 对令牌进行哈希处理
    const hashedToken = hashToken(token);
    const now = Math.floor(Date.now() / 1000);

    // 如果令牌不在黑名单中，返回false
    if (!tokenBlacklist[hashedToken]) {
      return false;
    }

    // 如果令牌已过期，从黑名单中移除并返回false
    if (tokenBlacklist[hashedToken] < now) {
      delete tokenBlacklist[hashedToken];

      // 使用延迟保存策略
      if (saveTimeout) {
        clearTimeout(saveTimeout);
      }

      saveTimeout = setTimeout(() => {
        saveBlacklist(tokenBlacklist);
      }, CONFIG.SAVE_DELAY);

      return false;
    }

    // 令牌在黑名单中且未过期
    logger.debug(
      `令牌在黑名单中，将在 ${new Date(
        tokenBlacklist[hashedToken] * 1000
      ).toISOString()} 过期`
    );
    return true;
  } catch (error) {
    logger.error("检查令牌黑名单状态失败", error);
    // 出错时，为安全起见，默认返回false（不阻止请求）
    return false;
  }
};

// 初始化黑名单
init();
