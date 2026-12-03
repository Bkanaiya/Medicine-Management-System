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
const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

// View categories: Admin, Pharmacist, Cashier
router.get('/', authenticate, authorizeRoles('admin', 'pharmacist', 'cashier'), getCategories);

router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getCategoryByIdSchema),
    getCategoryById
);

// Create category: Admin only
router.post('/',
    authenticate,
    authorizeRoles('admin'),
    validate(createCategorySchema),
    createCategory
);

// Update category: Admin only
router.put('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(updateCategorySchema),
    updateCategory
);

// Delete category: Admin only
router.delete('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(deleteCategorySchema),
    deleteCategory
);
module.exports = router;
