
const inventoryService = require('../service/inventoryService');

const createControllerError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const getInventory = async (req, res) => {
    const inventory = await inventoryService.getInventory();
    res.status(200).json(inventory);
};

const getInventoryById = async (req, res) => {
    const { id } = req.validatedData.params;

    const inventory = await inventoryService.getInventoryById(id);

    if (!inventory) {
        throw createControllerError('Inventory item not found', 404);
    }

    res.status(200).json(inventory);
};

const getLowStockInventory = async (req, res) => {
    const inventory = await inventoryService.getLowStockInventory();
    res.status(200).json(inventory);
};

const getExpiringInventory = async (req, res) => {
    const days = req.validatedData.query.days ?? 30;

    const inventory = await inventoryService.getExpiringInventory(days);

    res.status(200).json(inventory);
};

const getExpiredInventory = async (req, res) => {
    const inventory = await inventoryService.getExpiredInventory();
    res.status(200).json(inventory);
};

module.exports = {
    getInventory,
    getInventoryById,
    getLowStockInventory,
    getExpiringInventory,
    getExpiredInventory
};
