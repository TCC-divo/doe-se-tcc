const express = require("express");
const router = express.Router();
const db = require("../config/database");

const notificacaoController =
    require("../controllers/notificacaoController");

const verificarToken =
    require("../middleware/auth");

router.use(verificarToken);

// notificações autenticadas

router.get(
    "/",
    notificacaoController.listarMinhas
);

router.put(
    "/:id/lida",
    notificacaoController.marcarComoLida
);

// Limpar todos os avisos afeta apenas a conta identificada pelo JWT.
router.delete("/", (req, res) => {
    db.query("DELETE FROM notificacoes WHERE usuario_id = ?", [req.usuario.id], erro => {
        if (erro) {
            return res.status(500).json({ mensagem: "Não foi possível limpar." });
        }
        res.json({ mensagem: "Notificações limpas." });
    });
});
module.exports = router;
