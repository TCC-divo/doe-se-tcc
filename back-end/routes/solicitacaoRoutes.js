const express = require("express");
const router = express.Router();
const solicitacaoController = require("../controllers/solicitacaoController");
const verificarToken = require("../middleware/auth");

// solicitações autenticadas
router.use(verificarToken);

router.post("/", solicitacaoController.criarSolicitacao);
router.get("/minhas", solicitacaoController.listarMinhasSolicitacoes);
router.get("/recebidas", solicitacaoController.listarSolicitacoesRecebidas);
router.put("/:id/status", solicitacaoController.atualizarStatus);
router.delete("/:id", solicitacaoController.excluirSolicitacao);

module.exports = router;
