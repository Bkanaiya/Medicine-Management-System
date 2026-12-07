const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { jwtSecret } = require('../config/auth');

const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                message: 'Authentication required'
            });
        }

        const token = authHeader.split(' ')[1];

        if (!token) {
            return res.status(401).json({
                message: 'Authentication required'
            });
        }

        const decoded = jwt.verify(token, jwtSecret);

        const userId = Number(decoded.sub);

        if (!Number.isSafeInteger(userId) || userId <= 0) {
            return res.status(401).json({
                message: 'Invalid or expired token'
            });
        }

        const result = await pool.query(
            `SELECT id, full_name, email, role, is_active
             FROM users
             WHERE id = $1`,
            [userId]
        );

        const user = result.rows[0];

        if (!user || !user.is_active) {
            return res.status(401).json({
                message: 'Invalid or expired token'
            });
        }

        req.user = {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            role: user.role
        };

        next();
    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError' ||
            error.name === 'NotBeforeError'
        ) {
            return res.status(401).json({
                message: 'Invalid or expired token'
            });
        }

        next(error);
    }
};

module.exports = authenticate;