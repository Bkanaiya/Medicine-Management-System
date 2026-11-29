const { z } = require('zod');

const purchaseIdParamSchema = z.object({
    id: z.string().regex(/^[1-9]\d*$/, 'Invalid purchase id')
});

const dateSchema = z.string().refine((date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const [year, month, day] = date.split('-').map(Number);
    const parsedDate = new Date(Date.UTC(year, month - 1, day));

    return (
        parsedDate.getUTCFullYear() === year &&
        parsedDate.getUTCMonth() === month - 1 &&
        parsedDate.getUTCDate() === day
    );
}, 'Invalid date. Expected a valid YYYY-MM-DD date');

const purchaseItemSchema = z.object({
    medicine_id: z.number().int().positive(),

    batch_number: z.string().trim().min(1, 'Batch number is required'),

    expiry_date: dateSchema,

    quantity_received: z.number().int().positive(),

    unit_cost: z.number().finite().nonnegative()
});

const purchaseBodySchema = z.object({
    supplier_id: z.number().int().positive(),

    invoice_number: z.string().trim().min(1, 'Invoice number is required'),

    purchase_date: dateSchema,

    items: z.array(purchaseItemSchema).min(1, 'At least one purchase item is required')
});

const getPurchaseByIdSchema = z.object({
    params: purchaseIdParamSchema
});

const createPurchaseSchema = z.object({
    body: purchaseBodySchema
});

const updatePurchaseSchema = z.object({
    body: purchaseBodySchema,
    params: purchaseIdParamSchema
});

module.exports = {
    getPurchaseByIdSchema,
    createPurchaseSchema,
    updatePurchaseSchema
};