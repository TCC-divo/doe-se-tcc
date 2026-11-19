const jwt = require("jsonwebtoken");

const MAXIMO_TIMER_MS = 2 ** 31 - 1;

function configurarChat(io, { userModel, conversaModel, intervaloMs = 15_000, limiteConsultaMs = 5_000 }) {
    // Uma consulta que demora além do prazo também recusa a sessão, evitando manter o socket sem validação.
    function consultarSessao(usuario) {
        return new Promise(resolve => {
            const prazo = setTimeout(() => resolve(false), limiteConsultaMs);
            userModel.buscarStatusPorId(usuario.id, (erro, contas) => {
                clearTimeout(prazo);
                const conta = contas?.[0];
                resolve(!erro && conta?.status === "ativo" && Boolean(conta.email_verificado) &&
                    conta.sessao_versao === usuario.versao_sessao);
            });
        });
    }

    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token;
        try {
            if (typeof token !== "string" || token.length > 8192) {
                throw new Error("Token inválido.");
            }
            const usuario = jwt.verify(token, process.env.JWT_SECRET);
            if (!Number.isSafeInteger(usuario.id) || usuario.id <= 0 ||
                !Number.isSafeInteger(usuario.versao_sessao) || !Number.isFinite(usuario.exp) ||
                !await consultarSessao(usuario) || Date.now() >= usuario.exp * 1000) {
                throw new Error("Sessão inválida.");
            }
            socket.data.usuario = usuario;
        } catch {
            return next(new Error("Sessão inválida ou expirada. Entre novamente."));
        }
        next();
    });

    io.on("connection", socket => {
        const usuario = socket.data.usuario;
        const expiraEm = usuario.exp * 1000;
        let timerExpiracao;
        let consulta;

        // Reutiliza a consulta em andamento quando o temporizador e a entrada na sala pedem validação ao mesmo tempo.
        const revalidar = () => {
            if (!consulta) {
                consulta = consultarSessao(usuario).catch(() => false).finally(() => { consulta = undefined; });
            }
            return consulta;
        };

        // Divide esperas longas para respeitar o limite do setTimeout e desconecta ao vencer o JWT.
        function agendarExpiracao() {
            const restante = expiraEm - Date.now();
            if (restante <= 0) return socket.disconnect(true);
            timerExpiracao = setTimeout(agendarExpiracao, Math.min(restante, MAXIMO_TIMER_MS));
        }

        const timerSessao = setInterval(async () => {
            if (!await revalidar() && socket.connected) socket.disconnect(true);
        }, intervaloMs);
        socket.once("disconnect", () => {
            clearTimeout(timerExpiracao);
            clearInterval(timerSessao);
        });
        agendarExpiracao();

        socket.on("entrar_conversa", async conversaId => {
            const id = Number(conversaId);
            if (!Number.isSafeInteger(id) || id <= 0) {
                return socket.emit("erro_conversa", { mensagem: "Conversa inválida." });
            }
            if (Date.now() >= expiraEm || !await revalidar()) return socket.disconnect(true);
            if (!socket.connected) return;
            // O ID enviado pelo navegador não dá acesso à sala: o banco precisa confirmar um dos dois participantes.
            conversaModel.verificarParticipante(id, usuario.id, (erro, resultados) => {
                if (!socket.connected) return;
                if (Date.now() >= expiraEm) return socket.disconnect(true);
                if (erro) return socket.emit("erro_conversa", { mensagem: "Erro ao verificar conversa." });
                if (!resultados?.length) {
                    return socket.emit("erro_conversa", { mensagem: "Você não participa desta conversa." });
                }
                socket.join("conversa_" + id);
                socket.emit("entrou_conversa", { conversaId: id });
            });
        });
    });
}

module.exports = configurarChat;
