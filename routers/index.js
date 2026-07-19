const express = require("express");
const router = express.Router();
const AuthController = require("../controllers/AuthController");
const AIController = require("../controllers/AIController");
const PaymentController = require("../controllers/PaymentController");
const PortfolioController = require("../controllers/PortfolioController");
const authentication = require("../middlewares/authentication");
const errorHandler = require("../middlewares/errorHandler");

router.post("/register", AuthController.register);
router.post("/login", AuthController.login);
router.post("/google-login", AuthController.googleLogin);

// Route untuk AI Gemini (Market News)
router.get("/market/news", AIController.generateMarketNews);
router.post("/ai/chat", AIController.chatWithAI);
router.post("/ai/chat-proxy", AIController.chatWithAIProxy);

// Harus login untuk mengakses route di bawah ini
router.use(authentication);

// Routes untuk Portfolio dan Trading
router.get("/portfolio", PortfolioController.getPortfolio);
router.post("/portfolio/close-all", PortfolioController.closeAllPositions);
router.post("/trade", PortfolioController.tradeCoin);
router.post("/portfolio/topup", PortfolioController.topup);
router.post("/portfolio/update-balance", PortfolioController.updateBalance);

// Route untuk Xendit (Top Up & Pro Upgrade)
router.post("/payment/xendit/invoice", PaymentController.createXenditInvoice);
router.post("/payment/xendit/fulfill", PaymentController.fulfillPayment);

router.use(errorHandler);

module.exports = router;
