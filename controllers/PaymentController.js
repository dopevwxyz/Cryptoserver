const axios = require('axios');
const { User } = require('../models');

class PaymentController {
  static async createXenditInvoice(req, res, next) {
    try {
      // type can be 'PRO' or 'TOPUP'
      const { price, virtualAmount, type } = req.body;
      const userId = req.user.id;

      let invoicePrice = price;
      let description = '';
      
      if (type === 'PRO') {
        invoicePrice = 150000;
        description = 'Upgrade to Pro Account';
      } else if (type === 'TOPUP') {
        if (!invoicePrice || !virtualAmount) {
          throw { name: 'BadRequest', message: 'Price and virtualAmount required for topup' };
        }
        description = `Topup Virtual Capital $${virtualAmount}`;
      } else {
        throw { name: 'BadRequest', message: 'Invalid payment type' };
      }

      const orderId = `CQ-${type}-${userId}-${Date.now()}`;
      const clientOrigin = req.headers.origin || 'http://localhost:5173';
      const successRedirectUrl = `${clientOrigin}/dashboard?payment=success&type=${type}&amount=${virtualAmount || 0}`;

      const secretKey = process.env.XENDIT_SECRET_KEY;
      const base64Key = Buffer.from(secretKey + ':').toString('base64');

      const response = await axios.post('https://api.xendit.co/v2/invoices', {
        external_id: orderId,
        amount: invoicePrice,
        payer_email: req.user.email,
        description: description,
        success_redirect_url: successRedirectUrl,
      }, {
        headers: {
          'Authorization': `Basic ${base64Key}`,
          'Content-Type': 'application/json'
        }
      });

      res.status(200).json({ invoiceUrl: response.data.invoice_url, orderId });
    } catch (err) {
      console.error("Xendit Error:", err.response?.data || err.message);
      next(err);
    }
  }

  static async fulfillPayment(req, res, next) {
    try {
      const { type, virtualAmount } = req.body;
      const userId = req.user.id;

      const user = await User.findByPk(userId);
      if (!user) throw { name: 'NotFound', message: 'User not found' };

      if (type === 'PRO') {
        user.isPro = true;
      } else if (type === 'TOPUP') {
        if (!virtualAmount) throw { name: 'BadRequest', message: 'virtualAmount is required' };
        user.balance += Number(virtualAmount);
      }

      await user.save();

      res.status(200).json({
        message: 'Payment fulfilled successfully',
        isPro: user.isPro,
        balance: user.balance
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = PaymentController;
