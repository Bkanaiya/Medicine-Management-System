
const test = require('node:test');
const assert = require('node:assert/strict');
const supertest = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');

const app = require('../../app');
const pool = require('../../config/db');
const { jwtSecret } = require('../../config/auth');
const { createTestUser } = require('../helpers/auth');

const request = supertest(app);

const uniqueEmail = () => `auth-${crypto.randomUUID()}@example.com`;

test('POST /api/auth/register should register a cashier by default', async () => {
    const email = uniqueEmail();
    const password = 'TestPassword123!';

    try {
        const response = await request
            .post('/api/auth/register')
            .send({
                full_name: 'Test Registration',
                email,
                password
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.user.full_name, 'Test Registration');
        assert.equal(response.body.user.email, email);
        assert.equal(response.body.user.role, 'cashier');
        assert.equal(response.body.user.is_active, true);
        assert.equal(response.body.user.password_hash, undefined);

        const result = await pool.query(
            'SELECT password_hash FROM users WHERE email = $1',
            [email]
        );

        assert.equal(result.rows.length, 1);
        assert.notEqual(result.rows[0].password_hash, password);
        assert.equal(
            await bcrypt.compare(password, result.rows[0].password_hash),
            true
        );
    } finally {
        await pool.query(
            'DELETE FROM users WHERE LOWER(email) = LOWER($1)',
            [email]
        );
    }
});

test('POST /api/auth/register should reject duplicate emails', async () => {
    const email = uniqueEmail();

    try {
        const firstResponse = await request
            .post('/api/auth/register')
            .send({
                full_name: 'First User',
                email,
                password: 'TestPassword123!'
            });

        assert.equal(firstResponse.status, 201);

        const secondResponse = await request
            .post('/api/auth/register')
            .send({
                full_name: 'Second User',
                email: email.toUpperCase(),
                password: 'TestPassword123!'
            });

        assert.equal(secondResponse.status, 409);
        assert.equal(secondResponse.body.message, 'Email already registered');
    } finally {
        await pool.query(
            'DELETE FROM users WHERE LOWER(email) = LOWER($1)',
            [email]
        );
    }
});

test('POST /api/auth/register should reject attempts to assign an admin role', async () => {
    const email = uniqueEmail();

    try {
        const response = await request
            .post('/api/auth/register')
            .send({
                full_name: 'Unauthorized Admin',
                email,
                password: 'TestPassword123!',
                role: 'admin'
            });

        assert.equal(response.status, 400);

        const result = await pool.query(
            'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
            [email]
        );

        assert.equal(result.rows.length, 0);
    } finally {
        await pool.query(
            'DELETE FROM users WHERE LOWER(email) = LOWER($1)',
            [email]
        );
    }
});

test('POST /api/auth/register should reject a password shorter than 8 characters', async () => {
    const response = await request
        .post('/api/auth/register')
        .send({
            full_name: 'Test User',
            email: uniqueEmail(),
            password: 'short'
        });

    assert.equal(response.status, 400);
});

test('POST /api/auth/register should reject invalid email addresses', async () => {
    const response = await request
        .post('/api/auth/register')
        .send({
            full_name: 'Test User',
            email: 'invalid-email',
            password: 'TestPassword123!'
        });

    assert.equal(response.status, 400);
});

test('POST /api/auth/login should return a JWT for valid credentials', async () => {
    const testUser = await createTestUser('admin');

    try {
        const response = await request
            .post('/api/auth/login')
            .send({
                email: testUser.user.email,
                password: 'TestPassword123!'
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.message, 'Login successful');
        assert.equal(typeof response.body.token, 'string');
        assert.ok(response.body.token.length > 0);
        assert.equal(response.body.user.id, testUser.user.id);
        assert.equal(response.body.user.role, 'admin');

        const decoded = jwt.verify(response.body.token, jwtSecret);

        assert.equal(decoded.sub, String(testUser.user.id));
    } finally {
        await testUser.cleanup();
    }
});

test('POST /api/auth/login should reject an incorrect password', async () => {
    const testUser = await createTestUser('cashier');

    try {
        const response = await request
            .post('/api/auth/login')
            .send({
                email: testUser.user.email,
                password: 'WrongPassword123!'
            });

        assert.equal(response.status, 401);
        assert.equal(response.body.message, 'Invalid email or password');
    } finally {
        await testUser.cleanup();
    }
});

test('POST /api/auth/login should reject a nonexistent email', async () => {
    const response = await request
        .post('/api/auth/login')
        .send({
            email: uniqueEmail(),
            password: 'TestPassword123!'
        });

    assert.equal(response.status, 401);
    assert.equal(response.body.message, 'Invalid email or password');
});

test('POST /api/auth/login should reject an inactive user', async () => {
    const testUser = await createTestUser('cashier');

    try {
        await pool.query(
            'UPDATE users SET is_active = false WHERE id = $1',
            [testUser.user.id]
        );

        const response = await request
            .post('/api/auth/login')
            .send({
                email: testUser.user.email,
                password: 'TestPassword123!'
            });

        assert.equal(response.status, 401);
        assert.equal(response.body.message, 'Invalid email or password');
    } finally {
        await testUser.cleanup();
    }
});

test('Protected routes should reject requests without a token', async () => {
    const response = await request.get('/api/categories');

    assert.equal(response.status, 401);
    assert.equal(response.body.message, 'Authentication required');
});

test('Protected routes should reject an invalid JWT', async () => {
    const response = await request
        .get('/api/categories')
        .set('Authorization', 'Bearer invalid-token');

    assert.equal(response.status, 401);
    assert.equal(response.body.message, 'Invalid or expired token');
});

test('Protected routes should reject an expired JWT', async () => {
    const testUser = await createTestUser('admin');

    try {
        const expiredToken = jwt.sign(
            {},
            jwtSecret,
            {
                subject: String(testUser.user.id),
                expiresIn: -1
            }
        );

        const response = await request
            .get('/api/categories')
            .set('Authorization', `Bearer ${expiredToken}`);

        assert.equal(response.status, 401);
        assert.equal(response.body.message, 'Invalid or expired token');
    } finally {
        await testUser.cleanup();
    }
});

test('Cashiers should not be allowed to create categories', async () => {
    const testUser = await createTestUser('cashier');

    try {
        const response = await request
            .post('/api/categories')
            .set('Authorization', `Bearer ${testUser.token}`)
            .send({
                name: `Test Category ${crypto.randomUUID()}`
            });

        assert.equal(response.status, 403);
        assert.equal(
            response.body.message,
            'You do not have permission to perform this action'
        );
    } finally {
        await testUser.cleanup();
    }
});

test('Authorization should use the current database role, not a stale JWT role', async () => {
    const testUser = await createTestUser('admin');

    try {
        await pool.query(
            'UPDATE users SET role = $1 WHERE id = $2',
            ['cashier', testUser.user.id]
        );

        const response = await request
            .post('/api/categories')
            .set('Authorization', `Bearer ${testUser.token}`)
            .send({
                name: `Test Category ${crypto.randomUUID()}`
            });

        assert.equal(response.status, 403);
    } finally {
        await testUser.cleanup();
    }
});
