const rateLimit =require('express-rate-limit');

const generalLimiter = rateLimit({
    windowMs: 15*60*1000,
    limit:100,
    skip: (req) => process.env.NODE_ENV === 'test',
    standardHeaders:true,
    legacyHeaders:false,
    message:{
        message:'Too many requests. Please try again later.'
    }
});

module.exports = generalLimiter;