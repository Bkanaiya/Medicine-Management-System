
const express = require('express');
const router = express.Router();

const {
    getSales,
    getSaleById,
    createSale
} = require('../controllers/saleController');

const validate = require('../middleware/validate');

const {
    getSaleByIdSchema,
    createSaleSchema
} = require('../validation/saleSchemas');

const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

/**
 * @swagger
 * tags:
 *   name: Sales
 *   description: Sales management and billing
 *
 * components:
 *   schemas:
 *     SaleItemInput:
 *       type: object
 *       required:
 *         - purchase_item_id
 *         - quantity
 *       properties:
 *         purchase_item_id:
 *           type: integer
 *           minimum: 1
 *           example: 1
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           example: 2
 *
 *     SaleInput:
 *       type: object
 *       required:
 *         - payment_method
 *         - items
 *       properties:
 *         payment_method:
 *           type: string
 *           minLength: 1
 *           maxLength: 30
 *           example: UPI
 *         items:
 *           type: array
 *           minItems: 1
 *           description: Duplicate purchase_item_id values are not allowed.
 *           items:
 *             $ref: '#/components/schemas/SaleItemInput'
 *
 *     Sale:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         total_amount:
 *           type: number
 *           example: 17.00
 *         payment_method:
 *           type: string
 *           example: UPI
 *
 *     SaleItem:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         sale_id:
 *           type: integer
 *           example: 1
 *         purchase_item_id:
 *           type: integer
 *           example: 1
 *         quantity:
 *           type: integer
 *           example: 2
 *         unit_price:
 *           type: number
 *           example: 8.50
 *         subtotal:
 *           type: number
 *           example: 17.00
 *         medicine_name:
 *           type: string
 *           example: Digene
 *         batch_number:
 *           type: string
 *           example: DIG-2026-001
 *         expiry_date:
 *           type: string
 *           format: date
 *           example: '2027-12-31'
 *
 *     SaleDetails:
 *       type: object
 *       properties:
 *         sale:
 *           $ref: '#/components/schemas/Sale'
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SaleItem'
 *
 *     SaleResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Sale created successfully
 *         sale:
 *           $ref: '#/components/schemas/Sale'
 *
 *     SaleError:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Insufficient stock for Digene
 */

/**
 * @swagger
 * /api/sales:
 *   get:
 *     summary: Get all sales
 *     description: Retrieves all sales with their respective item counts.
 *     tags: [Sales]
 *     responses:
 *       200:
 *         description: Sales retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 allOf:
 *                   - $ref: '#/components/schemas/Sale'
 *                   - type: object
 *                     properties:
 *                       item_count:
 *                         type: integer
 *                         example: 2
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getSales
);

/**
 * @swagger
 * /api/sales/{id}:
 *   get:
 *     summary: Get sale by ID
 *     description: Retrieves a sale along with its individual sale items.
 *     tags: [Sales]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[1-9]\d*$'
 *         description: Positive sale ID
 *         example: '1'
 *     responses:
 *       200:
 *         description: Sale details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SaleDetails'
 *       400:
 *         description: Invalid sale ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Sale not found
 */
router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getSaleByIdSchema),
    getSaleById
);

/**
 * @swagger
 * /api/sales:
 *   post:
 *     summary: Create a new sale
 *     description: >
 *       Creates a sale, calculates its total using medicine selling prices,
 *       and decreases the available stock of the selected purchase batches.
 *       Expired batches, inactive medicines, and insufficient stock are rejected.
 *     tags: [Sales]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SaleInput'
 *     responses:
 *       201:
 *         description: Sale created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SaleResponse'
 *       400:
 *         description: Invalid sale data, inactive medicine, expired batch, or insufficient stock
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SaleError'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Purchase item not found
 */
router.post('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(createSaleSchema),
    createSale
);

module.exports = router;
