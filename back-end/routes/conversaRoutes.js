const express = require("express");
const router = express.Router();
const entregaModel = require('../models/entregaModel');
const notificacaoModel = require('../models/notificacaoModel');

const conversaController =
    require("../controllers/conversaController");

const verificarToken =
    require("../middleware/auth");

router.use(verificarToken);

// conversas autenticadas
router.post(
    "/solicitacao/:id",
    conversaController.criarConversa
);

router.get(
    "/minhas",
    conversaController.listarMinhasConversas
);

router.get(
    "/:id",
    conversaController.buscarDetalhes
);

// O model aplica as permissões por ação; a notificação só é solicitada após uma nova confirmação de recebimento.
router.put('/:id/entrega', async (req, res) => {
    const conversaId = Number(req.params.id);
    const acao = req.body?.acao;
    if (!Number.isSafeInteger(conversaId) || conversaId <= 0 || !['registrar','confirmar','cancelar'].includes(acao)) {
        return res.status(400).json({mensagem:'Conversa ou ação inválida.'});
    }

    try {
        const itemConfirmado = await entregaModel.alterarEntrega(conversaId, Number(req.usuario.id), acao);
        if (itemConfirmado) {
            notificacaoModel.criarNotificacaoStatusItem(itemConfirmado, 'Doado', erro => {
                if (erro) console.error('Erro ao avisar sobre a doação confirmada:', erro);
            });
        }
        res.json({mensagem:'Entrega atualizada.'});
    } catch (erro) {
        if (erro.status) return res.status(erro.status).json({mensagem:erro.message});
        console.error('Erro ao atualizar entrega:', erro);
        res.status(500).json({mensagem:'Não foi possível atualizar a entrega.'});
    }
});

module.exports = router;
