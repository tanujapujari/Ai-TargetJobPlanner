const pool = require("../config/database")

async function addTokenToBlacklist(token) {
    const result = await pool.query(
        `INSERT INTO blacklist_tokens(token)
        VALUES($1)
        RETURNING *`,
        [token]
    )
    return result.rows[0]
}

async function isTokenBlacklisted(token) {
    const result = await pool.query(
        `SELECT * FROM blacklist_tokens WHERE token=$1`,
        [token]
    )
    return result.rows[0]
}

module.exports = {
    addTokenToBlacklist,
    isTokenBlacklisted
}