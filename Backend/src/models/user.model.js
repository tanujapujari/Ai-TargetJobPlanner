const pool = require("../config/database")

const createUser = async ({
    username, email, password
}) => {
    const result = await pool.query(
        `INSERT INTO users(username, email, password)
        VALUES($1, $2, $3)
        RETURNING *`,
        [username, email, password]
    )
    return result.rows[0]
}

const findByEmail = async (email) => {
    const result = await pool.query(
        `SELECT * FROM users WHERE email=$1`,
        [email]
    )
    return result.rows[0]
}

const findByEmailOrUsername = async (email, username) => {
    const result = await pool.query(
        `SELECT * FROM users 
     WHERE email = $1 OR username = $2`,
        [email, username]
    )

    return result.rows[0]
}

async function findById(id) {
    const result = await pool.query(
        `SELECT id, username, email FROM users WHERE id = $1`,
        [id]
    )

    return result.rows[0]
}
module.exports = {
    createUser,
    findByEmail,
    findByEmailOrUsername, findById
}