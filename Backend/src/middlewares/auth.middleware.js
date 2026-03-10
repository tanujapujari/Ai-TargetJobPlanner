const jwt = require("jsonwebtoken")
const { isTokenBlacklisted } = require("../models/blacklist.model")
async function authUser(req, res, next) {

    const token = req.cookies?.token

    if (!token) {
        return res.status(401).json({
            message: "Token not provided"
        })
    }

    try {
        const isBlacklisted = await isTokenBlacklisted(token)
        if (isBlacklisted) {
            return res.status(401).json({
                message: "Token is invalid"
            })
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET)

        req.user = decoded
        next()

    } catch (error) {
        return res.status(401).json({
            message: "Invalid token"
        })
    }
}

module.exports = { authUser }