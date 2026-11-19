const db = require("../config/database");

function verificarAdministrador(
    usuarioId,
    callback
) {
    const sql = `
        SELECT id
        FROM administradores
        WHERE usuario_id = ?
        LIMIT 1
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

module.exports = {
    verificarAdministrador
};