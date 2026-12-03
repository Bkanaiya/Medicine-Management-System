const test = require('node:test');
const assert = require('node:assert/strict');
const supertest = require('supertest');

const app = require('../../app');
const pool = require('../../config/db');
const { createTestUser } = require('../helpers/auth');

let testToken;

const request = app => {
    const agent = supertest(app);

    return {
        get: path => agent.get(path)
            .set('Authorization', `Bearer ${testToken}`),

        post: path => agent.post(path)
            .set('Authorization', `Bearer ${testToken}`),

        put: path => agent.put(path)
            .set('Authorization', `Bearer ${testToken}`),

        delete: path => agent.delete(path)
            .set('Authorization', `Bearer ${testToken}`)
    };
};

const testWithAdmin = (name, fn) => {
    test(name, async (...args) => {
        const testUser = await createTestUser('admin');
        testToken = testUser.token;

        try {
            await fn(...args);
        } finally {
            testToken = undefined;
            await testUser.cleanup();
        }
    });
};

testWithAdmin('POST /api/purchases should create a purchase', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name, description)
             VALUES ($1, $2)
             RETURNING id`,
            [`Purchase Test Category ${uniqueId}`, 'Test category']
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Purchase Test Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);

        medicineId = medicineResponse.body.medicine.id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const response = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-PURCHASE-${uniqueId}`,
                purchase_date: '2026-11-30',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `TEST-BATCH-${uniqueId}`,
                        expiry_date: '2027-12-31',
                        quantity_received: 100,
                        unit_cost: 2.5
                    }
                ]
            });

        assert.equal(response.status, 201);
        assert.equal(
            response.body.message,
            'Purchase created successfully'
        );
        assert.equal(Number(response.body.purchase.total_amount), 250);

        purchaseId = response.body.purchase.id;

        // Verify purchase items
        const itemResult = await pool.query(
            `SELECT *
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        assert.equal(itemResult.rows.length, 1);
        assert.equal(itemResult.rows[0].quantity_received, 100);
        assert.equal(itemResult.rows[0].quantity_available, 100);
    } finally {
        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [purchaseId]
            );

            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});


testWithAdmin('POST /api/purchases should reject an empty items array', async () => {
    const response = await request(app)
        .post('/api/purchases')
        .send({
            supplier_id: 1,
            invoice_number: 'TEST-EMPTY-ITEMS',
            purchase_date: '2026-11-30',
            items: []
        });

    assert.equal(response.status, 400);
});


testWithAdmin('POST /api/purchases should return 404 for a nonexistent supplier', async () => {
    const response = await request(app)
        .post('/api/purchases')
        .send({
            supplier_id: 999999,
            invoice_number: `TEST-NO-SUPPLIER-${Date.now()}`,
            purchase_date: '2026-11-30',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH-001',
                    expiry_date: '2027-12-31',
                    quantity_received: 100,
                    unit_cost: 2.5
                }
            ]
        });

    assert.equal(response.status, 404);
    assert.equal(response.body.message, 'Supplier not found');
});


testWithAdmin('POST /api/purchases should return 404 for a nonexistent medicine', async () => {
    const supplierResult = await pool.query(
        `INSERT INTO suppliers (name)
         VALUES ($1)
         RETURNING id`,
        [`Purchase Test Supplier ${Date.now()}`]
    );

    const supplierId = supplierResult.rows[0].id;

    try {
        const response = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-NO-MEDICINE-${Date.now()}`,
                purchase_date: '2026-11-30',
                items: [
                    {
                        medicine_id: 999999,
                        batch_number: 'TEST-BATCH-001',
                        expiry_date: '2027-12-31',
                        quantity_received: 100,
                        unit_cost: 2.5
                    }
                ]
            });

        assert.equal(response.status, 404);
        assert.equal(response.body.message, 'Medicine not found');
    } finally {
        await pool.query(
            'DELETE FROM suppliers WHERE id = $1',
            [supplierId]
        );
    }
});

testWithAdmin('GET /api/purchases should return all purchases', async () => {
    const response = await request(app)
        .get('/api/purchases');

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));
});

