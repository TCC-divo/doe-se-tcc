const express = require("express");
const router = express.Router();

const itemController = require("../controllers/itemController");
const verificarToken = require("../middleware/auth");
const { verificarTokenOpcional } = require("../middleware/auth");
const upload = require("../middleware/upload");

// consulta pública
router.get(
    "/categorias",
    itemController.listarCategorias
);

router.get(
    "/",
    verificarTokenOpcional,
    itemController.listarItens
);

router.get(
    "/meus",
    verificarToken,
    itemController.listarMeusItens
);

router.get(
    "/usuario/:id",
    verificarTokenOpcional,
    itemController.listarItensPublicosPorUsuario
);

// A sessão é opcional na consulta do anúncio, mas, quando enviada, precisa ser válida para identificar o proprietário.
router.get(
    "/:id",
    verificarTokenOpcional,
    itemController.buscarItem
);

// A autenticação precede o Multer para recusar acessos inválidos antes de gravar os arquivos.
router.post(
    "/",
    verificarToken,
    upload.array("imagem", 5),
    itemController.criarItem
);

router.post(
    "/:id/imagens",
    verificarToken,
    upload.array("imagem", 5),
    itemController.adicionarImagens
);

router.put(
    "/:id",
    verificarToken,
    itemController.atualizarItem
);

router.put(
    "/:id/status",
    verificarToken,
    itemController.atualizarStatus
);

router.delete(
    "/:id/imagens/:imagemId",
    verificarToken,
    itemController.excluirImagem
);

router.delete(
    "/:id",
    verificarToken,
    itemController.excluirItem
);

module.exports = router;
