
const { z } = require('zod');

const saleIdParamSchema = z.object({
    id: z.string().regex(/^[1-9]\d*$/, 'Invalid sale id')
});

const saleItemSchema = z.object({
    purchase_item_id: z.number().int().positive(),
    quantity: z.number().int().positive()
});

const saleBodySchema = z.object({
    payment_method: z.string()
        .trim()
        .min(1, 'Payment method is required')
        .max(30, 'Payment method cannot exceed 30 characters'),

    items: z.array(saleItemSchema)
        .min(1, 'At least one sale item is required')
        .refine(
            (items) => {
                const ids = items.map(
                    (item) => item.purchase_item_id
                );

                return new Set(ids).size === ids.length;
            },
            'Duplicate purchase item IDs are not allowed'
        )
});

const getSaleByIdSchema = z.object({
    params: saleIdParamSchema
});

const createSaleSchema = z.object({
    body: saleBodySchema
});

module.exports = {
    getSaleByIdSchema,
    createSaleSchema
};
