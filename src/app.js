const express = require('express');
const helmet = require('helmet');
const categoryRoutes = require('./routes/categoryRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const saleRoutes = require('./routes/saleRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const generalLimiter = require('./middleware/rateLimiter');
const { loginLimiter, registerLimiter } = require('./middleware/authRateLimiter');

const app = express();
app.set('trust proxy', 1);

// Middleware
app.use(helmet());
app.use('/api',generalLimiter);
app.post('/api/auth/login', loginLimiter);
app.post('/api/auth/register', registerLimiter);
app.use(express.json());

//Routes
app.use('/api/categories', categoryRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/auth', authRoutes);

// Swagger API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

//Root endpoint
app.get('/',(req,res)=>{
    res.send('Express server is running');
})

// 404 and Error Handling Middleware
app.use(notFound);
app.use(errorHandler);

module.exports = app;