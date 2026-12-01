const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../app');
const pool = require('../../config/db');

test('POST /api/suppliers should create a supplier', async () => {
    const response = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Integration Test Supplier',
            phone: '9876543210',
            email: 'test@supplier.com',
            address: 'Chennai'
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.message, 'Supplier created successfully');
    assert.equal(response.body.supplier.name, 'Integration Test Supplier');

    await pool.query(
        'DELETE FROM suppliers WHERE id = $1',
        [response.body.supplier.id]
    );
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
    const createResponse = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Get Supplier Test',
            phone: '9876543210',
            email: 'get@supplier.com',
            address: 'Chennai'
        });

    const supplierId = createResponse.body.supplier.id;

    const response = await request(app)
        .get(`/api/suppliers/${supplierId}`);
    
    // debug:console.log('GET supplier by ID response:', response.body);
    assert.equal(response.status, 200);
    assert.equal(response.body.id, supplierId);
    assert.equal(response.body.name, 'Get Supplier Test');

    await pool.query(
        'DELETE FROM suppliers WHERE id = $1',
        [supplierId]
    );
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
    const createResponse = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Supplier Before Update'
        });

    const supplierId = createResponse.body.supplier.id;

    const response = await request(app)
        .put(`/api/suppliers/${supplierId}`)
        .send({
            name: 'Supplier After Update',
            phone: '9876543210',
            email: 'updated@supplier.com',
            address: 'Mumbai'
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.supplier.name, 'Supplier After Update');
    assert.equal(response.body.supplier.email, 'updated@supplier.com');

    await pool.query(
        'DELETE FROM suppliers WHERE id = $1',
        [supplierId]
    );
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
    const createResponse = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Supplier For Validation'
        });

    const supplierId = createResponse.body.supplier.id;

    const response = await request(app)
        .put(`/api/suppliers/${supplierId}`)
        .send({
            name: ''
        });

    assert.equal(response.status, 400);

    await pool.query(
        'DELETE FROM suppliers WHERE id = $1',
        [supplierId]
    );
});

test('PUT /api/suppliers/:id should reject an invalid email', async () => {
    const createResponse = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Supplier For Email Validation'
        });

    const supplierId = createResponse.body.supplier.id;

    const response = await request(app)
        .put(`/api/suppliers/${supplierId}`)
        .send({
            name: 'Updated Supplier',
            email: 'invalid-email'
        });

    assert.equal(response.status, 400);

    await pool.query(
        'DELETE FROM suppliers WHERE id = $1',
        [supplierId]
    );
});

test('DELETE /api/suppliers/:id should delete a supplier', async () => {
    const createResponse = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Supplier To Delete'
        });

    const supplierId = createResponse.body.supplier.id;

    const response = await request(app)
        .delete(`/api/suppliers/${supplierId}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.supplier.id, supplierId);

    const dbResult = await pool.query(
        'SELECT * FROM suppliers WHERE id = $1',
        [supplierId]
    );

    assert.equal(dbResult.rows.length, 0);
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
    // Create supplier
    const supplierResponse = await request(app)
        .post('/api/suppliers')
        .send({
            name: 'Supplier With Purchase'
        });

    const supplierId = supplierResponse.body.supplier.id;

    // Create purchase referencing supplier
    const purchaseResult = await pool.query(
        `INSERT INTO purchases (supplier_id, purchase_date, invoice_number, total_amount)
         VALUES ($1, CURRENT_DATE, $2, $3)
         RETURNING id`,
        [supplierId, `TEST-INV-${Date.now()}`, 100]
    );

    const purchaseId = purchaseResult.rows[0].id;

    // Attempt to delete supplier
    const response = await request(app)
        .delete(`/api/suppliers/${supplierId}`);

    assert.equal(response.status, 409);
    assert.equal(
        response.body.message,
        'Cannot delete supplier because it is referenced by a purchase'
    );

    // Cleanup
    await pool.query(
        'DELETE FROM purchases WHERE id = $1',
        [purchaseId]
    );

    await pool.query(
        'DELETE FROM suppliers WHERE id = $1',
        [supplierId]
    );
});