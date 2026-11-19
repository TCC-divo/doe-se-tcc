const express = require("express");
const router = express.Router();

const seguidorController = require("../controllers/seguidorController");
const verificarToken = require("../middleware/auth");

router.use(verificarToken);

// conexões autenticadas
router.post("/:id", seguidorController.seguir);

router.delete(
    "/:id/seguidores",
    seguidorController.removerSeguidor
);

router.delete("/:id", seguidorController.deixarDeSeguir);

router.get("/:id/seguidores", seguidorController.listarSeguidores);

router.get("/:id/seguindo", seguidorController.listarSeguindo);

module.exports = router;
