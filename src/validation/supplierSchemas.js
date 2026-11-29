const { z } = require('zod');

const supplierIdParamSchema = z.object({
    id: z.string().regex(/^[1-9]\d*$/, 'Invalid supplier id')
});

const supplierBodySchema = z.object({
    name: z.string().trim().min(1, 'Supplier name is required'),

    phone: z.string().optional(),

    email: z.string().email('Invalid email address').optional(),

    address: z.string().optional()
});

const getSupplierByIdSchema = z.object({
    params: supplierIdParamSchema
});

const createSupplierSchema = z.object({
    body: supplierBodySchema
});

const updateSupplierSchema = z.object({
    body: supplierBodySchema,
    params: supplierIdParamSchema
});

const deleteSupplierSchema = z.object({
    params: supplierIdParamSchema
});

module.exports = {
    getSupplierByIdSchema,
    createSupplierSchema,
    updateSupplierSchema,
    deleteSupplierSchema
};