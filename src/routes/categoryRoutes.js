const express = require('express');
const router = express.Router();


const {getCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    deleteCategory
} = require('../controllers/categoryController');

const validate = require('../middleware/validate');

const {
    getCategoryByIdSchema,
    createCategorySchema,
    updateCategorySchema,
    deleteCategorySchema
} = require('../validation/categorySchemas');

router.get('/',getCategories);
router.get('/:id', validate(getCategoryByIdSchema), getCategoryById);
router.post('/', validate(createCategorySchema), createCategory);
router.put('/:id', validate(updateCategorySchema), updateCategory);
router.delete('/:id', validate(deleteCategorySchema), deleteCategory);

module.exports = router;
