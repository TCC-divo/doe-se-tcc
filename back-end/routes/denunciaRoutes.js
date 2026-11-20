const express = require("express");
const router = express.Router();

const denunciaController = require("../controllers/denunciaController");
const verificarToken = require("../middleware/auth");
const limitarTentativas = require('../middleware/limitarTentativas');
const denunciaConversa = require('../controllers/denunciaConversaController');

router.use(verificarToken);

// denúncias autenticadas
if (process.env.DOE_SE_SEGURANCA_CHAT === '1') router.post('/conversa/:id', limitarTentativas({ maximo: 10, janelaMs: 15 * 60 * 1000, usarPadraoRota: true }), denunciaConversa.criar);
router.post("/", denunciaController.criar);

module.exports = router;
