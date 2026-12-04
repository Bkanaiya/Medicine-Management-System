const swaggerJsdoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.0',

        info: {
            title: 'Medicine Management System API',
            version: '1.0.0',
            description:
                'REST API documentation for the Medicine Management System, including authentication, role-based authorization, medicine management, purchases, sales, and inventory.',
        },

        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Local development server',
            },
        ],

        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Enter your JWT access token.',
                },
            },
        },

        security: [
            {
                bearerAuth: [],
            },
        ],
    },

    apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
