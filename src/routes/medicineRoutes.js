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

router.get('/', getMedicines);
router.get('/:id', validate(getMedicineByIdSchema), getMedicineById);
router.post('/', validate(createMedicineSchema), CreateMedicine);
router.put('/:id', validate(updateMedicineSchema), updateMedicine);
router.delete('/:id', validate(deleteMedicineSchema), deleteMedicine);

module.exports = router;
