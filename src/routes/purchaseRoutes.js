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

router.get('/', getPurchases);
router.get('/:id', validate(getPurchaseByIdSchema), getPurchaseById);
router.post('/', validate(createPurchaseSchema), createPurchase);
router.put('/:id', validate(updatePurchaseSchema), updatePurchase);

module.exports = router;