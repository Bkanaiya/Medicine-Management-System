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
const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

// View suppliers: Admin, Pharmacist
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    getSuppliers
);

router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(getSupplierByIdSchema),
    getSupplierById
);

// Manage suppliers: Admin only
router.post('/',
    authenticate,
    authorizeRoles('admin'),
    validate(createSupplierSchema),
    createSupplier
);

router.put('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(updateSupplierSchema),
    updateSupplier
);

router.delete('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(deleteSupplierSchema),
    deleteSupplier
);
module.exports = router;