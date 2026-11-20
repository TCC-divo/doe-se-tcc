// limite temporário para rotas públicas
const registros = new Map();

function removerRegistrosExpirados(agora) {
    for (const [chave, registro] of registros) {
        if (registro.expiraEm <= agora) {
            registros.delete(chave);
        }
    }
}

// O contador é local a este processo e separado por IP e rota; reiniciar o servidor apaga os registros.
function limitarTentativas(opcoes = {}) {
    const maximo = opcoes.maximo || 10;
    const janelaMs = opcoes.janelaMs || 15 * 60 * 1000;

    return (req, res, next) => {
        const agora = Date.now();

        removerRegistrosExpirados(agora);

        const rota = opcoes.usarPadraoRota ? (req.route?.path || req.path) : req.path;
        const chave = `${req.ip}:${req.baseUrl}${rota}`;
        const registro = registros.get(chave);

        if (!registro || registro.expiraEm <= agora) {
            registros.set(chave, {
                quantidade: 1,
                expiraEm: agora + janelaMs
            });

            return next();
        }

        if (registro.quantidade >= maximo) {
            const segundosRestantes = Math.ceil(
                (registro.expiraEm - agora) / 1000
            );

            res.set(
                "Retry-After",
                String(segundosRestantes)
            );

            return res.status(429).json({
                mensagem:
                    "Muitas tentativas. Aguarde alguns minutos e tente novamente."
            });
        }

        registro.quantidade += 1;

        return next();
    };
}

module.exports = limitarTentativas;
