const express = require("express");
const router = express.Router();

const avaliacaoController = require(
    "../controllers/avaliacaoController"
);
const verificarToken = require("../middleware/auth");

// consulta pública
router.get(
    "/usuario/:id",
    avaliacaoController.listarPorUsuario
);

// ações autenticadas
router.use(verificarToken);

router.post(
    "/",
    avaliacaoController.criar
);

module.exports = router;
