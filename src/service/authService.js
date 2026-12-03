const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/auth');

const createServiceError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const registerUser = async ({ full_name, email, password }) => {
    const hashedPassword = await bcrypt.hash(password, 12);

    try {
        const result = await pool.query(
            `INSERT INTO users (full_name, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, full_name, email, role, is_active, created_at`,
            [
                full_name.trim(),
                email.trim().toLowerCase(),
                hashedPassword
            ]
        );

        return result.rows[0];
    } catch (error) {
        if (error.code === '23505') {
            throw createServiceError('Email already registered', 409);
        }

        throw error;
    }
};

const loginUser = async ({ email, password }) => {
    const result = await pool.query(
        `SELECT id, full_name, email, password_hash, role, is_active
         FROM users
         WHERE LOWER(email) = LOWER($1)`,
        [email.trim().toLowerCase()]
    );

    const user = result.rows[0];

    if (!user || !user.is_active) {
        throw createServiceError('Invalid email or password', 401);
    }

    const passwordMatch = await bcrypt.compare(
        password,
        user.password_hash
    );

    if (!passwordMatch) {
        throw createServiceError('Invalid email or password', 401);
    }

    const token = jwt.sign(
        {
            role: user.role
        },
        jwtSecret,
        {
            subject: String(user.id),
            expiresIn: jwtExpiresIn
        }
    );

    return {
        token,
        user: {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            role: user.role
        }
    };
};

module.exports = {
    registerUser,
    loginUser
};