testWithAdmin('GET /api/purchases/:id should return a purchase with its items', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase GET Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Purchase GET Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);

        medicineId = medicineResponse.body.medicine.id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase GET Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-GET-PURCHASE-${uniqueId}`,
                purchase_date: '2026-11-30',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `TEST-BATCH-${uniqueId}`,
                        expiry_date: '2027-12-31',
                        quantity_received: 50,
                        unit_cost: 2.5
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);

        purchaseId = purchaseResponse.body.purchase.id;

        // Retrieve the purchase
        const getResponse = await request(app)
            .get(`/api/purchases/${purchaseId}`);

        assert.equal(getResponse.status, 200);
        assert.equal(getResponse.body.purchase.id, purchaseId);
        assert.ok(Array.isArray(getResponse.body.items));
        assert.equal(getResponse.body.items.length, 1);
        assert.equal(
            Number(getResponse.body.items[0].quantity_received),
            50
        );
    } finally {
        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [purchaseId]
            );

            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});

testWithAdmin('GET /api/purchases/:id should return 404 for a nonexistent purchase', async () => {
    const response = await request(app)
        .get('/api/purchases/999999');

    assert.equal(response.status, 404);
    assert.equal(response.body.message, 'Purchase not found');
});

testWithAdmin('GET /api/purchases/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .get('/api/purchases/abc');

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should update a purchase', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase Update Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Purchase Update Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase Update Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create initial purchase
        const createResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-UPDATE-${uniqueId}`,
                purchase_date: '2026-11-30',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `OLD-BATCH-${uniqueId}`,
                        expiry_date: '2027-12-31',
                        quantity_received: 50,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(createResponse.status, 201);
        purchaseId = createResponse.body.purchase.id;

        // Update purchase
        const updateResponse = await request(app)
            .put(`/api/purchases/${purchaseId}`)
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-UPDATED-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `NEW-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 3
                    }
                ]
            });

        assert.equal(updateResponse.status, 200);
        assert.equal(
            updateResponse.body.message,
            'Purchase updated successfully'
        );
        assert.equal(
            Number(updateResponse.body.purchase.total_amount),
            300
        );

        // Verify updated purchase and items in database
        const result = await pool.query(
            `SELECT p.invoice_number, p.total_amount,
                    pi.batch_number, pi.quantity_received,
                    pi.quantity_available, pi.unit_cost
             FROM purchases p
             JOIN purchase_items pi ON pi.purchase_id = p.id
             WHERE p.id = $1`,
            [purchaseId]
        );

        assert.equal(result.rows.length, 1);
        assert.equal(result.rows[0].invoice_number, `TEST-UPDATED-${uniqueId}`);
        assert.equal(Number(result.rows[0].total_amount), 300);
        assert.equal(result.rows[0].batch_number, `NEW-BATCH-${uniqueId}`);
        assert.equal(Number(result.rows[0].quantity_received), 100);
        assert.equal(Number(result.rows[0].quantity_available), 100);
        assert.equal(Number(result.rows[0].unit_cost), 3);
    } finally {
        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [purchaseId]
            );

            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});

testWithAdmin('PUT /api/purchases/:id should return 404 for a nonexistent purchase', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Nonexistent Purchase Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Nonexistent Purchase Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Nonexistent Purchase Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Attempt to update nonexistent purchase
        const response = await request(app)
            .put('/api/purchases/999999')
            .send({
                supplier_id: supplierId,
                invoice_number: `NONEXISTENT-UPDATE-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: 'TEST-BATCH',
                        expiry_date: '2027-12-31',
                        quantity_received: 10,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(response.status, 404);
        assert.equal(response.body.message, 'Purchase not found');
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});

