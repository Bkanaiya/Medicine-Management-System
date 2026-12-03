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

testWithAdmin('POST /api/sales should create a sale', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let saleId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Sales Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Sales Test Medicine ${uniqueId}`,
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
            [`Sales Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase with available stock
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `SALES-TEST-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `SALES-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        // Retrieve the purchase item ID
        const purchaseItemResult = await pool.query(
            `SELECT id
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        assert.equal(purchaseItemResult.rows.length, 1);

        const purchaseItemId = purchaseItemResult.rows[0].id;

        // Create a sale
        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: ' CASH ',
                items: [
                    {
                        purchase_item_id: purchaseItemId,
                        quantity: 5
                    }
                ]
            });

        assert.equal(saleResponse.status, 201);
        assert.equal(
            saleResponse.body.message,
            'Sale created successfully'
        );

        saleId = saleResponse.body.sale.id;

        // Verify sale details
        assert.equal(
            Number(saleResponse.body.sale.total_amount),
            50
        );
        assert.equal(
            saleResponse.body.sale.payment_method,
            'CASH'
        );

        // Verify stock deduction
        const stockResult = await pool.query(
            `SELECT quantity_available
             FROM purchase_items
             WHERE id = $1`,
            [purchaseItemId]
        );

        assert.equal(stockResult.rows.length, 1);
        assert.equal(stockResult.rows[0].quantity_available, 95);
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

testWithAdmin('POST /api/sales should prevent overselling during concurrent sales', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let saleIds = [];

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Concurrent Sales Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Concurrent Sales Medicine ${uniqueId}`,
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
            [`Concurrent Sales Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create purchase with 10 units
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `CONCURRENT-SALES-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `CONCURRENT-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 10,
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

        // Send two sale requests concurrently
        const [responseA, responseB] = await Promise.all([
            request(app)
                .post('/api/sales')
                .send({
                    payment_method: 'CASH',
                    items: [
                        {
                            purchase_item_id: purchaseItemId,
                            quantity: 7
                        }
                    ]
                }),

            request(app)
                .post('/api/sales')
                .send({
                    payment_method: 'UPI',
                    items: [
                        {
                            purchase_item_id: purchaseItemId,
                            quantity: 7
                        }
                    ]
                })
        ]);

        // Exactly one sale must succeed
        const responses = [responseA, responseB];

        const successfulResponses = responses.filter(
            (response) => response.status === 201
        );

        const failedResponses = responses.filter(
            (response) => response.status === 400
        );

        assert.equal(successfulResponses.length, 1);
        assert.equal(failedResponses.length, 1);

        // Verify the failed request reports insufficient stock
        assert.equal(
            failedResponses[0].body.message,
            `Insufficient stock for Concurrent Sales Medicine ${uniqueId}`
        );

        // Save successful sale ID for cleanup
        saleIds = successfulResponses.map(
            (response) => response.body.sale.id
        );

        // Verify final stock
        const stockResult = await pool.query(
            `SELECT quantity_available
             FROM purchase_items
             WHERE id = $1`,
            [purchaseItemId]
        );

        assert.equal(stockResult.rows[0].quantity_available, 3);

        // Verify exactly one sale item was created
        const saleItemsResult = await pool.query(
            `SELECT COUNT(*)::int AS count
             FROM sale_items
             WHERE purchase_item_id = $1`,
            [purchaseItemId]
        );

        assert.equal(saleItemsResult.rows[0].count, 1);

    } finally {
        for (const saleId of saleIds) {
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

testWithAdmin('POST /api/sales should reject a sale when stock is insufficient', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Insufficient Stock Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Insufficient Stock Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Insufficient Stock Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `INSUFFICIENT-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `INSUFFICIENT-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 10,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        const purchaseItemResult = await pool.query(
            `SELECT id, quantity_available
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        const purchaseItemId = purchaseItemResult.rows[0].id;

        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: 'CASH',
                items: [
                    {
                        purchase_item_id: purchaseItemId,
                        quantity: 15
                    }
                ]
            });

        assert.equal(saleResponse.status, 400);
        assert.equal(
            saleResponse.body.message,
            `Insufficient stock for Insufficient Stock Medicine ${uniqueId}`
        );

        // Verify that stock remains unchanged
        const stockResult = await pool.query(
            `SELECT quantity_available
             FROM purchase_items
             WHERE id = $1`,
            [purchaseItemId]
        );

        assert.equal(stockResult.rows[0].quantity_available, 10);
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


testWithAdmin('POST /api/sales should reject an expired medicine batch', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Expired Batch Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Expired Batch Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Expired Batch Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `EXPIRED-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `EXPIRED-BATCH-${uniqueId}`,
                        expiry_date: '2026-01-01',
                        quantity_received: 10,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        const purchaseItemResult = await pool.query(
            `SELECT id, quantity_available
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        const purchaseItemId = purchaseItemResult.rows[0].id;

        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: 'CASH',
                items: [
                    {
                        purchase_item_id: purchaseItemId,
                        quantity: 2
                    }
                ]
            });

        assert.equal(saleResponse.status, 400);
        assert.equal(
            saleResponse.body.message,
            'Cannot sell an expired medicine batch'
        );

        // Verify that expired stock was not deducted
        const stockResult = await pool.query(
            `SELECT quantity_available
             FROM purchase_items
             WHERE id = $1`,
            [purchaseItemId]
        );

        assert.equal(stockResult.rows[0].quantity_available, 10);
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


