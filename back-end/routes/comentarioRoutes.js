const express = require("express");
const router = express.Router();
const controller = require("../controllers/comentarioController");
const verificarToken = require("../middleware/auth");

// A leitura é pública; publicar e excluir exigem sessão, com regras de autoria verificadas no controller e no model.
router.get("/:itemId", controller.listar);
router.post("/:itemId", verificarToken, controller.criar);
router.delete("/:id", verificarToken, controller.excluir);

module.exports = router;
