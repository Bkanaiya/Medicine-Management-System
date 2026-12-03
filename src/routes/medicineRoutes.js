const express = require('express');
const router = express.Router();

const {
    getMedicines,
    getMedicineById,
    CreateMedicine,
    updateMedicine,
    deleteMedicine
} = require('../controllers/medicineController');

const validate = require('../middleware/validate');

const {
    createMedicineSchema,
    updateMedicineSchema,
    getMedicineByIdSchema,
    deleteMedicineSchema
} = require('../validation/medicineSchemas');
const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

// View medicines: Admin, Pharmacist, Cashier
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getMedicines
);

router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getMedicineByIdSchema),
    getMedicineById
);

// Create medicine: Admin, Pharmacist
router.post('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(createMedicineSchema),
    CreateMedicine
);

// Update medicine: Admin, Pharmacist
router.put('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(updateMedicineSchema),
    updateMedicine
);

// Delete medicine: Admin only
router.delete('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(deleteMedicineSchema),
    deleteMedicine
);
module.exports = router;