testWithAdmin('POST /api/sales should reject an inactive medicine', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Inactive Medicine Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Inactive Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Inactive Medicine Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `INACTIVE-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `INACTIVE-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 10,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        // Deactivate the medicine after purchasing its stock
        const updateResponse = await request(app)
            .put(`/api/medicines/${medicineId}`)
            .send({
                name: `Inactive Medicine ${uniqueId}`,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: false
            });

        assert.equal(updateResponse.status, 200);

        const purchaseItemResult = await pool.query(
            `SELECT id
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        const purchaseItemId = purchaseItemResult.rows[0].id;

        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: 'CASH',
                items: [
                    {
                        purchase_item_id: purchaseItemId,
                        quantity: 2
                    }
                ]
            });

        assert.equal(saleResponse.status, 400);
        assert.equal(
            saleResponse.body.message,
            'Medicine is inactive'
        );

        // Verify that stock was not deducted
        const stockResult = await pool.query(
            `SELECT quantity_available
             FROM purchase_items
             WHERE id = $1`,
            [purchaseItemId]
        );

        assert.equal(stockResult.rows[0].quantity_available, 10);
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

testWithAdmin('POST /api/sales should return 404 for a nonexistent purchase item', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'CASH',
            items: [
                {
                    purchase_item_id: 2147483647,
                    quantity: 2
                }
            ]
        });

    assert.equal(response.status, 404);
    assert.equal(response.body.message, 'Purchase item not found');
});

testWithAdmin('POST /api/sales should reject duplicate purchase item IDs', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'CASH',
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 2
                },
                {
                    purchase_item_id: 1,
                    quantity: 3
                }
            ]
        });

    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) =>
                error.message === 'Duplicate purchase item IDs are not allowed'
        )
    );
});

testWithAdmin('POST /api/sales should reject a zero quantity', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'CASH',
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 0
                }
            ]
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) => error.field === 'body.items.0.quantity'
        )
    );
});

testWithAdmin('POST /api/sales should reject a fractional quantity', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'CASH',
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 1.5
                }
            ]
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) => error.field === 'body.items.0.quantity'
        )
    );
});

testWithAdmin('POST /api/sales should reject a missing payment method', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 2
                }
            ]
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) => error.field === 'body.payment_method'
        )
    );
});

testWithAdmin('POST /api/sales should reject an empty payment method', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: '',
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 2
                }
            ]
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) =>
                error.field === 'body.payment_method' &&
                error.message === 'Payment method is required'
        )
    );
});

testWithAdmin('POST /api/sales should reject a whitespace-only payment method', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: '   ',
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 2
                }
            ]
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) =>
                error.field === 'body.payment_method' &&
                error.message === 'Payment method is required'
        )
    );
});

testWithAdmin('POST /api/sales should reject a payment method exceeding 30 characters', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'A'.repeat(31),
            items: [
                {
                    purchase_item_id: 1,
                    quantity: 2
                }
            ]
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) =>
                error.field === 'body.payment_method' &&
                error.message === 'Payment method cannot exceed 30 characters'
        )
    );
});

testWithAdmin('POST /api/sales should reject an empty items array', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'CASH',
            items: []
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) =>
                error.field === 'body.items' &&
                error.message === 'At least one sale item is required'
        )
    );
});

testWithAdmin('POST /api/sales should reject a missing items field', async () => {
    const response = await request(app)
        .post('/api/sales')
        .send({
            payment_method: 'CASH'
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) => error.field === 'body.items'
        )
    );
});

testWithAdmin('GET /api/sales should return all sales', async () => {
    const response = await request(app)
        .get('/api/sales');

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));
});

testWithAdmin('POST /api/sales should create a sale with multiple items', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineIds = [];
    let supplierId;
    let purchaseId;
    let saleId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Multiple Sales Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create two medicines
        for (let i = 1; i <= 2; i++) {
            const medicineResponse = await request(app)
                .post('/api/medicines')
                .send({
                    name: `Multiple Sales Medicine ${i} ${uniqueId}`,
                    brand: 'Test Brand',
                    category_id: categoryId,
                    unit: 'tablet',
                    selling_price: i * 10,
                    prescription_required: false,
                    is_active: true
                });

            assert.equal(medicineResponse.status, 201);
            medicineIds.push(medicineResponse.body.medicine.id);
        }

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Multiple Sales Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create purchase containing both medicines
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `MULTI-SALES-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: medicineIds.map((medicineId, index) => ({
                    medicine_id: medicineId,
                    batch_number: `MULTI-BATCH-${uniqueId}-${index}`,
                    expiry_date: '2028-12-31',
                    quantity_received: 100,
                    unit_cost: 2
                }))
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        // Retrieve purchase item IDs
        const purchaseItemResult = await pool.query(
            `SELECT id, medicine_id
             FROM purchase_items
             WHERE purchase_id = $1
             ORDER BY id`,
            [purchaseId]
        );

        assert.equal(purchaseItemResult.rows.length, 2);

        const [firstItem, secondItem] = purchaseItemResult.rows;

        // Create sale with both items
        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: 'UPI',
                items: [
                    {
                        purchase_item_id: firstItem.id,
                        quantity: 2
                    },
                    {
                        purchase_item_id: secondItem.id,
                        quantity: 3
                    }
                ]
            });

        assert.equal(saleResponse.status, 201);
        saleId = saleResponse.body.sale.id;

        // Verify combined total: (2 × 10) + (3 × 20) = 80
        assert.equal(
            Number(saleResponse.body.sale.total_amount),
            80
        );

        // Verify stock deduction for both items
        const stockResult = await pool.query(
            `SELECT id, quantity_available
             FROM purchase_items
             WHERE purchase_id = $1
             ORDER BY id`,
            [purchaseId]
        );

        assert.equal(stockResult.rows[0].quantity_available, 98);
        assert.equal(stockResult.rows[1].quantity_available, 97);

        // Verify sale contains two items
        const saleItemsResult = await pool.query(
            `SELECT COUNT(*)::int AS count
             FROM sale_items
             WHERE sale_id = $1`,
            [saleId]
        );

        assert.equal(saleItemsResult.rows[0].count, 2);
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

        for (const medicineId of medicineIds) {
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

testWithAdmin('POST /api/sales should rollback the transaction when one item has insufficient stock', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineIds = [];
    let supplierId;
    let purchaseId;

    try {
        // Create category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Rollback Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create two medicines
        for (let i = 1; i <= 2; i++) {
            const medicineResponse = await request(app)
                .post('/api/medicines')
                .send({
                    name: `Rollback Test Medicine ${i} ${uniqueId}`,
                    brand: 'Test Brand',
                    category_id: categoryId,
                    unit: 'tablet',
                    selling_price: 10,
                    prescription_required: false,
                    is_active: true
                });

            assert.equal(medicineResponse.status, 201);
            medicineIds.push(medicineResponse.body.medicine.id);
        }

        // Create supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Rollback Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create purchase with different stock quantities
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `ROLLBACK-TEST-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineIds[0],
                        batch_number: `ROLLBACK-BATCH-1-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 2
                    },
                    {
                        medicine_id: medicineIds[1],
                        batch_number: `ROLLBACK-BATCH-2-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 5,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        // Retrieve purchase item IDs
        const purchaseItemResult = await pool.query(
            `SELECT id, quantity_available
             FROM purchase_items
             WHERE purchase_id = $1
             ORDER BY id`,
            [purchaseId]
        );

        assert.equal(purchaseItemResult.rows.length, 2);

        const [firstItem, secondItem] = purchaseItemResult.rows;

        // Attempt a sale: first item is valid, second has insufficient stock
        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: `RB${uniqueId}`,
                items: [
                    {
                        purchase_item_id: firstItem.id,
                        quantity: 10
                    },
                    {
                        purchase_item_id: secondItem.id,
                        quantity: 10
                    }
                ]
            });

        assert.equal(saleResponse.status, 400);
        assert.equal(
            saleResponse.body.message,
            `Insufficient stock for Rollback Test Medicine 2 ${uniqueId}`
        );

        // Verify that stock of both items remains unchanged
        const stockResult = await pool.query(
            `SELECT id, quantity_available
             FROM purchase_items
             WHERE purchase_id = $1
             ORDER BY id`,
            [purchaseId]
        );

        assert.equal(stockResult.rows[0].quantity_available, 100);
        assert.equal(stockResult.rows[1].quantity_available, 5);

        // Verify that no sale record was created
        const saleResult = await pool.query(
            `SELECT COUNT(*)::int AS count
            FROM sales
            WHERE payment_method = $1`,
            [`RB${uniqueId}`]
        );

        assert.equal(saleResult.rows[0].count, 0);

        // Verify that no sale items were created
        const saleItemsResult = await pool.query(
            `SELECT COUNT(*)::int AS count
            FROM sale_items
        WHERE purchase_item_id = ANY($1::int[])`,
        [[firstItem.id, secondItem.id]]
        );

        assert.equal(saleItemsResult.rows[0].count, 0);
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

        for (const medicineId of medicineIds) {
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

testWithAdmin('GET /api/sales/:id should return a sale with its items', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let saleId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Get Sale Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResponse = await request(app)
            .post('/api/medicines')
            .send({
                name: `Get Sale Test Medicine ${uniqueId}`,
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
            [`Get Sale Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResponse = await request(app)
            .post('/api/purchases')
            .send({
                supplier_id: supplierId,
                invoice_number: `GET-SALE-TEST-${uniqueId}`,
                purchase_date: '2026-12-01',
                items: [
                    {
                        medicine_id: medicineId,
                        batch_number: `GET-SALE-BATCH-${uniqueId}`,
                        expiry_date: '2028-12-31',
                        quantity_received: 100,
                        unit_cost: 2
                    }
                ]
            });

        assert.equal(purchaseResponse.status, 201);
        purchaseId = purchaseResponse.body.purchase.id;

        // Retrieve the purchase item ID
        const purchaseItemResult = await pool.query(
            `SELECT id
             FROM purchase_items
             WHERE purchase_id = $1`,
            [purchaseId]
        );

        assert.equal(purchaseItemResult.rows.length, 1);

        const purchaseItemId = purchaseItemResult.rows[0].id;

        // Create a sale
        const saleResponse = await request(app)
            .post('/api/sales')
            .send({
                payment_method: 'CASH',
                items: [
                    {
                        purchase_item_id: purchaseItemId,
                        quantity: 3
                    }
                ]
            });

        assert.equal(saleResponse.status, 201);
        saleId = saleResponse.body.sale.id;

        // Retrieve the sale
        const response = await request(app)
            .get(`/api/sales/${saleId}`);

        assert.equal(response.status, 200);

        // Verify sale details
        assert.equal(response.body.sale.id, saleId);
        assert.equal(response.body.sale.payment_method, 'CASH');
        assert.equal(Number(response.body.sale.total_amount), 30);

        // Verify sale items
        assert.ok(Array.isArray(response.body.items));
        assert.equal(response.body.items.length, 1);
        assert.equal(
            response.body.items[0].purchase_item_id,
            purchaseItemId
        );
        assert.equal(response.body.items[0].quantity, 3);
        assert.equal(
            Number(response.body.items[0].unit_price),
            10
        );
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

testWithAdmin('GET /api/sales/:id should return 404 for a nonexistent sale', async () => {
    const response = await request(app)
        .get('/api/sales/2147483647');

    assert.equal(response.status, 404);
    assert.equal(response.body.message, 'Sale not found');
});

testWithAdmin('GET /api/sales/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .get('/api/sales/abc');

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Validation failed');

    assert.ok(
        response.body.errors.some(
            (error) => error.field === 'params.id'
        )
    );
});

