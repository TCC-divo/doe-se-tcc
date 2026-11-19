const express = require("express");

const router = express.Router();

const adminController = require(
    "../controllers/adminController"
);

const verificarToken = require(
    "../middleware/auth"
);

const verificarAdministrador = require(
    "../middleware/admin"
);

// Todos os endpoints abaixo passam primeiro pelo JWT e depois pela permissão administrativa consultada no banco.
router.use(verificarToken);

router.use(verificarAdministrador);

router.get(
    "/denuncias",
    adminController.listarDenuncias
);

router.put(
    "/denuncias/:id/status",
    adminController.atualizarStatusDenuncia
);

router.get(
    "/usuarios",
    adminController.listarUsuarios
);

router.put(
    "/usuarios/:id/status",
    adminController.atualizarStatusUsuario
);

router.delete(
    "/itens/:id",
    adminController.excluirItem
);

router.delete(
    "/comentarios/:id",
    adminController.excluirComentario
);

module.exports = router;