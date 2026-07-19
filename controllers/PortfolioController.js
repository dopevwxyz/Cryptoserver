const { User, Portfolio, Transaction } = require('../models');

class PortfolioController {
  static async getPortfolio(req, res, next) {
    try {
      // req.user.id didapat dari middleware authentication
      const userId = req.user.id; 
      
      const user = await User.findByPk(userId, {
        attributes: ['id', 'name', 'email', 'balance'],
        include: [
          {
            model: Portfolio,
            attributes: ['id', 'coinName', 'amount']
          },
          {
            model: Transaction,
            attributes: ['id', 'type', 'coinName', 'amount', 'priceAtTransaction', 'createdAt']
          }
        ],
        order: [
          [Transaction, 'createdAt', 'DESC']
        ]
      });

      if (!user) {
        throw { name: 'NotFound', message: 'User not found' };
      }

      res.status(200).json(user);
    } catch (error) {
      next(error);
    }
  }

  static async tradeCoin(req, res, next) {
    try {
      const userId = req.user.id;
      
      // CATATAN TODO.md: Keamanan Eksekusi Trade
      // "Jangan pernah mengirimkan 'harga koin' dari Client saat melakukan Buy/Sell."
      // Untuk implementasi paling aman, 'priceAtTransaction' harusnya divalidasi dengan harga terkini 
      // dari server-side state (atau database tabel Market). 
      // Untuk saat ini, kita akan membacanya dari req.body sebagai jembatan MVP.
      let { action, coinName, amount, priceAtTransaction } = req.body;

      if (!action || !coinName || !amount || !priceAtTransaction) {
        throw { name: 'BadRequest', message: 'action, coinName, amount, and priceAtTransaction are required' };
      }

      if (action !== 'BUY' && action !== 'SELL') {
        throw { name: 'BadRequest', message: 'Invalid action. Must be BUY or SELL' };
      }

      let totalCost = amount * priceAtTransaction;
      
      // Menggunakan Sequelize Transaction agar operasi potong saldo dan tambah koin bersifat atomic
      const sequelize = User.sequelize;
      const result = await sequelize.transaction(async (t) => {
        const user = await User.findByPk(userId, { transaction: t });
        
        let portfolio = await Portfolio.findOne({
          where: { UserId: userId, coinName },
          transaction: t
        });

        if (action === 'BUY') {
          if (user.balance < totalCost) {
            throw { name: 'BadRequest', message: 'Insufficient virtual USD balance' };
          }
          user.balance -= totalCost; // Potong uang
          
          if (portfolio) {
            portfolio.amount += amount; // Tambah koin
            await portfolio.save({ transaction: t });
          } else {
            portfolio = await Portfolio.create({
              UserId: userId,
              coinName,
              amount
            }, { transaction: t });
          }
        } else if (action === 'SELL') {
          if (!portfolio) {
            throw { name: 'BadRequest', message: 'Insufficient coin amount to sell' };
          }
          if (portfolio.amount < amount) {
            const diff = amount - portfolio.amount;
            if (diff > 0 && (diff / portfolio.amount) < 0.01) {
              amount = portfolio.amount; // Cap the amount due to precision issues
              totalCost = amount * priceAtTransaction; // Recalculate cost
            } else {
              throw { name: 'BadRequest', message: 'Insufficient coin amount to sell' };
            }
          }
          user.balance += totalCost; // Tambah uang
          portfolio.amount -= amount; // Potong koin
          
          if (portfolio.amount <= 0.0000001) {
            await portfolio.destroy({ transaction: t }); // Jika habis (atau tersisa debu), hapus dari portfolio
          } else {
            await portfolio.save({ transaction: t });
          }
        }

        await user.save({ transaction: t });

        // Catat riwayat
        const transactionRecord = await Transaction.create({
          UserId: userId,
          type: action,
          coinName,
          amount,
          priceAtTransaction
        }, { transaction: t });

        return { userBalance: user.balance, portfolio, transactionRecord };
      });

      res.status(200).json({
        message: `Successfully ${action} ${amount} ${coinName}`,
        data: result
      });

    } catch (error) {
      next(error);
    }
  }

  static async closeAllPositions(req, res, next) {
    try {
      const userId = req.user.id;
      const { prices } = req.body;

      if (!prices || typeof prices !== 'object') {
        throw { name: 'BadRequest', message: 'Current prices are required' };
      }

      const sequelize = User.sequelize;
      const result = await sequelize.transaction(async (t) => {
        const user = await User.findByPk(userId, { transaction: t });
        if (!user) throw { name: 'NotFound', message: 'User not found' };

        const portfolios = await Portfolio.findAll({
          where: { UserId: userId },
          transaction: t
        });

        if (portfolios.length === 0) {
          throw { name: 'BadRequest', message: 'No positions to close' };
        }

        let totalRevenue = 0;
        const transactionRecords = [];

        for (const portfolio of portfolios) {
          const currentPrice = prices[portfolio.coinName];
          if (!currentPrice) {
            throw { name: 'BadRequest', message: `Missing price for ${portfolio.coinName}` };
          }
          
          const coinRevenue = portfolio.amount * currentPrice;
          totalRevenue += coinRevenue;

          // Catat riwayat
          transactionRecords.push({
            UserId: userId,
            type: 'SELL',
            coinName: portfolio.coinName,
            amount: portfolio.amount,
            priceAtTransaction: currentPrice
          });
        }

        user.balance += totalRevenue;
        await user.save({ transaction: t });
        
        await Portfolio.destroy({ where: { UserId: userId }, transaction: t });
        await Transaction.bulkCreate(transactionRecords, { transaction: t });

        return { closedCount: portfolios.length, totalRevenue, userBalance: user.balance };
      });

      res.status(200).json({
        message: `Successfully closed all positions.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async topup(req, res, next) {
    try {
      const userId = req.user.id;
      const { virtualAmount } = req.body;

      if (!virtualAmount || virtualAmount <= 0) {
        throw { name: 'BadRequest', message: 'Invalid virtual amount' };
      }

      const user = await User.findByPk(userId);
      if (!user) {
        throw { name: 'NotFound', message: 'User not found' };
      }

      user.balance += Number(virtualAmount);
      await user.save();

      res.status(200).json({
        message: `Successfully added $${virtualAmount} virtual capital`,
        balance: user.balance
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateBalance(req, res, next) {
    try {
      const userId = req.user.id;
      const { amount } = req.body;

      if (typeof amount !== 'number') {
        throw { name: 'BadRequest', message: 'Invalid amount' };
      }

      const sequelize = User.sequelize;
      const result = await sequelize.transaction(async (t) => {
        const user = await User.findByPk(userId, { transaction: t });
        if (!user) throw { name: 'NotFound', message: 'User not found' };

        user.balance += amount;
        
        if (user.balance < 0) {
          throw { name: 'BadRequest', message: 'Insufficient balance' };
        }

        await user.save({ transaction: t });
        return user.balance;
      });

      res.status(200).json({
        message: 'Balance updated',
        balance: result
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = PortfolioController;
