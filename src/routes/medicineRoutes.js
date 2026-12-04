const express = require('express');
const router = express.Router();

const {
    getMedicines,
    getMedicineById,
    CreateMedicine,
    updateMedicine,
    deleteMedicine
} = require('../controllers/medicineController');

const validate = require('../middleware/validate');

const {
    createMedicineSchema,
    updateMedicineSchema,
    getMedicineByIdSchema,
    deleteMedicineSchema
} = require('../validation/medicineSchemas');

const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

/**
 * @swagger
 * tags:
 *   name: Medicines
 *   description: Medicine management endpoints
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Medicine:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         name:
 *           type: string
 *           example: Acyclovir
 *         brand:
 *           type: string
 *           nullable: true
 *           example: Zovirax
 *         category_id:
 *           type: integer
 *           example: 2
 *         category_name:
 *           type: string
 *           example: Antivirals
 *         unit:
 *           type: string
 *           example: Tablet
 *         selling_price:
 *           type: number
 *           example: 5.5
 *         prescription_required:
 *           type: boolean
 *           example: true
 *         is_active:
 *           type: boolean
 *           example: true
 *
 *     MedicineInput:
 *       type: object
 *       required:
 *         - name
 *         - category_id
 *         - unit
 *         - selling_price
 *       additionalProperties: false
 *       properties:
 *         name:
 *           type: string
 *           minLength: 1
 *           example: Acyclovir
 *         brand:
 *           type: string
 *           example: Zovirax
 *         category_id:
 *           type: integer
 *           minimum: 1
 *           example: 2
 *         unit:
 *           type: string
 *           minLength: 1
 *           example: Tablet
 *         selling_price:
 *           type: number
 *           minimum: 0
 *           example: 5.5
 *         prescription_required:
 *           type: boolean
 *           example: true
 *         is_active:
 *           type: boolean
 *           example: true
 *
 *     MedicineResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Medicine created successfully
 *         medicine:
 *           $ref: '#/components/schemas/Medicine'
 *
 *     MedicineError:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Medicine not found
 */

/**
 * @swagger
 * /api/medicines:
 *   get:
 *     summary: Get all medicines
 *     description: Accessible by admin, pharmacist, and cashier.
 *     tags: [Medicines]
 *     responses:
 *       200:
 *         description: Medicines retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Medicine'
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Insufficient permissions
 */
router.get(
    '/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getMedicines
);

/**
 * @swagger
 * /api/medicines/{id}:
 *   get:
 *     summary: Get a medicine by ID
 *     description: Accessible by admin, pharmacist, and cashier.
 *     tags: [Medicines]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive medicine ID
 *         example: "1"
 *     responses:
 *       200:
 *         description: Medicine retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Medicine'
 *       400:
 *         description: Invalid medicine ID
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Medicine not found
 */
router.get(
    '/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getMedicineByIdSchema),
    getMedicineById
);

/**
 * @swagger
 * /api/medicines:
 *   post:
 *     summary: Create a medicine
 *     description: Accessible by admin and pharmacist.
 *     tags: [Medicines]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MedicineInput'
 *     responses:
 *       201:
 *         description: Medicine created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MedicineResponse'
 *       400:
 *         description: Invalid request body or medicine data
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Admin or pharmacist role required
 *       404:
 *         description: Category not found
 */
router.post(
    '/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(createMedicineSchema),
    CreateMedicine
);

/**
 * @swagger
 * /api/medicines/{id}:
 *   put:
 *     summary: Update a medicine
 *     description: Accessible by admin and pharmacist. All required input fields must be provided.
 *     tags: [Medicines]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive medicine ID
 *         example: "1"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MedicineInput'
 *     responses:
 *       200:
 *         description: Medicine updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MedicineResponse'
 *       400:
 *         description: Invalid medicine ID or medicine data
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Admin or pharmacist role required
 *       404:
 *         description: Medicine or category not found
 */
router.put(
    '/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(updateMedicineSchema),
    updateMedicine
);

/**
 * @swagger
 * /api/medicines/{id}:
 *   delete:
 *     summary: Delete a medicine
 *     description: Admin only. A medicine referenced by purchase records cannot be deleted.
 *     tags: [Medicines]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive medicine ID
 *         example: "1"
 *     responses:
 *       200:
 *         description: Medicine deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MedicineResponse'
 *       400:
 *         description: Invalid medicine ID
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Admin role required
 *       404:
 *         description: Medicine not found
 *       409:
 *         description: Medicine is referenced by purchase records
 */
router.delete(
    '/:id',
    authenticate,
    authorizeRoles('admin'),
    validate(deleteMedicineSchema),
    deleteMedicine
);

module.exports = router;
