const db = require("../config/database");

function buscarTentativa(email, callback) {
    const sql = `
        SELECT tentativas, bloqueado_ate
        FROM tentativas_login
        WHERE email = ?
    `;

    db.query(
        sql,
        [email],
        callback
    );
}

// O MySQL incrementa o contador na própria consulta, aplica o bloqueio de quinze minutos e reinicia a contagem após seu vencimento.
function registrarFalha(email, callback) {
    const sql = `
        INSERT INTO tentativas_login (
            email,
            tentativas,
            bloqueado_ate
        )
        VALUES (?, 1, NULL)
        ON DUPLICATE KEY UPDATE
            tentativas = IF(
                bloqueado_ate IS NOT NULL
                AND bloqueado_ate <= NOW(),
                1,
                tentativas + 1
            ),
            bloqueado_ate = IF(
                bloqueado_ate IS NOT NULL
                AND bloqueado_ate > NOW(),
                bloqueado_ate,
                IF(
                    tentativas >= 5,
                    DATE_ADD(NOW(), INTERVAL 15 MINUTE),
                    NULL
                )
            )
    `;

    db.query(
        sql,
        [email],
        callback
    );
}

function limparTentativas(email, callback) {
    const sql = `
        DELETE FROM tentativas_login
        WHERE email = ?
    `;

    db.query(
        sql,
        [email],
        callback
    );
}

module.exports = {
    buscarTentativa,
    registrarFalha,
    limparTentativas
};