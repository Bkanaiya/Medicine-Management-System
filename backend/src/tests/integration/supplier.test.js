
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const crypto = require('node:crypto');

const app = require('../../app');
const pool = require('../../config/db');
const { createTestUser } = require('../helpers/auth');

const testWithAdmin = (name, fn) => {
    test(name, async (...args) => {
        const testUser = await createTestUser('admin');

        const api = {
            get: path => request(app).get(path)
                .set('Authorization', `Bearer ${testUser.token}`),
            post: path => request(app).post(path)
                .set('Authorization', `Bearer ${testUser.token}`),
            put: path => request(app).put(path)
                .set('Authorization', `Bearer ${testUser.token}`),
            delete: path => request(app).delete(path)
                .set('Authorization', `Bearer ${testUser.token}`)
        };

        try {
            await fn(api, ...args);
        } finally {
            await testUser.cleanup();
        }
    });
};

testWithAdmin('POST /api/suppliers should create a supplier', async (api) => {
    const uniqueId = crypto.randomUUID();
    let supplierId;

    try {
        const response = await api
            .post('/api/suppliers')
            .send({
                name: `Integration Test Supplier ${uniqueId}`,
                phone: '9876543210',
                email: `test-${uniqueId}@supplier.com`,
                address: 'Chennai'
            });

        supplierId = response.body.supplier?.id;

        assert.equal(response.status, 201);
        assert.equal(response.body.message, 'Supplier created successfully');
        assert.equal(
            response.body.supplier.name,
            `Integration Test Supplier ${uniqueId}`
        );
    } finally {
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

testWithAdmin('POST /api/suppliers should reject an empty supplier name', async (api) => {
    const response = await api
        .post('/api/suppliers')
        .send({
            name: '',
            phone: '9876543210',
            email: 'test@supplier.com',
            address: 'Chennai'
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/suppliers should reject an invalid email', async (api) => {
    const response = await api
        .post('/api/suppliers')
        .send({
            name: 'Invalid Email Supplier',
            phone: '9876543210',
            email: 'invalid-email',
            address: 'Chennai'
        });

    assert.equal(response.status, 400);
});

testWithAdmin('GET /api/suppliers should return all suppliers', async (api) => {
    const response = await api
        .get('/api/suppliers');

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));
});

testWithAdmin('GET /api/suppliers/:id should return a supplier', async (api) => {
    const uniqueId = crypto.randomUUID();
    let supplierId;

    try {
        const createResponse = await api
            .post('/api/suppliers')
            .send({
                name: `Get Supplier Test ${uniqueId}`,
                email: `get-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await api
            .get(`/api/suppliers/${supplierId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.id, supplierId);
        assert.equal(
            response.body.name,
            `Get Supplier Test ${uniqueId}`
        );
    } finally {
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

testWithAdmin('GET /api/suppliers/:id should return 404 for a nonexistent supplier', async (api) => {
    const response = await api
        .get('/api/suppliers/999999');

    assert.equal(response.status, 404);
});

testWithAdmin('GET /api/suppliers/:id should reject an invalid ID', async (api) => {
    const response = await api
        .get('/api/suppliers/abc');

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/suppliers/:id should update a supplier', async (api) => {
    const uniqueId = crypto.randomUUID();
    let supplierId;

    try {
        const createResponse = await api
            .post('/api/suppliers')
            .send({
                name: `Supplier Before Update ${uniqueId}`,
                email: `before-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await api
            .put(`/api/suppliers/${supplierId}`)
            .send({
                name: `Supplier After Update ${uniqueId}`,
                phone: '9876543210',
                email: `updated-${uniqueId}@supplier.com`,
                address: 'Mumbai'
            });

        assert.equal(response.status, 200);
        assert.equal(
            response.body.supplier.name,
            `Supplier After Update ${uniqueId}`
        );
        assert.equal(
            response.body.supplier.email,
            `updated-${uniqueId}@supplier.com`
        );
    } finally {
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

testWithAdmin('PUT /api/suppliers/:id should return 404 for a nonexistent supplier', async (api) => {
    const response = await api
        .put('/api/suppliers/999999')
        .send({
            name: 'Updated Supplier'
        });

    assert.equal(response.status, 404);
});

testWithAdmin('PUT /api/suppliers/:id should reject an invalid ID', async (api) => {
    const response = await api
        .put('/api/suppliers/abc')
        .send({
            name: 'Updated Supplier'
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/suppliers/:id should reject an empty supplier name', async (api) => {
    const uniqueId = crypto.randomUUID();
    let supplierId;

    try {
        const createResponse = await api
            .post('/api/suppliers')
            .send({
                name: `Supplier For Validation ${uniqueId}`,
                email: `validation-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await api
            .put(`/api/suppliers/${supplierId}`)
            .send({
                name: ''
            });

        assert.equal(response.status, 400);
    } finally {
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

testWithAdmin('PUT /api/suppliers/:id should reject an invalid email', async (api) => {
    const uniqueId = crypto.randomUUID();
    let supplierId;

    try {
        const createResponse = await api
            .post('/api/suppliers')
            .send({
                name: `Supplier For Email Validation ${uniqueId}`,
                email: `email-validation-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await api
            .put(`/api/suppliers/${supplierId}`)
            .send({
                name: 'Updated Supplier',
                email: 'invalid-email'
            });

        assert.equal(response.status, 400);
    } finally {
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

testWithAdmin('DELETE /api/suppliers/:id should delete a supplier', async (api) => {
    const uniqueId = crypto.randomUUID();
    let supplierId;

    try {
        const createResponse = await api
            .post('/api/suppliers')
            .send({
                name: `Supplier To Delete ${uniqueId}`,
                email: `delete-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await api
            .delete(`/api/suppliers/${supplierId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.supplier.id, supplierId);

        const dbResult = await pool.query(
            'SELECT * FROM suppliers WHERE id = $1',
            [supplierId]
        );

        assert.equal(dbResult.rows.length, 0);
    } finally {
        // Safety cleanup if the API deletion did not succeed.
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

testWithAdmin('DELETE /api/suppliers/:id should return 404 for a nonexistent supplier', async (api) => {
    const response = await api
        .delete('/api/suppliers/999999');

    assert.equal(response.status, 404);
});

testWithAdmin('DELETE /api/suppliers/:id should reject an invalid ID', async (api) => {
    const response = await api
        .delete('/api/suppliers/abc');

    assert.equal(response.status, 400);
});

testWithAdmin('DELETE /api/suppliers/:id should reject deletion if supplier is referenced by a purchase', async (api) => {
    const uniqueId = crypto.randomUUID();

    let supplierId;
    let purchaseId;

    try {
        // Create supplier.
        const supplierResponse = await api
            .post('/api/suppliers')
            .send({
                name: `Supplier With Purchase ${uniqueId}`,
                email: `purchase-${uniqueId}@supplier.com`
            });

        supplierId = supplierResponse.body.supplier?.id;

        assert.equal(supplierResponse.status, 201);

        // Create purchase referencing supplier.
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (supplier_id, purchase_date, invoice_number, total_amount)
             VALUES ($1, CURRENT_DATE, $2, $3)
             RETURNING id`,
            [supplierId, `TEST-INV-${uniqueId}`, 100]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Attempt to delete supplier.
        const response = await api
            .delete(`/api/suppliers/${supplierId}`);

        assert.equal(response.status, 409);
        assert.equal(
            response.body.message,
            'Cannot delete supplier because it is referenced by a purchase'
        );
    } finally {
        // Delete purchase first because it references the supplier.
        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        // Delete supplier after its purchase has been removed.
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});
