
const test = require('node:test');
const assert = require('node:assert/strict');
const supertest = require('supertest');
const crypto = require('node:crypto');

const app = require('../../app');
const pool = require('../../config/db');
const { createTestUser } = require('../helpers/auth');

const request = supertest(app);

const uniqueName = () => `Auth Test ${crypto.randomUUID()}`;

const roles = ['admin', 'pharmacist', 'cashier'];

const testWithRole = async (role, fn) => {
    const testUser = await createTestUser(role);

    try {
        const authenticatedRequest = {
            get: (url) => request.get(url)
                .set('Authorization', `Bearer ${testUser.token}`),

            post: (url) => request.post(url)
                .set('Authorization', `Bearer ${testUser.token}`),

            put: (url) => request.put(url)
                .set('Authorization', `Bearer ${testUser.token}`),

            delete: (url) => request.delete(url)
                .set('Authorization', `Bearer ${testUser.token}`)
        };

        await fn(authenticatedRequest);
    } finally {
        await testUser.cleanup();
    }
};

/*
|--------------------------------------------------------------------------
| Authorization test cases
|--------------------------------------------------------------------------
|
| For allowed roles:
| - GET collection endpoints should return 200.
| - GET individual endpoints should return 404 for nonexistent IDs.
| - POST/PUT requests with empty bodies should pass authorization and
|   reach validation, returning 400.
| - DELETE requests with nonexistent IDs should pass authorization
|   and return 404.
|
| For forbidden roles:
| - Every restricted request should return 403.
|
*/

const authorizationCases = [
    // Categories
    {
        name: 'view categories',
        method: 'get',
        path: '/api/categories',
        allowedRoles: roles,
        allowedStatus: 200
    },
    {
        name: 'view an individual category',
        method: 'get',
        path: '/api/categories/999999999',
        allowedRoles: roles,
        allowedStatus: 404
    },
    {
        name: 'create categories',
        method: 'post',
        path: '/api/categories',
        body: {},
        allowedRoles: ['admin'],
        allowedStatus: 400
    },
    {
        name: 'update categories',
        method: 'put',
        path: '/api/categories/999999999',
        body: {},
        allowedRoles: ['admin'],
        allowedStatus: 400
    },
    {
        name: 'delete categories',
        method: 'delete',
        path: '/api/categories/999999999',
        allowedRoles: ['admin'],
        allowedStatus: 404
    },

    // Medicines
    {
        name: 'view medicines',
        method: 'get',
        path: '/api/medicines',
        allowedRoles: roles,
        allowedStatus: 200
    },
    {
        name: 'view an individual medicine',
        method: 'get',
        path: '/api/medicines/999999999',
        allowedRoles: roles,
        allowedStatus: 404
    },
    {
        name: 'create medicines',
        method: 'post',
        path: '/api/medicines',
        body: {},
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 400
    },
    {
        name: 'update medicines',
        method: 'put',
        path: '/api/medicines/999999999',
        body: {},
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 400
    },
    {
        name: 'delete medicines',
        method: 'delete',
        path: '/api/medicines/999999999',
        allowedRoles: ['admin'],
        allowedStatus: 404
    },

    // Suppliers
    {
        name: 'view suppliers',
        method: 'get',
        path: '/api/suppliers',
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 200
    },
    {
        name: 'view an individual supplier',
        method: 'get',
        path: '/api/suppliers/999999999',
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 404
    },
    {
        name: 'create suppliers',
        method: 'post',
        path: '/api/suppliers',
        body: {},
        allowedRoles: ['admin'],
        allowedStatus: 400
    },
    {
        name: 'update suppliers',
        method: 'put',
        path: '/api/suppliers/999999999',
        body: {},
        allowedRoles: ['admin'],
        allowedStatus: 400
    },
    {
        name: 'delete suppliers',
        method: 'delete',
        path: '/api/suppliers/999999999',
        allowedRoles: ['admin'],
        allowedStatus: 404
    },

    // Purchases
    {
        name: 'view purchases',
        method: 'get',
        path: '/api/purchases',
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 200
    },
    {
        name: 'view an individual purchase',
        method: 'get',
        path: '/api/purchases/999999999',
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 404
    },
    {
        name: 'create purchases',
        method: 'post',
        path: '/api/purchases',
        body: {},
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 400
    },
    {
        name: 'update purchases',
        method: 'put',
        path: '/api/purchases/999999999',
        body: {},
        allowedRoles: ['admin', 'pharmacist'],
        allowedStatus: 400
    },

    // Sales
    {
        name: 'view sales',
        method: 'get',
        path: '/api/sales',
        allowedRoles: roles,
        allowedStatus: 200
    },
    {
        name: 'view an individual sale',
        method: 'get',
        path: '/api/sales/999999999',
        allowedRoles: roles,
        allowedStatus: 404
    },
    {
        name: 'create sales',
        method: 'post',
        path: '/api/sales',
        body: {},
        allowedRoles: roles,
        allowedStatus: 400
    },

    // Inventory
    {
        name: 'view inventory',
        method: 'get',
        path: '/api/inventory',
        allowedRoles: roles,
        allowedStatus: 200
    },
    {
        name: 'view an individual inventory item',
        method: 'get',
        path: '/api/inventory/999999999',
        allowedRoles: roles,
        allowedStatus: 404
    },
    {
        name: 'view low-stock inventory',
        method: 'get',
        path: '/api/inventory/low-stock',
        allowedRoles: roles,
        allowedStatus: 200
    },
    {
        name: 'view expiring inventory',
        method: 'get',
        path: '/api/inventory/expiring',
        allowedRoles: roles,
        allowedStatus: 200
    },
    {
        name: 'view expired inventory',
        method: 'get',
        path: '/api/inventory/expired',
        allowedRoles: roles,
        allowedStatus: 200
    }
];