testWithAdmin('PUT /api/purchases/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .put('/api/purchases/abc')
        .send({
            supplier_id: 1,
            invoice_number: 'INVALID-ID-TEST',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 10,
                    unit_cost: 2
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should reject a duplicate invoice number', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let firstPurchaseId;
    let secondPurchaseId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Duplicate Invoice Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Duplicate Invoice Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Duplicate Invoice Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create first purchase
        const firstPurchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `DUPLICATE-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `FIRST-BATCH-${uniqueId}`,
                        expiry_date: '2027-12-31',
                        quantity_received: 50,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(firstPurchaseResponse.status, 201);
        firstPurchaseId = firstPurchaseResponse.body.purchase.id;

        // Create second purchase
        const secondPurchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `SECOND-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `SECOND-BATCH-${uniqueId}`,
                        expiry_date: '2027-12-31',
                        quantity_received: 30,
                        unit_cost: 3
                    }
                ]
            });

        assert.equal(secondPurchaseResponse.status, 201);
        secondPurchaseId = secondPurchaseResponse.body.purchase.id;

        // Attempt to update second purchase with first purchase's invoice
        const updateResponse = await request(app)
            .put(`/api/purchases/${secondPurchaseId}`)
            .send({
                supplier_id: supplierId,
                invoice_number: `DUPLICATE-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `UPDATED-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 5
                    }
                ]
            });

        assert.equal(updateResponse.status, 409);
        assert.equal(
            updateResponse.body.message,
            'Invoice number already exists for this supplier'
        );

        // Verify transaction rollback preserved the original purchase
        const result = await pool.query(
            `SELECT p.invoice_number,
                    pi.batch_number,
                    pi.quantity_received
             FROM purchases p
             JOIN purchase_items pi ON pi.purchase_id = p.id
             WHERE p.id = $1`,
            [secondPurchaseId]
        );

        assert.equal(result.rows.length, 1);
        assert.equal(
            result.rows[0].invoice_number,
            `SECOND-${uniqueId}`
        );
        assert.equal(
            result.rows[0].batch_number,
            `SECOND-BATCH-${uniqueId}`
        );
        assert.equal(
            Number(result.rows[0].quantity_received),
            30
        );
    } finally {
        if (firstPurchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [firstPurchaseId]
            );
            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [firstPurchaseId]
            );
        }

        if (secondPurchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [secondPurchaseId]
            );
            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [secondPurchaseId]
            );
        }

        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});

testWithAdmin('PUT /api/purchases/:id should reject an empty items array', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'EMPTY-ITEMS-UPDATE',
            purchase_date: '2026-12-01',
            items: []
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should return 404 for a nonexistent supplier', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 999999,
            invoice_number: 'INVALID-SUPPLIER-UPDATE',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 10,
                    unit_cost: 2
                }
            ]
        });

    assert.equal(response.status, 404);
    assert.equal(response.body.message, 'Supplier not found');
});

testWithAdmin('PUT /api/purchases/:id should return 404 for a nonexistent medicine', async () => {
    const uniqueId = Date.now();

    const supplierResult = await pool.query(
        `INSERT INTO suppliers (name, phone, email, address)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [
            `Purchase Medicine Test Supplier ${uniqueId}`,
            '9876543210',
            `purchase-medicine-${uniqueId}@test.com`,
            'Test Address'
        ]
    );

    const supplierId = supplierResult.rows[0].id;

    try {
        const response = await request(app)
            .put('/api/purchases/1')
            .send({
                supplier_id: supplierId,
                invoice_number: `INVALID-MEDICINE-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: 999999,
                        batch_number: 'TEST-BATCH',
                        expiry_date: '2027-12-31',
                        quantity_received: 10,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(response.status, 404);
        assert.equal(response.body.message, 'Medicine not found');
    } finally {
        await pool.query(
            'DELETE FROM suppliers WHERE id = $1',
            [supplierId]
        );
    }
});

