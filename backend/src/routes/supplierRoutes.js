const express = require('express');
const router = express.Router();

const {
    getSuppliers,
    getSupplierById,
    createSupplier,
    updateSupplier,
    deleteSupplier
} = require('../controllers/supplierController');

const validate = require('../middleware/validate');

const {
    getSupplierByIdSchema,
    createSupplierSchema,
    updateSupplierSchema,
    deleteSupplierSchema
} = require('../validation/supplierSchemas');

const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

/**
 * @swagger
 * tags:
 *   name: Suppliers
 *   description: Supplier management endpoints
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Supplier:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         name:
 *           type: string
 *           example: Sun Pharma Distributors
 *         phone:
 *           type: string
 *           nullable: true
 *           example: "9876543210"
 *         email:
 *           type: string
 *           nullable: true
 *           example: supplier@example.com
 *         address:
 *           type: string
 *           nullable: true
 *           example: Chennai, Tamil Nadu
 *
 *     SupplierInput:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         name:
 *           type: string
 *           example: Sun Pharma Distributors
 *         phone:
 *           type: string
 *           example: "9876543210"
 *         email:
 *           type: string
 *           format: email
 *           example: supplier@example.com
 *         address:
 *           type: string
 *           example: Chennai, Tamil Nadu
 *
 *     SupplierResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Supplier created successfully
 *         supplier:
 *           $ref: '#/components/schemas/Supplier'
 *
 *     SupplierError:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Supplier not found
 */

/**
 * @swagger
 * /api/suppliers:
 *   get:
 *     summary: Get all suppliers
 *     description: Admin and pharmacist can view all suppliers.
 *     tags: [Suppliers]
 *     responses:
 *       200:
 *         description: List of suppliers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Supplier'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    getSuppliers
);

/**
 * @swagger
 * /api/suppliers/{id}:
 *   get:
 *     summary: Get supplier by ID
 *     tags: [Suppliers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Supplier ID
 *     responses:
 *       200:
 *         description: Supplier retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Supplier'
 *       400:
 *         description: Invalid supplier ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Supplier not found
 */
router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(getSupplierByIdSchema),
    getSupplierById
);

/**
 * @swagger
 * /api/suppliers:
 *   post:
 *     summary: Create a new supplier
 *     description: Only admin can create suppliers.
 *     tags: [Suppliers]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SupplierInput'
 *     responses:
 *       201:
 *         description: Supplier created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SupplierResponse'
 *       400:
 *         description: Invalid supplier data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.post('/',
    authenticate,
    authorizeRoles('admin'),
    validate(createSupplierSchema),
    createSupplier
);

/**
 * @swagger
 * /api/suppliers/{id}:
 *   put:
 *     summary: Update an existing supplier
 *     description: Only admin can update suppliers.
 *     tags: [Suppliers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Supplier ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SupplierInput'
 *     responses:
 *       200:
 *         description: Supplier updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SupplierResponse'
 *       400:
 *         description: Invalid supplier data or ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Supplier not found
 */
router.put('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(updateSupplierSchema),
    updateSupplier
);

/**
 * @swagger
 * /api/suppliers/{id}:
 *   delete:
 *     summary: Delete a supplier
 *     description: Only admin can delete suppliers. A supplier referenced by a purchase cannot be deleted.
 *     tags: [Suppliers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Supplier ID
 *     responses:
 *       200:
 *         description: Supplier deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SupplierResponse'
 *       400:
 *         description: Invalid supplier ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Supplier not found
 *       409:
 *         description: Supplier is referenced by a purchase
 */
router.delete('/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(deleteSupplierSchema),
    deleteSupplier
);

module.exports = router;
