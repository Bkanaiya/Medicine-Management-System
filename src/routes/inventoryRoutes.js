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

router.get('/', getInventory);
router.get('/low-stock', getLowStockInventory);
router.get('/expiring', validate(getExpiringInventorySchema), getExpiringInventory);
router.get('/expired', getExpiredInventory);
router.get('/:id', validate(getInventoryByIdSchema), getInventoryById);

module.exports = router;
