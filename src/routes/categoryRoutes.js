const express = require('express');
const router = express.Router();

const {
    getCategories,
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

/**
 * @swagger
 * tags:
 *   name: Categories
 *   description: Category management endpoints
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Category:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 2
 *         name:
 *           type: string
 *           example: Antivirals
 *         description:
 *           type: string
 *           nullable: true
 *           example: Medicines used to treat viral infections
 *
 *     CategoryInput:
 *       type: object
 *       required:
 *         - name
 *       additionalProperties: false
 *       properties:
 *         name:
 *           type: string
 *           minLength: 1
 *           example: Antivirals
 *         description:
 *           type: string
 *           example: Medicines used to treat viral infections
 *
 *     CategoryResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Category created successfully
 *         category:
 *           $ref: '#/components/schemas/Category'
 *
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Category not found
 */

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: Get all categories
 *     description: Accessible by admin, pharmacist, and cashier.
 *     tags: [Categories]
 *     responses:
 *       200:
 *         description: Categories retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Category'
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Insufficient permissions
 */
router.get(
    '/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getCategories
);

/**
 * @swagger
 * /api/categories/{id}:
 *   get:
 *     summary: Get a category by ID
 *     description: Accessible by admin, pharmacist, and cashier.
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive category ID
 *         example: "2"
 *     responses:
 *       200:
 *         description: Category retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Category'
 *       400:
 *         description: Invalid category ID
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Category not found
 */
router.get(
    '/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getCategoryByIdSchema),
    getCategoryById
);

/**
 * @swagger
 * /api/categories:
 *   post:
 *     summary: Create a category
 *     description: Admin only.
 *     tags: [Categories]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CategoryInput'
 *     responses:
 *       201:
 *         description: Category created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryResponse'
 *       400:
 *         description: Invalid request body or category name
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Admin role required
 *       409:
 *         description: Category name already exists
 */
router.post(
    '/',
    authenticate,
    authorizeRoles('admin'),
    validate(createCategorySchema),
    createCategory
);

/**
 * @swagger
 * /api/categories/{id}:
 *   put:
 *     summary: Update a category
 *     description: Admin only.
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive category ID
 *         example: "2"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CategoryInput'
 *     responses:
 *       200:
 *         description: Category updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryResponse'
 *       400:
 *         description: Invalid category ID or request body
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Admin role required
 *       404:
 *         description: Category not found
 *       409:
 *         description: Category name already exists
 */
router.put(
    '/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(updateCategorySchema),
    updateCategory
);

/**
 * @swagger
 * /api/categories/{id}:
 *   delete:
 *     summary: Delete a category
 *     description: Admin only. A category associated with medicines cannot be deleted.
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive category ID
 *         example: "2"
 *     responses:
 *       200:
 *         description: Category deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryResponse'
 *       400:
 *         description: Invalid category ID
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Admin role required
 *       404:
 *         description: Category not found
 *       409:
 *         description: Category is associated with medicines
 */
router.delete(
    '/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(deleteCategorySchema),
    deleteCategory
);

module.exports = router;
