const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');

const pool = require('../../config/db');
const { jwtSecret } = require('../../config/auth');

const createTestUser = async (role = 'admin') => {
    const email = `test-${crypto.randomUUID()}@example.com`;
    const passwordHash = await bcrypt.hash('TestPassword123!', 12);

    const result = await pool.query(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, role`,
        ['Test User', email, passwordHash, role]
    );

    const user = result.rows[0];

    const token = jwt.sign(
        { role: user.role },
        jwtSecret,
        {
            subject: String(user.id),
            expiresIn: '1h'
        }
    );

    return {
        user,
        token,
        cleanup: async () => {
            await pool.query(
                'DELETE FROM users WHERE id = $1',
                [user.id]
            );
        }
    };
};

module.exports = {
    createTestUser
};