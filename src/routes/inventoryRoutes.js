const express = require('express');
const router = express.Router();

const {
    getInventory,
    getInventoryById,
    getLowStockInventory,
    getExpiringInventory,
    getExpiredInventory
} = require('../controllers/inventoryController');

const validate = require('../middleware/validate');

const {
    getInventoryByIdSchema,
    getExpiringInventorySchema
} = require('../validation/inventorySchemas');
const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

// View inventory: Admin, Pharmacist, Cashier
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getInventory
);

router.get('/low-stock',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getLowStockInventory
);

router.get('/expiring',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getExpiringInventorySchema),
    getExpiringInventory
);

router.get('/expired',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getExpiredInventory
);

router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getInventoryByIdSchema),
    getInventoryById
);
module.exports = router;
