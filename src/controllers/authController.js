const authService = require('../service/authService');

const register = async (req, res) => {
    const user = await authService.registerUser(req.validatedData.body);

    res.status(201).json({
        message: 'User registered successfully',
        user
    });
};

const login = async (req, res) => {
    const result = await authService.loginUser(req.validatedData.body);

    res.status(200).json({
        message: 'Login successful',
        token: result.token,
        user: result.user
    });
};

module.exports = {
    register,
    login
};