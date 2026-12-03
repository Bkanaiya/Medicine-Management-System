const express = require('express');
const router = express.Router();

const {
    getPurchases,
    getPurchaseById,
    createPurchase,
    updatePurchase
} = require('../controllers/purchaseController');

const validate = require('../middleware/validate');

const {
    getPurchaseByIdSchema,
    createPurchaseSchema,
    updatePurchaseSchema
} = require('../validation/purchaseSchemas');
const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

// View purchases: Admin, Pharmacist
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    getPurchases
);

router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(getPurchaseByIdSchema),
    getPurchaseById
);

// Create purchase: Admin, Pharmacist
router.post('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(createPurchaseSchema),
    createPurchase
);

// Update purchase: Admin, Pharmacist
router.put('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(updatePurchaseSchema),
    updatePurchase
);
module.exports = router;