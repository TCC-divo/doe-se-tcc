const express = require("express");
const router = express.Router();

const userController = require("../controllers/userController");
const verificarToken = require("../middleware/auth");
const { verificarTokenOpcional } = require("../middleware/auth");
const upload = require("../middleware/upload");
const limitarTentativas = require(
    "../middleware/limitarTentativas"
);

// Os visitantes de uma escola ou rede pública podem compartilhar o mesmo IP.
// O limite mais alto nas rotas de cadastro e confirmação evita bloquear uma turma inteira.
const limitarCadastroEConfirmacao = limitarTentativas({
    maximo: 30,
    janelaMs: 15 * 60 * 1000
});

// Login e recuperação mantêm um limite menor, além da proteção por conta no login.
const limitarAcessoAutenticacao = limitarTentativas({
    maximo: 10,
    janelaMs: 15 * 60 * 1000
});

// acesso público

router.post(
    "/cadastro",
    limitarCadastroEConfirmacao,
    userController.cadastrarUsuario
);

router.post(
    "/confirmar-email",
    limitarCadastroEConfirmacao,
    userController.confirmarEmail
);

router.post(
    "/reenviar-confirmacao-email",
    limitarCadastroEConfirmacao,
    userController.reenviarConfirmacaoEmail
);

router.post(
    "/login",
    limitarAcessoAutenticacao,
    userController.loginUsuario
);

router.get(
    "/publico/:id",
    verificarTokenOpcional,
    userController.buscarPerfilPublico
);

// recuperação de acesso
router.post(
    "/recuperar-senha",
    limitarAcessoAutenticacao,
    userController.solicitarRecuperacao
);

router.post(
    "/redefinir-senha",
    limitarAcessoAutenticacao,
    userController.redefinirSenha
);

// área autenticada

router.put(
    "/senha",
    verificarToken,
    userController.alterarSenha
);

router.put(
    "/perfil/foto",
    verificarToken,
    upload.single("foto_perfil"),
    userController.atualizarFotoPerfil
);

router.delete(
    "/perfil/foto",
    verificarToken,
    userController.removerFotoPerfil
);

router.get(
    "/perfil",
    verificarToken,
    userController.buscarPerfil
);

router.put(
    "/perfil",
    verificarToken,
    userController.atualizarPerfil
);

router.delete(
    "/perfil",
    verificarToken,
    userController.excluirPerfil
);

// A normalização segue o cadastro; nomes repetidos são recusados pela restrição do banco e retornam conflito.
router.put('/username', verificarToken, (req,res) => {
 const username=String(req.body.username || '').trim().replace(/^@/,'').toLowerCase();
 if(!/^[a-z0-9._]{3,30}$/.test(username)) return res.status(400).json({mensagem:'Use de 3 a 30 letras sem acento, números, ponto ou sublinhado.'});
 require('../config/database').query('UPDATE usuarios SET username = ? WHERE id = ?', [username,req.usuario.id], erro => {
 if(erro) return res.status(erro.code==='ER_DUP_ENTRY'?409:500).json({mensagem:erro.code==='ER_DUP_ENTRY'?'Este @ já está em uso.':'Não foi possível atualizar.'});
 res.json({mensagem:'@ atualizado!',username});
 });
});
module.exports = router;