// Generate a test for every role and every endpoint.
for (const testCase of authorizationCases) {
    for (const role of roles) {
        const isAllowed = testCase.allowedRoles.includes(role);

        test(
            `${role} should ${isAllowed ? 'be allowed to' : 'not be allowed to'} ${testCase.name}`,
            async () => {
                await testWithRole(role, async (authRequest) => {
                    let req = authRequest[testCase.method](testCase.path);

                    if (testCase.body) {
                        req = req.send(testCase.body);
                    }

                    const response = await req;

                    if (isAllowed) {
                        assert.equal(
                            response.status,
                            testCase.allowedStatus,
                            `Expected ${testCase.allowedStatus}, received ${response.status}: ${JSON.stringify(response.body)}`
                        );
                    } else {
                        assert.equal(
                            response.status,
                            403,
                            `Expected 403, received ${response.status}: ${JSON.stringify(response.body)}`
                        );
                    }
                });
            }
        );
    }
}

/*
|--------------------------------------------------------------------------
| Category database mutation tests
|--------------------------------------------------------------------------
|
| These tests verify that authorized category operations actually work,
| not merely that the authorization middleware allows them.
|
*/

test('Admin should successfully create a category', async () => {
    const name = uniqueName();

    try {
        await testWithRole('admin', async (authRequest) => {
            const response = await authRequest
                .post('/api/categories')
                .send({ name });

            assert.equal(response.status, 201);
            assert.equal(response.body.category.name, name);
        });
    } finally {
        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [name]
        );
    }
});

test('Admin should successfully update a category', async () => {
    const name = uniqueName();
    const updatedName = uniqueName();

    let categoryId;

    try {
        const result = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [name]
        );

        categoryId = result.rows[0].id;

        await testWithRole('admin', async (authRequest) => {
            const response = await authRequest
                .put(`/api/categories/${categoryId}`)
                .send({ name: updatedName });

            assert.equal(response.status, 200);
        });

        const updatedCategory = await pool.query(
            'SELECT name FROM categories WHERE id = $1',
            [categoryId]
        );

        assert.equal(updatedCategory.rows[0].name, updatedName);
    } finally {
        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});
