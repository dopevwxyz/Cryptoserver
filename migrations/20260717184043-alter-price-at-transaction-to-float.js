'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.changeColumn('Transactions', 'priceAtTransaction', {
      type: Sequelize.FLOAT
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.changeColumn('Transactions', 'priceAtTransaction', {
      type: Sequelize.INTEGER
    });
  }
};
