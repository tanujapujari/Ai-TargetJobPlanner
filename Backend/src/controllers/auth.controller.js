const { createUser, findByEmail, findByEmailOrUsername, findById } = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { addTokenToBlacklist } = require("../models/blacklist.model")

/**
 * @name registerUserController 
 * @description Register a new user,expects username,email and password in the request body
 * @access Public
 */
async function registerUserController(req, res) {
    try {
        const { username, email, password } = req.body

        if (!username || !email || !password) {
            return res.status(400).json({
                message: "Please provide username,email,password"
            })
        }

        const isUserAlreadyExists = await findByEmailOrUsername(email, username)

        if (isUserAlreadyExists) {
            return res.status(400).json({
                message: "Account already exists with this email address or username"
            })
        }
        const hash = await bcrypt.hash(password, 10)

        const user = await createUser({
            username, email, password: hash
        })
        const token = jwt.sign({
            id: user.id, username: user.username
        }, process.env.JWT_SECRET, { expiresIn: "1d" }
        )

        res.cookie("token", token, { httpOnly: true, sameSite: "lax" })
        res.status(201).json({
            message: "User registered successfully",
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Server Error"
        })
    }
}

/**
 *  @name loginUserController 
 * @description login a user,expects email and password in the request body
 * @access Public
 */

async function loginUserController(req, res) {
    try {
        const { email, password } = req.body

        const user = await findByEmail(email)

        if (!user) {
            return res.status(400).json({
                message: "Inavlid email or password"
            })
        }

        const isPasswordValid = await bcrypt.compare(password, user.password)

        if (!isPasswordValid) {
            return res.status(400).json({
                message: "Inavlid email or password"
            })
        }
        const token = jwt.sign({
            id: user.id, username: user.username
        }, process.env.JWT_SECRET, { expiresIn: "1d" }
        )

        res.cookie("token", token, { httpOnly: true, sameSite: "lax" })
        res.status(200).json({
            message: "User logged in successfully",
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ messsage: "Server Error" })
    }
}



/**
 *  @name logoutUserController 
 * @description clear token rom user cookie and add the token in blacklist
 * @access Public
 */

async function logoutUserController(req, res) {
    try {
        const token = req.cookies?.token

        if (token) {
            await addTokenToBlacklist(token)
        }

        res.clearCookie("token", { httpOnly: true, sameSite: "lax" })

        res.status(200).json({
            message: "User logged out successfully"
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Server Error" })
    }
}

/**
 *  @name getMeController 
 * @description get the current logged in user detail
 * @access Private
 */


async function getMeController(req, res) {
    try {
        const user = await findById(req.user.id)

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            })
        }

        res.status(200).json({
            message: "User details fetched successfully",
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Server Error"
        })
    }
}
module.exports = {
    registerUserController, loginUserController, logoutUserController,
    getMeController
}