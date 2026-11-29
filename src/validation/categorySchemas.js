const { z } = require('zod');

const categoryIdParamSchema = z.object({
    id: z.string().regex(/^[1-9]\d*$/, 'Invalid category id')
});

const categoryBodySchema = z.object({
    name: z.string().trim().min(1, 'Category name is required'),

    description: z.string().optional()
});

const getCategoryByIdSchema = z.object({
    params: categoryIdParamSchema
});

const createCategorySchema = z.object({
    body: categoryBodySchema
});

const updateCategorySchema = z.object({
    body: categoryBodySchema,
    params: categoryIdParamSchema
});

const deleteCategorySchema = z.object({
    params: categoryIdParamSchema
});

module.exports = {
    getCategoryByIdSchema,
    createCategorySchema,
    updateCategorySchema,
    deleteCategorySchema
};
