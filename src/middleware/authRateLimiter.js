const rateLimit = require ('express-rate-limit');

const loginLimiter = rateLimit({
    windowMs:15*60*1000,
    limit:5,
    skip: (req) => process.env.NODE_ENV === 'test',
    standardHeaders:true,
    legacyHeaders:false,
    message:{
        message:'Too many login attempts. Please try again later.'
    }
});

const registerLimiter = rateLimit({
    windowMs:60*60*1000,
    limit:5,
    skip: (req) => process.env.NODE_ENV === 'test',
    standardHeaders:true,
    legacyHeaders:false,
    message:{
        message:'Too many registration attempts. Please try again later.'
    }
});

module.exports={
    loginLimiter,
    registerLimiter
};