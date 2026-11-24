const router = require('express').Router();
const limitarTentativas = require('../middleware/limitarTentativas');
const { enviarMensagemSuporte } = require('../services/emailService');
// O formulário é público, com limite de envios; o serviço de e-mail só recebe os campos após a validação abaixo.
router.post('/', limitarTentativas({maximo:5, janelaMs:15*60*1000}), async (req,res) => {
    const nome = String(req.body.nome || '').trim();
    const email = String(req.body.email || '').trim();
    const assunto = String(req.body.assunto || '').trim();
    const mensagem = String(req.body.mensagem || '').trim();
    if (nome.length < 2 || nome.length > 100 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /[\r\n]/.test(email) || !['Minha conta','Publicação de itens','Doações e solicitações','Outro assunto'].includes(assunto) || mensagem.length < 10 || mensagem.length > 5000) {
        return res.status(400).json({mensagem:'Confira nome, e-mail, assunto e mensagem (10 a 5.000 caracteres).'});
    }
    try {
        await enviarMensagemSuporte({nome,email,assunto,mensagem});
        return res.json({mensagem:'Mensagem enviada ao suporte! Responderemos pelo e-mail informado.'});
    } catch (erro) {
        console.error('Falha no envio ao suporte:', erro.code || 'Provedor indisponível');
        return res.status(503).json({mensagem:'Não foi possível enviar agora. Tente novamente ou escreva para doe.se.contato@gmail.com.'});
    }
});
module.exports = router;
