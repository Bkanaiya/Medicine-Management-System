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
testWithAdmin('GET /api/inventory should return all inventory records', async () => {
    const response = await request(app)
        .get('/api/inventory');

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));

    if (response.body.length > 0) {
        assert.ok('purchase_item_id' in response.body[0]);
        assert.ok('medicine_id' in response.body[0]);
        assert.ok('medicine_name' in response.body[0]);
        assert.ok('quantity_available' in response.body[0]);
        assert.ok('expiry_date' in response.body[0]);
    }
});

testWithAdmin('GET /api/inventory/:id should return an inventory item', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let inventoryId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Inventory Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResult = await pool.query(
            `INSERT INTO medicines (name, category_id, unit, selling_price)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Inventory Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Inventory Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
            supplier_id,
            invoice_number,
            purchase_date,
            total_amount
            )
            VALUES ($1, $2, CURRENT_DATE, $3)
            RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 500]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create an inventory batch
        const inventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE + 365, 100, 100, 5)
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-${uniqueId}`]
        );

        inventoryId = inventoryResult.rows[0].id;

        // Call the inventory API
        const response = await request(app)
            .get(`/api/inventory/${inventoryId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.purchase_item_id, inventoryId);
        assert.equal(response.body.medicine_id, medicineId);
        assert.equal(response.body.medicine_name, `Inventory Medicine ${uniqueId}`);
        assert.equal(Number(response.body.quantity_available), 100);
    } finally {
        // Clean up test data
        if (inventoryId) {
            await pool.query('DELETE FROM purchase_items WHERE id = $1', [inventoryId]);
        }

        if (purchaseId) {
            await pool.query('DELETE FROM purchases WHERE id = $1', [purchaseId]);
        }

        if (medicineId) {
            await pool.query('DELETE FROM medicines WHERE id = $1', [medicineId]);
        }

        if (supplierId) {
            await pool.query('DELETE FROM suppliers WHERE id = $1', [supplierId]);
        }

        if (categoryId) {
            await pool.query('DELETE FROM categories WHERE id = $1', [categoryId]);
        }
    }
});

testWithAdmin('GET /api/inventory/:id should return 404 for a nonexistent inventory item', async () => {
    const response = await request(app)
        .get('/api/inventory/999999999');

    assert.equal(response.status, 404);
    assert.equal(response.body.message, 'Inventory item not found');
});

testWithAdmin('GET /api/inventory/:id should reject an invalid ID', async () => {
    const invalidIds = ['abc', '0', '-1', '1.5', '9007199254740992'];

    for (const id of invalidIds) {
        const response = await request(app)
            .get(`/api/inventory/${id}`);

        assert.equal(response.status, 400, `Expected 400 for ID: ${id}`);
        assert.equal(response.body.message, 'Validation failed');
    }
});


testWithAdmin('GET /api/inventory/low-stock should return medicines at or below reorder level', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;

    try {
        // Create a category.
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Low Stock Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine with a reorder level of 10.
        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price,
                reorder_level
             )
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [`Low Stock Medicine ${uniqueId}`, categoryId, 'tablet', 10, 10]
        );

        medicineId = medicineResult.rows[0].id;

        // Create a supplier.
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Low Stock Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase.
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-LOW-${uniqueId}`, 50]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Add 5 units of stock, below the reorder level of 10.
        await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE + 365, 5, 5, 5)`,
            [
                purchaseId,
                medicineId,
                `BATCH-LOW-${uniqueId}`
            ]
        );

        const response = await request(app)
            .get('/api/inventory/low-stock');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const medicine = response.body.find(
            (item) => item.medicine_id === medicineId
        );

        assert.ok(medicine, 'Expected medicine to appear in low-stock results');
        assert.equal(Number(medicine.reorder_level), 10);
        assert.equal(Number(medicine.total_stock), 5);
    } finally {
        // Clean up test records.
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


testWithAdmin('GET /api/inventory/low-stock should include medicines with zero stock', async () => {
    const uniqueId = Date.now();

    let categoryId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Zero Stock Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price,
                reorder_level
             )
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [
                `Zero Stock Medicine ${uniqueId}`,
                categoryId,
                'tablet',
                10,
                10
            ]
        );

        const medicineId = medicineResult.rows[0].id;

        const response = await request(app)
            .get('/api/inventory/low-stock');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const medicine = response.body.find(
            (item) => item.medicine_id === medicineId
        );

        assert.ok(medicine, 'Expected zero-stock medicine in low-stock results');
        assert.equal(Number(medicine.total_stock), 0);
        assert.equal(Number(medicine.reorder_level), 10);
    } finally {
        if (categoryId) {
            await pool.query(
                `DELETE FROM medicines
                 WHERE name = $1`,
                [`Zero Stock Medicine ${uniqueId}`]
            );

            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }
    }
});


testWithAdmin('GET /api/inventory/expiring should return batches expiring within the next 30 days by default', async () => {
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
            [`Expiring Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Expiring Medicine ${uniqueId}`, categoryId, 'tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Expiring Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-EXP-${uniqueId}`, 100]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create a batch expiring in 15 days.
        await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE + 15, 10, 10, 5)`,
            [
                purchaseId,
                medicineId,
                `BATCH-EXP-${uniqueId}`
            ]
        );

        const response = await request(app)
            .get('/api/inventory/expiring');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const batch = response.body.find(
            (item) => item.medicine_id === medicineId
        );

        assert.ok(batch, 'Expected batch expiring within 30 days');
        assert.equal(Number(batch.quantity_available), 10);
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


testWithAdmin('GET /api/inventory/expiring should respect the custom days parameter', async () => {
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
            [`Custom Expiry Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Custom Expiry Medicine ${uniqueId}`, categoryId, 'tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Custom Expiry Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-CUSTOM-EXP-${uniqueId}`, 100]
        );

        purchaseId = purchaseResult.rows[0].id;

        // This batch expires in 20 days.
        await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE + 20, 10, 10, 5)`,
            [
                purchaseId,
                medicineId,
                `BATCH-CUSTOM-EXP-${uniqueId}`
            ]
        );

        // A 10-day window should exclude a batch expiring in 20 days.
        const response = await request(app)
            .get('/api/inventory/expiring?days=10');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const batch = response.body.find(
            (item) => item.medicine_id === medicineId
        );

        assert.equal(batch, undefined);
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


testWithAdmin('GET /api/inventory/expiring should exclude batches with zero available stock', async () => {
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
            [`Zero Expiry Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Zero Expiry Medicine ${uniqueId}`, categoryId, 'tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Zero Expiry Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-ZERO-EXP-${uniqueId}`, 100]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create a batch expiring in 15 days with zero available stock.
        await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE + 15, 10, 0, 5)`,
            [
                purchaseId,
                medicineId,
                `BATCH-ZERO-EXP-${uniqueId}`
            ]
        );

        const response = await request(app)
            .get('/api/inventory/expiring');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const batch = response.body.find(
            (item) => item.medicine_id === medicineId
        );

        assert.equal(batch, undefined);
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


testWithAdmin('GET /api/inventory/expiring should reject invalid days values', async () => {
    const invalidDays = ['0', '-1', '1.5', 'abc', '3651', ''];

    for (const days of invalidDays) {
        const response = await request(app)
            .get('/api/inventory/expiring')
            .query({ days });

        assert.equal(response.status, 400, `Expected days=${days} to return 400`);
        assert.equal(response.body.message, 'Validation failed');
    }
});


testWithAdmin('GET /api/inventory/expired should return expired batches with available stock', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let inventoryId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Expired Category ${uniqueId}`]
        );
        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name, category_id, unit, selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Expired Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );
        medicineId = medicineResult.rows[0].id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Expired Supplier ${uniqueId}`]
        );
        supplierId = supplierResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id, invoice_number, purchase_date, total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 50]
        );
        purchaseId = purchaseResult.rows[0].id;

        const inventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES (
                $1, $2, $3, CURRENT_DATE - 1, $4, $5, $6
             )
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-${uniqueId}`, 10, 10, 5]
        );
        inventoryId = inventoryResult.rows[0].id;

        const response = await request(app)
            .get('/api/inventory/expired');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const expiredItem = response.body.find(
            (item) => item.purchase_item_id === inventoryId
        );

        assert.ok(expiredItem);
        assert.equal(expiredItem.medicine_id, medicineId);
        assert.equal(expiredItem.quantity_available, 10);
    } finally {
        if (inventoryId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = $1',
                [inventoryId]
            );
        }

        if (purchaseId) {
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


testWithAdmin('GET /api/inventory/expired should exclude batches with zero available stock', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let inventoryId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Zero Expired Category ${uniqueId}`]
        );
        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name, category_id, unit, selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Zero Expired Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );
        medicineId = medicineResult.rows[0].id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Zero Expired Supplier ${uniqueId}`]
        );
        supplierId = supplierResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id, invoice_number, purchase_date, total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 50]
        );
        purchaseId = purchaseResult.rows[0].id;

        const inventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES (
                $1, $2, $3, CURRENT_DATE - 1, $4, $5, $6
             )
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-${uniqueId}`, 10, 0, 5]
        );
        inventoryId = inventoryResult.rows[0].id;

        const response = await request(app)
            .get('/api/inventory/expired');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const expiredItem = response.body.find(
            (item) => item.purchase_item_id === inventoryId
        );

        assert.equal(expiredItem, undefined);
    } finally {
        if (inventoryId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = $1',
                [inventoryId]
            );
        }

        if (purchaseId) {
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

testWithAdmin('GET /api/inventory/expired should exclude batches expiring today', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let inventoryId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Test Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 50]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create a purchase item expiring today
        const inventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE, $4, $5, $6)
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-${uniqueId}`, 10, 10, 5]
        );

        inventoryId = inventoryResult.rows[0].id;

        // Request expired inventory
        const response = await request(app)
            .get('/api/inventory/expired');

        assert.equal(response.status, 200);
        assert.equal(Array.isArray(response.body), true);

        // A batch expiring today must not be considered expired
        const item = response.body.find(
            (record) => record.purchase_item_id === inventoryId
        );

        assert.equal(item, undefined);
    } finally {
        // Clean up test records
        if (inventoryId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = $1',
                [inventoryId]
            );
        }

        if (purchaseId) {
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

testWithAdmin('GET /api/inventory/expired should exclude future-expiring batches', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let inventoryId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Test Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 50]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create a purchase item expiring in 30 days
        const inventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE + 30, $4, $5, $6)
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-${uniqueId}`, 10, 10, 5]
        );

        inventoryId = inventoryResult.rows[0].id;

        // Request expired inventory
        const response = await request(app)
            .get('/api/inventory/expired');

        assert.equal(response.status, 200);
        assert.equal(Array.isArray(response.body), true);

        // A future-expiring batch must not appear
        const item = response.body.find(
            (record) => record.purchase_item_id === inventoryId
        );

        assert.equal(item, undefined);
    } finally {
        // Clean up test records
        if (inventoryId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = $1',
                [inventoryId]
            );
        }

        if (purchaseId) {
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

testWithAdmin('GET /api/inventory/expired should return batches ordered by expiry date ascending', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    let firstInventoryId;
    let secondInventoryId;

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Test Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 100]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create the older expired batch
        const firstInventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE - 20, $4, $5, $6)
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-OLD-${uniqueId}`, 10, 10, 5]
        );

        firstInventoryId = firstInventoryResult.rows[0].id;

        // Create the newer expired batch
        const secondInventoryResult = await pool.query(
            `INSERT INTO purchase_items (
                purchase_id,
                medicine_id,
                batch_number,
                expiry_date,
                quantity_received,
                quantity_available,
                unit_cost
             )
             VALUES ($1, $2, $3, CURRENT_DATE - 5, $4, $5, $6)
             RETURNING id`,
            [purchaseId, medicineId, `BATCH-NEW-${uniqueId}`, 10, 10, 5]
        );

        secondInventoryId = secondInventoryResult.rows[0].id;

        // Request expired inventory
        const response = await request(app)
            .get('/api/inventory/expired');

        assert.equal(response.status, 200);
        assert.equal(Array.isArray(response.body), true);

        // Find both test batches in the response
        const firstIndex = response.body.findIndex(
            (record) => record.purchase_item_id === firstInventoryId
        );

        const secondIndex = response.body.findIndex(
            (record) => record.purchase_item_id === secondInventoryId
        );

        assert.notEqual(firstIndex, -1);
        assert.notEqual(secondIndex, -1);

        // The older expired batch must appear first
        assert.ok(firstIndex < secondIndex);
    } finally {
        // Clean up test records
        if (firstInventoryId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = $1',
                [firstInventoryId]
            );
        }

        if (secondInventoryId) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = $1',
                [secondInventoryId]
            );
        }

        if (purchaseId) {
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

testWithAdmin('GET /api/inventory/expiring should include batches on both date boundaries', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    const inventoryIds = [];

    try {
        // Create a category
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Category ${uniqueId}`]
        );

        categoryId = categoryResult.rows[0].id;

        // Create a medicine
        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name,
                category_id,
                unit,
                selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Test Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        // Create a supplier
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Test Supplier ${uniqueId}`]
        );

        supplierId = supplierResult.rows[0].id;

        // Create a purchase
        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 150]
        );

        purchaseId = purchaseResult.rows[0].id;

        // Create batches expiring today, in 30 days, and in 31 days
        const expiryOffsets = [0, 30, 31];

        for (const days of expiryOffsets) {
            const inventoryResult = await pool.query(
                `INSERT INTO purchase_items (
                    purchase_id,
                    medicine_id,
                    batch_number,
                    expiry_date,
                    quantity_received,
                    quantity_available,
                    unit_cost
                 )
                 VALUES ($1, $2, $3, CURRENT_DATE + $4::integer, $5, $6, $7)
                 RETURNING id`,
                [
                    purchaseId,
                    medicineId,
                    `BATCH-${days}-${uniqueId}`,
                    days,
                    10,
                    10,
                    5
                ]
            );

            inventoryIds.push(inventoryResult.rows[0].id);
        }

        // Request batches expiring within the next 30 days
        const response = await request(app)
            .get('/api/inventory/expiring?days=30');

        assert.equal(response.status, 200);
        assert.equal(Array.isArray(response.body), true);

        const returnedIds = response.body.map(
            (record) => record.purchase_item_id
        );

        // Today must be included
        assert.ok(returnedIds.includes(inventoryIds[0]));

        // Exactly 30 days must be included
        assert.ok(returnedIds.includes(inventoryIds[1]));

        // 31 days must be excluded
        assert.ok(!returnedIds.includes(inventoryIds[2]));
    } finally {
        // Clean up test records
        if (inventoryIds.length > 0) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = ANY($1)',
                [inventoryIds]
            );
        }

        if (purchaseId) {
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


testWithAdmin('GET /api/inventory/expiring should return batches ordered by expiry date ascending', async () => {
    const uniqueId = Date.now();

    let categoryId;
    let medicineId;
    let supplierId;
    let purchaseId;
    const inventoryIds = [];

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [`Expiring Order Category ${uniqueId}`]
        );
        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (
                name, category_id, unit, selling_price
             )
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`Expiring Order Medicine ${uniqueId}`, categoryId, 'Tablet', 10]
        );
        medicineId = medicineResult.rows[0].id;

        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [`Expiring Order Supplier ${uniqueId}`]
        );
        supplierId = supplierResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (
                supplier_id,
                invoice_number,
                purchase_date,
                total_amount
             )
             VALUES ($1, $2, CURRENT_DATE, $3)
             RETURNING id`,
            [supplierId, `INV-${uniqueId}`, 150]
        );
        purchaseId = purchaseResult.rows[0].id;

        // Insert batches with different expiry dates.
        const expiryOffsets = [20, 5, 15];

        for (const [index, offset] of expiryOffsets.entries()) {
            const inventoryResult = await pool.query(
                `INSERT INTO purchase_items (
                    purchase_id,
                    medicine_id,
                    batch_number,
                    expiry_date,
                    quantity_received,
                    quantity_available,
                    unit_cost
                 )
                 VALUES ($1, $2, $3, CURRENT_DATE + $4::integer, $5, $6, $7)
                 RETURNING id`,
                [
                    purchaseId,
                    medicineId,
                    `EXP-ORDER-${uniqueId}-${index}`,
                    offset,
                    10,
                    10,
                    5
                ]
            );

            inventoryIds.push(inventoryResult.rows[0].id);
        }

        const response = await request(app)
            .get('/api/inventory/expiring?days=30');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const returnedIds = inventoryIds.map((id) =>
            response.body.findIndex(
                (item) => item.purchase_item_id === id
            )
        );

        assert.ok(returnedIds.every((index) => index !== -1));

        const returnedExpiryOffsets = response.body
            .filter((item) => inventoryIds.includes(item.purchase_item_id))
            .map((item) => new Date(item.expiry_date).getTime());

        assert.deepEqual(
            returnedExpiryOffsets,
            [...returnedExpiryOffsets].sort((a, b) => a - b)
        );
    } finally {
        if (inventoryIds.length > 0) {
            await pool.query(
                'DELETE FROM purchase_items WHERE id = ANY($1)',
                [inventoryIds]
            );
        }

        if (purchaseId) {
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
