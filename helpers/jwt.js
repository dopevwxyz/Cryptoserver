const jwt = require('jsonwebtoken');
const secret = process.env.JWT_SECRET || 'super_secret_key';

const signToken = (payload) => jwt.sign(payload, secret, { expiresIn: '1d' });
const verifyToken = (token) => jwt.verify(token, secret);

module.exports = { signToken, verifyToken };
