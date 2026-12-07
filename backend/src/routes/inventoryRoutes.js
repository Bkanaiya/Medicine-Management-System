
const express = require('express');
const router = express.Router();

const {
    getInventory,
    getInventoryById,
    getLowStockInventory,
    getExpiringInventory,
    getExpiredInventory
} = require('../controllers/inventoryController');

const validate = require('../middleware/validate');

const {
    getInventoryByIdSchema,
    getExpiringInventorySchema
} = require('../validation/inventorySchemas');

const authenticate = require('../middleware/authenticate');
const authorizeRoles = require('../middleware/authorizeRoles');

/**
 * @swagger
 * tags:
 *   name: Inventory
 *   description: Inventory monitoring and stock management
 *
 * components:
 *   schemas:
 *     InventoryItem:
 *       type: object
 *       properties:
 *         purchase_item_id:
 *           type: integer
 *           example: 1
 *         medicine_id:
 *           type: integer
 *           example: 3
 *         medicine_name:
 *           type: string
 *           example: Digene
 *         brand:
 *           type: string
 *           nullable: true
 *           example: Abbott
 *         unit:
 *           type: string
 *           example: Tablet
 *         batch_number:
 *           type: string
 *           example: DIG-2026-001
 *         expiry_date:
 *           type: string
 *           format: date
 *           example: '2027-12-31'
 *         quantity_received:
 *           type: integer
 *           example: 100
 *         quantity_available:
 *           type: integer
 *           example: 75
 *         unit_cost:
 *           type: number
 *           example: 5.00
 *         selling_price:
 *           type: number
 *           example: 8.50
 *
 *     LowStockItem:
 *       type: object
 *       properties:
 *         medicine_id:
 *           type: integer
 *           example: 3
 *         medicine_name:
 *           type: string
 *           example: Digene
 *         brand:
 *           type: string
 *           nullable: true
 *           example: Abbott
 *         unit:
 *           type: string
 *           example: Tablet
 *         reorder_level:
 *           type: integer
 *           example: 20
 *         total_stock:
 *           type: integer
 *           example: 10
 *
 *     InventoryError:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Invalid inventory ID
 */

/**
 * @swagger
 * /api/inventory:
 *   get:
 *     summary: Get all inventory
 *     description: Retrieves all medicine batches with their available stock and pricing information.
 *     tags: [Inventory]
 *     responses:
 *       200:
 *         description: Inventory retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/InventoryItem'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getInventory
);

/**
 * @swagger
 * /api/inventory/low-stock:
 *   get:
 *     summary: Get low-stock inventory
 *     description: >
 *       Retrieves medicines whose total non-expired available stock
 *       is less than or equal to their reorder level.
 *     tags: [Inventory]
 *     responses:
 *       200:
 *         description: Low-stock inventory retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/LowStockItem'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/low-stock',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getLowStockInventory
);

/**
 * @swagger
 * /api/inventory/expiring:
 *   get:
 *     summary: Get expiring inventory
 *     description: >
 *       Retrieves medicine batches expiring within the specified number
 *       of days. Defaults to 30 days and excludes batches with zero stock.
 *     tags: [Inventory]
 *     parameters:
 *       - in: query
 *         name: days
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 3650
 *           default: 30
 *         description: Number of days within which batches will expire.
 *         example: 60
 *     responses:
 *       200:
 *         description: Expiring inventory retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/InventoryItem'
 *       400:
 *         description: Invalid days parameter
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InventoryError'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/expiring',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getExpiringInventorySchema),
    getExpiringInventory
);

/**
 * @swagger
 * /api/inventory/expired:
 *   get:
 *     summary: Get expired inventory
 *     description: >
 *       Retrieves medicine batches whose expiry date is before the current
 *       date and whose available stock is greater than zero.
 *     tags: [Inventory]
 *     responses:
 *       200:
 *         description: Expired inventory retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/InventoryItem'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 */
router.get('/expired',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    getExpiredInventory
);

/**
 * @swagger
 * /api/inventory/{id}:
 *   get:
 *     summary: Get inventory item by ID
 *     description: Retrieves inventory details for a specific purchase batch.
 *     tags: [Inventory]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^\d+$'
 *         description: Positive inventory purchase-item ID
 *         example: '1'
 *     responses:
 *       200:
 *         description: Inventory item retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InventoryItem'
 *       400:
 *         description: Invalid inventory ID
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InventoryError'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Inventory item not found
 */
router.get('/:id',
    authenticate,
    authorizeRoles('admin', 'pharmacist', 'cashier'),
    validate(getInventoryByIdSchema),
    getInventoryById
);

module.exports = router;
