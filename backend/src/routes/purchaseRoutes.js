
const express = require('express');
const router = express.Router();

const {
    getPurchases,
    getPurchaseById,
    createPurchase,
    updatePurchase
} = require('../controllers/purchaseController');

const validate = require('../middleware/validate');

const {
    getPurchaseByIdSchema,
    createPurchaseSchema,
    updatePurchaseSchema
} = require('../validation/purchaseSchemas');

const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

/**
 * @swagger
 * tags:
 *   name: Purchases
 *   description: Purchase and supplier invoice management
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     PurchaseItemInput:
 *       type: object
 *       required:
 *         - medicine_id
 *         - batch_number
 *         - expiry_date
 *         - quantity_received
 *         - unit_cost
 *       properties:
 *         medicine_id:
 *           type: integer
 *           minimum: 1
 *           example: 1
 *         batch_number:
 *           type: string
 *           minLength: 1
 *           example: BATCH-2026-001
 *         expiry_date:
 *           type: string
 *           format: date
 *           example: "2028-12-31"
 *         quantity_received:
 *           type: integer
 *           minimum: 1
 *           example: 100
 *         unit_cost:
 *           type: number
 *           minimum: 0
 *           example: 4.50
 *
 *     PurchaseInput:
 *       type: object
 *       required:
 *         - supplier_id
 *         - invoice_number
 *         - purchase_date
 *         - items
 *       properties:
 *         supplier_id:
 *           type: integer
 *           minimum: 1
 *           example: 1
 *         invoice_number:
 *           type: string
 *           minLength: 1
 *           example: INV-2026-001
 *         purchase_date:
 *           type: string
 *           format: date
 *           example: "2026-12-04"
 *         items:
 *           type: array
 *           minItems: 1
 *           items:
 *             $ref: '#/components/schemas/PurchaseItemInput'
 *
 *     Purchase:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         supplier_id:
 *           type: integer
 *           example: 1
 *         purchase_date:
 *           type: string
 *           format: date
 *           example: "2026-12-04"
 *         invoice_number:
 *           type: string
 *           example: INV-2026-001
 *         total_amount:
 *           type: number
 *           example: 450
 *
 *     PurchaseItem:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         purchase_id:
 *           type: integer
 *           example: 1
 *         medicine_id:
 *           type: integer
 *           example: 1
 *         medicine_name:
 *           type: string
 *           example: Acyclovir
 *         batch_number:
 *           type: string
 *           example: BATCH-2026-001
 *         expiry_date:
 *           type: string
 *           format: date
 *           example: "2028-12-31"
 *         quantity_received:
 *           type: integer
 *           example: 100
 *         quantity_available:
 *           type: integer
 *           example: 100
 *         unit_cost:
 *           type: number
 *           example: 4.50
 *
 *     PurchaseDetails:
 *       type: object
 *       properties:
 *         purchase:
 *           allOf:
 *             - $ref: '#/components/schemas/Purchase'
 *             - type: object
 *               properties:
 *                 supplier_name:
 *                   type: string
 *                   example: Sun Pharma Distributors
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/PurchaseItem'
 *
 *     PurchaseResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Purchase created successfully
 *         purchase:
 *           $ref: '#/components/schemas/Purchase'
 *
 *     PurchaseError:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Purchase not found
 */

/**
 * @swagger
 * /api/purchases:
 *   get:
 *     summary: Get all purchases
 *     description: Admin and pharmacist can view all purchases.
 *     tags: [Purchases]
 *     responses:
 *       200:
 *         description: Purchases retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 allOf:
 *                   - $ref: '#/components/schemas/Purchase'
 *                   - type: object
 *                     properties:
 *                       supplier_name:
 *                         type: string
 *                         example: Sun Pharma Distributors
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    getPurchases
);

/**
 * @swagger
 * /api/purchases/{id}:
 *   get:
 *     summary: Get purchase details by ID
 *     description: Retrieves a purchase along with its associated items.
 *     tags: [Purchases]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Purchase ID
 *     responses:
 *       200:
 *         description: Purchase details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PurchaseDetails'
 *       400:
 *         description: Invalid purchase ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Purchase not found
 */
router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(getPurchaseByIdSchema),
    getPurchaseById
);

/**
 * @swagger
 * /api/purchases:
 *   post:
 *     summary: Create a new purchase
 *     description: Creates a purchase invoice and adds its items to inventory. Admin and pharmacist can create purchases.
 *     tags: [Purchases]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PurchaseInput'
 *     responses:
 *       201:
 *         description: Purchase created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PurchaseResponse'
 *       400:
 *         description: Invalid purchase data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Supplier or medicine not found
 *       409:
 *         description: Invoice number already exists for this supplier
 */
router.post('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(createPurchaseSchema),
    createPurchase
);

/**
 * @swagger
 * /api/purchases/{id}:
 *   put:
 *     summary: Update an existing purchase
 *     description: Updates purchase details and replaces its purchase items. Admin and pharmacist can update purchases.
 *     tags: [Purchases]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Purchase ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PurchaseInput'
 *     responses:
 *       200:
 *         description: Purchase updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PurchaseResponse'
 *       400:
 *         description: Invalid purchase ID or purchase data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Purchase, supplier or medicine not found
 *       409:
 *         description: Duplicate invoice number or purchase items are referenced by another record
 */
router.put('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist'),
    validate(updatePurchaseSchema),
    updatePurchase
);

module.exports = router;
