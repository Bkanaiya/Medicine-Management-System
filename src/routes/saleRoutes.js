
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

router.get('/', getSales);
router.get('/:id', validate(getSaleByIdSchema), getSaleById);
router.post('/', validate(createSaleSchema), createSale);

module.exports = router;