testWithAdmin('PUT /api/purchases/:id should reject an invalid purchase date', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'INVALID-DATE-UPDATE',
            purchase_date: '2026-02-30',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 10,
                    unit_cost: 2
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should reject an invalid item expiry date', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'INVALID-EXPIRY-UPDATE',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-02-30',
                    quantity_received: 10,
                    unit_cost: 2
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should reject a zero item quantity', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'ZERO-QUANTITY-UPDATE',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 0,
                    unit_cost: 2
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should reject a fractional item quantity', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'FRACTIONAL-QUANTITY-UPDATE',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 10.5,
                    unit_cost: 2
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should reject a negative item unit cost', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'NEGATIVE-COST-UPDATE',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 10,
                    unit_cost: -2
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should reject a non-finite item unit cost', async () => {
    const response = await request(app)
        .put('/api/purchases/1')
        .send({
            supplier_id: 1,
            invoice_number: 'INFINITE-COST-UPDATE',
            purchase_date: '2026-12-01',
            items: [
                {
                    medicine_id: 1,
                    batch_number: 'TEST-BATCH',
                    expiry_date: '2027-12-31',
                    quantity_received: 10,
                    unit_cost: 'Infinity'
                }
            ]
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/purchases/:id should accept a zero item unit cost', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase Update Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Purchase Update Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Purchase Update Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create initial purchase
        const createResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-UPDATE-${uniqueId}`,
                purchase_date: '2026-11-30',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `OLD-BATCH-${uniqueId}`,
                        expiry_date: '2027-12-31',
                        quantity_received: 50,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(createResponse.status, 201);
        purchaseId = createResponse.body.purchase.id;

        // Update purchase
        const updateResponse = await request(app)
            .put(`/api/purchases/${purchaseId}`)
            .send({
                supplier_id: supplierId,
                invoice_number: `TEST-UPDATED-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `NEW-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 3
                    }
                ]
            });

        assert.equal(updateResponse.status, 200);
        assert.equal(
            updateResponse.body.message,
            'Purchase updated successfully'
        );
        assert.equal(
            Number(updateResponse.body.purchase.total_amount),
            300
        );

        // Verify updated purchase and items in database
        const result = await pool.query(
            `SELECT p.invoice_number, p.total_amount,
                    pi.batch_number, pi.quantity_received,
                    pi.quantity_available, pi.unit_cost
             FROM purchases p
             JOIN purchase_items pi ON pi.purchase_id = p.id
             WHERE p.id = $1`,
            [purchaseId]
        );

        assert.equal(result.rows.length, 1);
        assert.equal(result.rows[0].invoice_number, `TEST-UPDATED-${uniqueId}`);
        assert.equal(Number(result.rows[0].total_amount), 300);
        assert.equal(result.rows[0].batch_number, `NEW-BATCH-${uniqueId}`);
        assert.equal(Number(result.rows[0].quantity_received), 100);
        assert.equal(Number(result.rows[0].quantity_available), 100);
        assert.equal(Number(result.rows[0].unit_cost), 3);
    } finally {
        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [purchaseId]
            );

            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});


testWithAdmin('PUT /api/purchases/:id should reject updating purchase items referenced by a sale and rollback changes', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let saleId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Rollback Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Rollback Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Rollback Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create purchase
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `ROLLBACK-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `ROLLBACK-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        // Retrieve purchase item ID
        const purchaseItemResult = await pool.query(
            `SELECT id
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        assert.equal(purchaseItemResult.rows.length, 1);

        const purchaseItemId = purchaseItemResult.rows[0].id;

        // Create sale referencing the purchase item
        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: 'CASH',
                items: [
                    {
                        purchase_item_id: purchaseItemId,
                        quantity: 5
                    }
                ]
            });

        assert.equal(saleResponse.status, 201);
        saleId = saleResponse.body.sale.id;

        // Attempt to update the purchase
        const updateResponse = await request(app)
            .put(`/api/purchases/${purchaseId}`)
            .send({
                supplier_id: supplierId,
                invoice_number: `ROLLBACK-UPDATED-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `UPDATED-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 200,
                        unit_cost: 5
                    }
                ]
            });

        assert.equal(updateResponse.status, 409);
        assert.equal(
            updateResponse.body.message,
            'Purchase items cannot be changed because they are referenced by another record'
        );

        // Verify original purchase and purchase item were preserved
        const result = await pool.query(
            `SELECT p.invoice_number,
                    p.total_amount,
                    pi.batch_number,
                    pi.quantity_received,
                    pi.quantity_available,
                    pi.unit_cost
             FROM purchases p
             JOIN purchase_items pi ON pi.purchase_id = p.id
             WHERE p.id = $1`,
            [purchaseId]
        );

        assert.equal(result.rows.length, 1);
        assert.equal(
            result.rows[0].invoice_number,
            `ROLLBACK-${uniqueId}`
        );
        assert.equal(Number(result.rows[0].total_amount), 200);
        assert.equal(
            result.rows[0].batch_number,
            `ROLLBACK-BATCH-${uniqueId}`
        );
        assert.equal(Number(result.rows[0].quantity_received), 100);
        assert.equal(Number(result.rows[0].quantity_available), 95);
        assert.equal(Number(result.rows[0].unit_cost), 2);
    } finally {
        if (saleId) {
            await pool.query(
                'DELETE FROM sale_items WHERE sale_id = $1',
                [saleId]
            );

            await pool.query(
                'DELETE FROM sales WHERE id = $1',
                [saleId]
            );
        }

        if (purchaseId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE purchase_id = $1',
                [purchaseId]
            );

            await pool.query(
                'DELETE FROM purchases WHERE id = $1',
                [purchaseId]
            );
        }

        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});
