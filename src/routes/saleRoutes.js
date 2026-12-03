const express = require('express');
const router = express.Router();

const {
    getSales,
    getSaleById,
    createSale
} = require('../controllers/saleController');

const validate = require('../middleware/validate');

const {
    getSaleByIdSchema,
    createSaleSchema
} = require('../validation/saleSchemas');
const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

// View sales: Admin, Pharmacist, Cashier
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getSales
);

router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getSaleByIdSchema),
    getSaleById
);

// Create sale: Admin, Pharmacist, Cashier
router.post('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(createSaleSchema),
    createSale
);
module.exports = router;
