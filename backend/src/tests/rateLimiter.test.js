
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

// Activate rate limiters for this test process.
process.env.NODE_ENV = 'rate-limit-test';

const app = require('../app');

test('POST /api/auth/login should block requests after 5 attempts', async () => {
    const responses = [];

    for (let i = 0; i < 6; i++) {
        const response = await request(app)
            .post('/api/auth/login')
            .set('X-Forwarded-For', '192.0.2.10')
            .set('Content-Type', 'application/json')
            .send('{ invalid json');

        responses.push(response.status);
    }

    assert.deepEqual(
        responses,
        [400, 400, 400, 400, 400, 429]
    );
});

test('POST /api/auth/register should block requests after 5 attempts', async () => {
    const responses = [];

    for (let i = 0; i < 6; i++) {
        const response = await request(app)
            .post('/api/auth/register')
            .set('X-Forwarded-For', '192.0.2.11')
            .set('Content-Type', 'application/json')
            .send('{ invalid json');

        responses.push(response.status);
    }

    assert.deepEqual(
        responses,
        [400, 400, 400, 400, 400, 429]
    );
});

test('General API limiter should block requests after 100 attempts', async () => {
    const responses = [];

    for (let i = 0; i < 101; i++) {
        const response = await request(app)
            .get('/api/medicines')
            .set('X-Forwarded-For', '192.0.2.12');

        responses.push(response.status);
    }

    assert.ok(
        responses.slice(0, 100).every(status => status === 401),
        'The first 100 requests should reach authentication'
    );

    assert.equal(
        responses[100],
        429,
        'The 101st request should be rate-limited'
    );
});