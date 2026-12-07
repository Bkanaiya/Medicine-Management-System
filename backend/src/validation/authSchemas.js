const { z } = require('zod');

const registerBodySchema = z.object({
    full_name: z.string()
        .trim()
        .min(1, 'Full name is required')
        .max(100, 'Full name cannot exceed 100 characters'),

    email: z.string()
        .trim()
        .email('Invalid email address')
        .max(255, 'Email cannot exceed 255 characters'),

    password: z.string()
        .min(8, 'Password must contain at least 8 characters')
        .refine(
            (value) => Buffer.byteLength(value, 'utf8') <= 72,
            'Password cannot exceed 72 bytes'
        )
}).strict();

const loginBodySchema = z.object({
    email: z.string()
        .trim()
        .email('Invalid email address')
        .max(255, 'Email cannot exceed 255 characters'),

    password: z.string()
        .min(1, 'Password is required')
        .refine(
            (value) => Buffer.byteLength(value, 'utf8') <= 72,
            'Password cannot exceed 72 bytes'
        )
}).strict();

const registerSchema = z.object({
    body: registerBodySchema
});

const loginSchema = z.object({
    body: loginBodySchema
});

module.exports = {
    registerSchema,
    loginSchema
};