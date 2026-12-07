
const { z } = require('zod');

const inventoryIdParamSchema = z.object({
    id: z.string().refine(
        (id) => /^\d+$/.test(id) &&
            Number.isSafeInteger(Number(id)) &&
            Number(id) > 0,
        'Invalid inventory ID'
    )
});

const expiringDaysQuerySchema = z.object({
    days: z.string()
        .regex(
            /^\d+$/,
            'Days must be a positive integer between 1 and 3650'
        )
        .transform(Number)
        .pipe(
            z.number()
                .int()
                .min(
                    1,
                    'Days must be a positive integer between 1 and 3650'
                )
                .max(
                    3650,
                    'Days must be a positive integer between 1 and 3650'
                )
        )
        .optional()
});

const getInventoryByIdSchema = z.object({
    params: inventoryIdParamSchema
});

const getExpiringInventorySchema = z.object({
    query: expiringDaysQuerySchema
});

module.exports = {
    getInventoryByIdSchema,
    getExpiringInventorySchema
};
