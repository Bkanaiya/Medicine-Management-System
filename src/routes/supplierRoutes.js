const express = require('express');
const router = express.Router();

const {
    getSuppliers,
    getSupplierById,
    createSupplier,
    updateSupplier,
    deleteSupplier
} = require('../controllers/supplierController');

const validate = require('../middleware/validate');

const {
    getSupplierByIdSchema,
    createSupplierSchema,
    updateSupplierSchema,
    deleteSupplierSchema
} = require('../validation/supplierSchemas');

router.get('/', getSuppliers);
router.get('/:id', validate(getSupplierByIdSchema), getSupplierById);
router.post('/', validate(createSupplierSchema), createSupplier);
router.put('/:id', validate(updateSupplierSchema), updateSupplier);
router.delete('/:id', validate(deleteSupplierSchema), deleteSupplier);

module.exports = router;