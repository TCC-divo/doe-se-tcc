const express = require("express");
const router = express.Router();

const mensagemController = require("../controllers/mensagemController");
const verificarToken = require("../middleware/auth");

// O JWT identifica a conta; cada controller ainda verifica se ela participa da conversa solicitada.
router.use(verificarToken);

router.post("/:id/mensagens", mensagemController.enviarMensagem);

router.get("/:id/mensagens", mensagemController.listarMensagens);

router.put("/:id/mensagens/lidas", mensagemController.marcarComoLidas);

module.exports = router;
