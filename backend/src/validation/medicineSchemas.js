const { z } = require('zod');

const medicineBodySchema = z.object({
    name: z.string().trim().min(1, 'Name is required'),

    brand: z.string().optional(),

    category_id: z.number().int().positive(),

    unit: z.string().trim().min(1, 'Unit is required'),

    selling_price: z.number().finite().nonnegative(),

    prescription_required: z.boolean().optional(),

    is_active: z.boolean().optional()
});

const medicineIdParamSchema = z.object({
    id: z.string().regex(/^[1-9]\d*$/, 'Invalid medicine id')
});

const createMedicineSchema = z.object({
    body: medicineBodySchema
});

const updateMedicineSchema = z.object({
    body: medicineBodySchema,
    params: z.object({
        id: z.string().regex(/^[1-9]\d*$/, 'Invalid medicine id')
    })
});

const getMedicineByIdSchema = z.object({
    params: medicineIdParamSchema
});

const deleteMedicineSchema = z.object({
    params: medicineIdParamSchema
});

module.exports = {
    createMedicineSchema,
    updateMedicineSchema,
    getMedicineByIdSchema,
    deleteMedicineSchema
};