const test = require('node:test');
const assert =require('node:assert/strict');
const request = require('supertest');

const app = require('../../app');
const pool = require('../../config/db');


test('POST /api/categories/ should create category',async()=>{
    const categoryName = `test category ${Date.now()}`;

    try{
        const response = await request (app)
            .post('/api/categories')
            .send({
                name:categoryName,
                description:'Created through automated testing'
            });
        //debug purpose:console.log('Response body:', response.body);
        assert.equal(response.status,201);
        assert.equal(response.body.category.name,categoryName);
        assert.equal(
            response.body.category.description,
            'Created through automated testing'
        );
        assert.equal(response.body.message, 'Category created successfully');
    } finally {
        await pool.query(
            'DELETE FROM categories WHERE name =$1',
            [categoryName]
        );
    }
});

test('POST /api/categories should reject an empty category name', async()=>{
    const response = await request(app)
        .post('/api/categories')
        .send({
            name:'',
            description: 'Invalid category'
        });

    assert.equal(response.status,400);
});

test('POST /api/categories should reject a duplicate category name',async()=>{
    const categoryName=`Duplicate Category${Date.now()}`;

    try{
        const firstResponse = await request(app)
            .post('/api/categories')
            .send({
                name:categoryName,
                description:'First category'
            });
        
        assert.equal(firstResponse.status,201);

        const secondResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description:'Duplicate category'
            });
        assert.equal(secondResponse.status,409);
        assert.equal(
            secondResponse.body.message,
            'Category name already exists'
        );
    } finally{
        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

test('GET /api/categories should return all categories', async () => {
    const categoryName = `GET Test Category ${Date.now()}`;

    try {
        const createResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Created for GET integration test'
            });

        assert.equal(createResponse.status, 201);

        const response = await request(app)
            .get('/api/categories');

        assert.equal(response.status, 200);
        assert.ok(Array.isArray(response.body));

        const category = response.body.find(
            (item) => item.name === categoryName
        );

        assert.ok(category);
        assert.equal(category.name, categoryName);
        assert.equal(
            category.description,
            'Created for GET integration test'
        );
    } finally {
        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

test('GET /api/categories/:id should return a category',async()=>{
    const categoryName = `ID Test Category ${Date.now()}`;

    try{
        const createResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Created for ID integration test'
            });
        assert.equal(createResponse.status,201);

        const categoryId = createResponse.body.category.id;

        const response = await request(app)
            .get(`/api/categories/${categoryId}`);
        //debud : console.log('GET category by ID response:', response.body);
        assert.equal(response.status,200);
        assert.equal(response.body.id,categoryId);
        assert.equal(response.body.name,categoryName);
        assert.equal(
            response.body.description,
            'Created for ID integration test'
        );
    } finally{
        await pool.query(
            'DELETE FROM categories Where name = $1',
            [categoryName]
        );
    }
});

test('GET /api/categories/:id should return 404 for a nonexistent category',async()=>{
    const response = await request(app)
        .get('/api/categories/999999999');
    assert.equal(response.status,404);
});

test('GET /api/categories/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .get('/api/categories/abc');

    assert.equal(response.status, 400);
});

test('PUT /api/categories/:id should update a category', async () => {
    const categoryName = `Upadate Test Category ${Date.now()}`;

    try{
        const createResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description:'Orignal description'
            });
        assert.equal(createResponse.status,201);

        const categoryId = createResponse.body.category.id;

        const response = await request(app)
            .put(`/api/categories/${categoryId}`)
            .send({
                name: `${categoryName} Updated`,
                description: 'Updated description'
            });
        // debug: console.log('PUT category response:', response.body);
        assert.equal(response.status,200);
        assert.equal(
            response.body.message,
            'Category updated successfully'
        );

        assert.equal(
            response.body.category.id,
            categoryId
        );

        assert.equal(
            response.body.category.name,
            `${categoryName} Updated`
        );

        assert.equal(
            response.body.category.description,
            'Updated description'
        );
    }finally{
        await pool.query(
            `DELETE FROM categories WHERE name = $1`,
            [`${categoryName} Updated`]
        );

        await pool.query(
            `DELETE FROM categories Where name =$1`,
            [categoryName]
        );
    }
});

test('PUT /api/categories/:id should return 404 for a nonexistent category',async()=>{
    const response = await request(app)
        .put('/api/categories/9999999')
        .send({
            name:'Nonexistent Category',
            description: 'this category doesnot exist'
        })

    assert.equal(response.status,404);
});

test('PUT /api/categories/:id should reject an invalid ID',async()=>{
    const response = await request(app)
        .put('/api/categories/abc')
        .send({
            name: 'Invalid ID Category',
            description: 'this request uses an invaild ID'
        });
    
    assert.equal(response.status,400);
});

test('PUT /api/categories/:id should reject a duplicate category name', async () => {
    const categoryName1 = `Test Category A ${Date.now()}`;
    const categoryName2 = `Test Category B ${Date.now()}`;
    let categoryId1;

    try {
        const createResponse1 = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName1,
                description: 'First test category'
            });

        assert.equal(createResponse1.status, 201);
        categoryId1 = createResponse1.body.category.id;

        const createResponse2 = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName2,
                description: 'Second test category'
            });

        assert.equal(createResponse2.status, 201);

        const response = await request(app)
            .put(`/api/categories/${categoryId1}`)
            .send({
                name: categoryName2,
                description: 'Updated description'
            });

        assert.equal(response.status, 409);
    } finally {
        await pool.query(
            'DELETE FROM categories WHERE name = $1 OR name = $2',
            [categoryName1, categoryName2]
        );
    }
});

test('PUT /api/categories/:id should reject an empty category name', async () => {
    const categoryName = `Test Category ${Date.now()}`;

    try {
        const createResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category created for empty name update test'
            });

        const categoryId = createResponse.body.category.id;

        const response = await request(app)
            .put(`/api/categories/${categoryId}`)
            .send({
                name: '',
                description: 'Updated description'
            });

        assert.equal(response.status, 400);
    } finally {
        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

test('DELETE /api/categories/:id should delete a category', async () => {
    const categoryName = `Test Category ${Date.now()}`;

    try {
        const createResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category created for delete test'
            });

        const categoryId = createResponse.body.category.id;

        const response = await request(app)
            .delete(`/api/categories/${categoryId}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.message, 'Category deleted successfully');
    } finally {
        await pool.query(
            'DELETE FROM categories WHERE name = $1',
            [categoryName]
        );
    }
});

test('DELETE /api/categories/:id should return 404 for a nonexistent category', async () => {
    const response = await request(app)
        .delete('/api/categories/999999999');

    assert.equal(response.status, 404);
});

test('DELETE /api/categories/:id should reject an invalid ID', async () => {
    const response = await request(app)
        .delete('/api/categories/abc');

    assert.equal(response.status, 400);
});

test('DELETE /api/categories/:id should return 409 if category is referenced by a medicine', async () => {
    const categoryName = `Test Category ${Date.now()}`;
    const medicineName = `Test Medicine ${Date.now()}`;
    let medicineId;

    try {
        const createCategoryResponse = await request(app)
            .post('/api/categories')
            .send({
                name: categoryName,
                description: 'Category created for delete conflict test'
            });

        assert.equal(createCategoryResponse.status, 201);
        const categoryId = createCategoryResponse.body.category.id;

        const createMedicineResponse = await request(app)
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

        assert.equal(createMedicineResponse.status, 201);
        medicineId = createMedicineResponse.body.medicine.id;

        const response = await request(app)
            .delete(`/api/categories/${categoryId}`);

        assert.equal(response.status, 409);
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
