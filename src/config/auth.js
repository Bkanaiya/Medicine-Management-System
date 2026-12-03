const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
}

const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "1h";

module.exports = {
    jwtSecret,
    jwtExpiresIn,
};