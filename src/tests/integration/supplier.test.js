const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../app');
const pool = require('../../config/db');


test('POST /api/suppliers should create a supplier', async () => {
    const uniqueId = require('node:crypto').randomUUID();
    let supplierId;

    try {
        const response = await request(app)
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

test('POST /api/suppliers should reject an empty supplier name', async () => {
    const response = await request(app)
        .post('/api/suppliers')
        .send({
            name: '',
            phone: '9876543210',
            email: 'test@supplier.com',
            address: 'Chennai'
        });

    assert.equal(response.status, 400);
});

test('POST /api/suppliers should reject an invalid email', async () => {
    const response = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Invalid Email Supplier',
            phone: '9876543210',
            email: 'invalid-email',
            address: 'Chennai'
        });

    assert.equal(response.status, 400);
});

test('GET /api/suppliers should return all suppliers', async () => {
    const response = await request(app)
        .get('/api/suppliers');

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));
});

test('GET /api/suppliers/:id should return a supplier', async () => {
    const uniqueId = require('node:crypto').randomUUID();
    let supplierId;

    try {
        const createResponse = await request(app)
            .post('/api/suppliers')
            .send({
                name: `Get Supplier Test ${uniqueId}`,
                email: `get-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await request(app)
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

test('GET /api/suppliers/:id should return 404 for a nonexistent supplier', async () => {
    const response = await request(app)
        .get('/api/suppliers/999999');

    assert.equal(response.status, 404);
});

test('GET /api/suppliers/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .get('/api/suppliers/abc');

    assert.equal(response.status, 400);
});


test('PUT /api/suppliers/:id should update a supplier', async () => {
    const uniqueId = require('node:crypto').randomUUID();
    let supplierId;

    try {
        const createResponse = await request(app)
            .post('/api/suppliers')
            .send({
                name: `Supplier Before Update ${uniqueId}`,
                email: `before-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await request(app)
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

test('PUT /api/suppliers/:id should return 404 for a nonexistent supplier', async () => {
    const response = await request(app)
        .put('/api/suppliers/999999')
        .send({
            name: 'Updated Supplier'
        });

    assert.equal(response.status, 404);
});

test('PUT /api/suppliers/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .put('/api/suppliers/abc')
        .send({
            name: 'Updated Supplier'
        });

    assert.equal(response.status, 400);
});


test('PUT /api/suppliers/:id should reject an empty supplier name', async () => {
    const uniqueId = require('node:crypto').randomUUID();
    let supplierId;

    try {
        const createResponse = await request(app)
            .post('/api/suppliers')
            .send({
                name: `Supplier For Validation ${uniqueId}`,
                email: `validation-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await request(app)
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

test('PUT /api/suppliers/:id should reject an invalid email', async () => {
    const uniqueId = require('node:crypto').randomUUID();
    let supplierId;

    try {
        const createResponse = await request(app)
            .post('/api/suppliers')
            .send({
                name: `Supplier For Email Validation ${uniqueId}`,
                email: `email-validation-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await request(app)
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

test('DELETE /api/suppliers/:id should delete a supplier', async () => {
    const uniqueId = require('node:crypto').randomUUID();
    let supplierId;

    try {
        const createResponse = await request(app)
            .post('/api/suppliers')
            .send({
                name: `Supplier To Delete ${uniqueId}`,
                email: `delete-${uniqueId}@supplier.com`
            });

        supplierId = createResponse.body.supplier?.id;

        assert.equal(createResponse.status, 201);

        const response = await request(app)
            .delete(`/api/suppliers/${supplierId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.supplier.id, supplierId);

        const dbResult = await pool.query(
            'SELECT * FROM suppliers WHERE id = $1',
            [supplierId]
        );

        assert.equal(dbResult.rows.length, 0);
    } finally {
        // Safety cleanup: normally the API has already deleted this record.
        // This handles cases where the test fails before deletion succeeds.
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});

test('DELETE /api/suppliers/:id should return 404 for a nonexistent supplier', async () => {
    const response = await request(app)
        .delete('/api/suppliers/999999');

    assert.equal(response.status, 404);
});

test('DELETE /api/suppliers/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .delete('/api/suppliers/abc');

    assert.equal(response.status, 400);
});

test('DELETE /api/suppliers/:id should reject deletion if supplier is referenced by a purchase', async () => {
    const uniqueId = require('node:crypto').randomUUID();

    let supplierId;
    let purchaseId;

    try {
        // Create supplier
        const supplierResponse = await request(app)
            .post('/api/suppliers')
            .send({
                name: `Supplier With Purchase ${uniqueId}`,
                email: `purchase-${uniqueId}@supplier.com`
            });

        supplierId = supplierResponse.body.supplier?.id;

        assert.equal(supplierResponse.status, 201);

        // Create purchase referencing supplier
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (supplier_id, purchase_date, invoice_number, total_amount)
             VALUES ($1, CURRENT_DATE, $2, $3)
             RETURNING id`,
            [supplierId, `TEST-INV-${uniqueId}`, 100]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Attempt to delete supplier
        const response = await request(app)
            .delete(`/api/suppliers/${supplierId}`);

        assert.equal(response.status, 409);
        assert.equal(
            response.body.message,
            'Cannot delete supplier because it is referenced by a purchase'
        );
    } finally {
        // Delete purchase first because it references the supplier
        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        // Delete supplier after its purchase has been removed
        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});