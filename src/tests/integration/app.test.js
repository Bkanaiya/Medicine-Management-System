const test = require('node:test');
const assert = require ('node:assert/strict');
const request = require('supertest');

const app = require('../../app');

//verify that the test environment file is loaded
test('should use the test database configuration',()=>{
    assert.equal(
        process.env.DB_NAME,
        'medicine_management_test'
    );
});

//verify that express application responds correctly
test('GET / should return the server is running message',async ()=>{
    const response= await request(app).get('/');

    assert.equal(response.status,200);
    assert.equal(response.text,'Express server is running');
});