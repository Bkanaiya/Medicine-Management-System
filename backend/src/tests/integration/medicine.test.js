const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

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

testWithAdmin('POST /api/medicines should create a medicine', async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;
    let medicineId;

    try {
        const categoryResponse = await api
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category for medicine creation test'
            });

        const categoryId = categoryResponse.body.category.id;

        const response = await api
            .post('/api/medicines')
            .send({
                name: medicineName,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        medicineId = response.body.medicine.id;

        assert.equal(response.status, 201);
        assert.equal(response.body.message, 'Medicine created successfully');
        assert.equal(response.body.medicine.name, medicineName);
        assert.equal(response.body.medicine.brand, 'Test Brand');
        assert.equal(response.body.medicine.category_id, categoryId);
        assert.equal(response.body.medicine.unit, 'tablet');
        assert.equal(Number(response.body.medicine.selling_price), 10);
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

testWithAdmin('POST /api/medicines should reject an empty medicine name', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: '',
            brand: 'Test Brand',
            category_id: 1,
            unit: 'tablet',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject a nonexistent category ID', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 999999,
            unit: 'tablet',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 404);
});

testWithAdmin('POST /api/medicines should reject a negative selling price', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            unit: 'tablet',
            selling_price: -10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject a non-numeric category ID', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 'abc',
            unit: 'tablet',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject a missing unit', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject an empty unit', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            unit: '',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject a whitespace-only unit', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            unit: '   ',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject a missing selling price', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            unit: 'tablet',
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('POST /api/medicines should reject a whitespace-only medicine name', async (api) => {
    const response = await api
        .post('/api/medicines')
        .send({
            name: '   ',
            brand: 'Test Brand',
            category_id: 1,
            unit: 'tablet',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('GET /api/medicines should return all medicines', async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;
    let medicineId;

    try {
        const categoryResponse = await api
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category for medicine GET test'
            });

        const categoryId = categoryResponse.body.category.id;

        const medicineResponse = await api
            .post('/api/medicines')
            .send({
                name: medicineName,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        medicineId = medicineResponse.body.medicine.id;

        const response = await api
            .get('/api/medicines');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));
        assert.ok(
            response.body.some(medicine => medicine.name === medicineName)
        );
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

testWithAdmin('GET /api/medicines/:id should return a medicine', async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;
    let medicineId;

    try {
        const categoryResponse = await api
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category for medicine GET by ID test'
            });

        const categoryId = categoryResponse.body.category.id;

        const medicineResponse = await api
            .post('/api/medicines')
            .send({
                name: medicineName,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        medicineId = medicineResponse.body.medicine.id;

        const response = await api
            .get(`/api/medicines/${medicineId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.name, medicineName);
        assert.equal(response.body.brand, 'Test Brand');
        assert.equal(response.body.category_id, categoryId);
        assert.equal(response.body.unit, 'tablet');
        assert.equal(Number(response.body.selling_price), 10);
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

testWithAdmin('GET /api/medicines/:id should return 404 for a nonexistent medicine', async (api) => {
    const response = await api
        .get('/api/medicines/999999');

    assert.equal(response.status, 404);
});

testWithAdmin('GET /api/medicines/:id should reject an invalid ID', async (api) => {
    const response = await api
        .get('/api/medicines/abc');

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/medicines/:id should update a medicine', async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;
    let medicineId;

    try {
        const categoryResponse = await api
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category for medicine update test'
            });

        const categoryId = categoryResponse.body.category.id;

        const medicineResponse = await api
            .post('/api/medicines')
            .send({
                name: medicineName,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        medicineId = medicineResponse.body.medicine.id;

        const updatedName = `${medicineName} Updated`;

        const response = await api
            .put(`/api/medicines/${medicineId}`)
            .send({
                name: updatedName,
                brand: 'Updated Brand',
                category_id: categoryId,
                unit: 'capsule',
                selling_price: 15,
                prescription_required: true,
                is_active: true
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.message, 'Medicine updated successfully');
        assert.equal(response.body.medicine.name, updatedName);
        assert.equal(response.body.medicine.brand, 'Updated Brand');
        assert.equal(response.body.medicine.unit, 'capsule');
        assert.equal(Number(response.body.medicine.selling_price), 15);
        assert.equal(response.body.medicine.prescription_required, true);
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

testWithAdmin('PUT /api/medicines/:id should return 404 for a nonexistent medicine', async (api) => {
    const response = await api
        .put('/api/medicines/999999')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            unit: 'tablet',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 404);
});

testWithAdmin('PUT /api/medicines/:id should reject an invalid ID', async (api) => {
    const response = await api
        .put('/api/medicines/abc')
        .send({
            name: 'Test Medicine',
            brand: 'Test Brand',
            category_id: 1,
            unit: 'tablet',
            selling_price: 10,
            prescription_required: false,
            is_active: true
        });

    assert.equal(response.status, 400);
});

testWithAdmin('PUT /api/medicines/:id should reject an empty medicine name', async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;
    let medicineId;

    try {
        const categoryResponse = await api
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category for invalid medicine update test'
            });

        assert.equal(categoryResponse.status, 201);
        const categoryId = categoryResponse.body.category.id;

        const medicineResponse = await api
            .post('/api/medicines')
            .send({
                name: medicineName,
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        const response = await api
            .put(`/api/medicines/${medicineId}`)
            .send({
                name: '',
                brand: 'Test Brand',
                category_id: categoryId,
                unit: 'tablet',
                selling_price: 10,
                prescription_required: false,
                is_active: true
            });

        assert.equal(response.status, 400);
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
            );
        }

        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

testWithAdmin("PUT /api/medicines/:id should reject a nonexistent category ID", async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;

    let categoryId;
    let medicineId;

    try {
        const categoryResponse = await api
            .post("/api/categories")
            .send({ name: categoryName });

        assert.equal(categoryResponse.status, 201);
        categoryId = categoryResponse.body.category.id;

        const medicineResponse = await api
            .post("/api/medicines")
            .send({
                name: medicineName,
                brand: "Test Brand",
                category_id: categoryId,
                selling_price: 10,
                unit: "tablet",
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        const response = await api
            .put(`/api/medicines/${medicineId}`)
            .send({
                name: medicineName,
                brand: "Test Brand",
                category_id: 999999,
                selling_price: 10,
                unit: "tablet",
            });

        assert.equal(response.status, 404);
    } finally {
        if (medicineId) {
            await pool.query("DELETE FROM medicines WHERE id = $1", [
                medicineId,
            ]);
        }

        if (categoryId) {
            await pool.query("DELETE FROM categories WHERE id = $1", [
                categoryId,
            ]);
        }
    }
});

testWithAdmin("PUT /api/medicines/:id should reject a negative selling price", async (api) => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;

    let categoryId;
    let medicineId;

    try {
        const categoryResponse = await api
            .post("/api/categories")
            .send({ name: categoryName });

        assert.equal(categoryResponse.status, 201);
        categoryId = categoryResponse.body.category.id;

        const medicineResponse = await api
            .post("/api/medicines")
            .send({
                name: medicineName,
                brand: "Test Brand",
                category_id: categoryId,
                selling_price: 10,
                unit: "tablet",
            });

        assert.equal(medicineResponse.status, 201);
        medicineId = medicineResponse.body.medicine.id;

        const response = await api
            .put(`/api/medicines/${medicineId}`)
            .send({
                name: medicineName,
                brand: "Test Brand",
                category_id: categoryId,
                selling_price: -10,
                unit: "tablet",
            });

        assert.equal(response.status, 400);
    } finally {
        if (medicineId) {
            await pool.query("DELETE FROM medicines WHERE id = $1", [
                medicineId,
            ]);
        }

        if (categoryId) {
            await pool.query("DELETE FROM categories WHERE id = $1", [
                categoryId,
            ]);
        }
    }
});

testWithAdmin('DELETE /api/medicines/:id should delete a medicine', async (api) => {
    const categoryName = `Delete Medicine Test Category ${Date.now()}`;
    const medicineName = `Delete Medicine Test ${Date.now()}`;
    let categoryId;
    let medicineId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [categoryName]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (name, category_id, unit, selling_price)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [medicineName, categoryId, 'tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        const response = await api
            .delete(`/api/medicines/${medicineId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.message, 'Medicine deleted successfully');
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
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

testWithAdmin('DELETE /api/medicines/:id should return 404 for a nonexistent medicine', async (api) => {
    const categoryName = `Delete Not Found Test Category ${Date.now()}`;
    const medicineName = `Delete Not Found Test Medicine ${Date.now()}`;
    let categoryId;
    let medicineId;

    try {
        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [categoryName]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (name, category_id, unit, selling_price)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [medicineName, categoryId, 'tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        const firstResponse = await api
            .delete(`/api/medicines/${medicineId}`);

        assert.equal(firstResponse.status, 200);

        const secondResponse = await api
            .delete(`/api/medicines/${medicineId}`);

        assert.equal(secondResponse.status, 404);
    } finally {
        if (medicineId) {
            await pool.query(
                'DELETE FROM medicines WHERE id = $1',
                [medicineId]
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

testWithAdmin('DELETE /api/medicines/:id should reject an invalid ID', async (api) => {
    const response = await api
        .delete('/api/medicines/abc');

    assert.equal(response.status, 400);
});

testWithAdmin('DELETE /api/medicines/:id should return 409 if medicine is referenced by a purchase', async (api) => {
    const uniqueId = Date.now();

    const supplierName = `Delete Conflict Test Supplier ${uniqueId}`;
    const categoryName = `Delete Conflict Test Category ${uniqueId}`;
    const medicineName = `Delete Conflict Test Medicine ${uniqueId}`;
    const invoiceNumber = `TEST-DELETE-${uniqueId}`;

    let supplierId;
    let categoryId;
    let medicineId;
    let purchaseId;

    try {
        const supplierResult = await pool.query(
            `INSERT INTO suppliers (name)
             VALUES ($1)
             RETURNING id`,
            [supplierName]
        );

        supplierId = supplierResult.rows[0].id;

        const categoryResult = await pool.query(
            `INSERT INTO categories (name)
             VALUES ($1)
             RETURNING id`,
            [categoryName]
        );

        categoryId = categoryResult.rows[0].id;

        const medicineResult = await pool.query(
            `INSERT INTO medicines (name, category_id, unit, selling_price)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [medicineName, categoryId, 'tablet', 10]
        );

        medicineId = medicineResult.rows[0].id;

        const purchaseResult = await pool.query(
            `INSERT INTO purchases (supplier_id, purchase_date, invoice_number, total_amount)
             VALUES ($1, CURRENT_DATE, $2, $3)
             RETURNING id`,
            [supplierId, invoiceNumber, 10]
        );

        purchaseId = purchaseResult.rows[0].id;

        await pool.query(
            `INSERT INTO purchase_items
                (purchase_id, medicine_id, batch_number, expiry_date,
                 quantity_received, quantity_available, unit_cost)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [purchaseId, medicineId, `TEST-BATCH-${uniqueId}`, '2099-12-31', 10, 10, 1]
        );

        const response = await api
            .delete(`/api/medicines/${medicineId}`);

        assert.equal(response.status, 409);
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

        if (categoryId) {
            await pool.query(
                'DELETE FROM categories WHERE id = $1',
                [categoryId]
            );
        }

        if (supplierId) {
            await pool.query(
                'DELETE FROM suppliers WHERE id = $1',
                [supplierId]
            );
        }
    }
});