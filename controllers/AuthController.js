const { User } = require('../models');
const { comparePassword } = require('../helpers/bcrypt');
const { signToken } = require('../helpers/jwt');
const { OAuth2Client } = require('google-auth-library');

class AuthController {
  static async register(req, res, next) {
    try {
      const { name, email, password } = req.body;
      const user = await User.create({ name, email, password, role: 'admin' });
      res.status(201).json({ id: user.id, email: user.email });
    } catch (err) {
      console.log(err);
      next(err);
    }
  }

  static async login(req, res, next) {
    try {
      const { email, password } = req.body;
      if (!email || !password) throw { name: 'InvalidCredentials' };
      
      const user = await User.findOne({ where: { email } });
      if (!user) throw { name: 'InvalidCredentials' };
      
      const isValid = comparePassword(password, user.password);
      if (!isValid) throw { name: 'InvalidCredentials' };
      
      const access_token = signToken({ id: user.id, email: user.email });
      res.status(200).json({ access_token, isPro: user.isPro });
    } catch (err) {
      next(err);
    }
  }

  static async googleLogin(req, res, next) {
    try {
      // Read token from req.body as sent by the client
      const { googleToken } = req.body;
      if (!googleToken) throw { name: 'InvalidCredentials' };
      
      const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
      const ticket = await client.verifyIdToken({
        idToken: googleToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      const email = payload.email;
      const name = payload.name || 'Google User';

      let user = await User.findOne({ where: { email } });
      if (!user) {
        user = await User.create({
          email,
          name,
          password: 'google-login-' + Date.now(),
          role: 'admin',
          googleId: payload.sub
        });
      }
      
      const access_token = signToken({ id: user.id, email: user.email });
      res.status(200).json({ access_token, isPro: user.isPro });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = AuthController;
