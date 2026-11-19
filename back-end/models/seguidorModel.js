const db = require("../config/database");

// dados de seguidores
function buscarUsuario(id, callback) {
    const sql = `
        SELECT id, nome
        FROM usuarios
        WHERE id = ?
    `;

    db.query(sql, [id], callback);
}

function verificarSeguimento(seguidorId, seguidoId, callback) {
    const sql = `
        SELECT id
        FROM seguidores
        WHERE seguidor_id = ?
        AND seguido_id = ?
    `;

    db.query(
        sql,
        [seguidorId, seguidoId],
        callback
    );
}

function seguir(seguidorId, seguidoId, callback) {
    const sql = `
        INSERT INTO seguidores
        (seguidor_id, seguido_id)
        VALUES (?, ?)
    `;

    db.query(
        sql,
        [seguidorId, seguidoId],
        callback
    );
}

function deixarDeSeguir(seguidorId, seguidoId, callback) {
    const sql = `
        DELETE FROM seguidores
        WHERE seguidor_id = ?
        AND seguido_id = ?
    `;

    db.query(
        sql,
        [seguidorId, seguidoId],
        callback
    );
}

function removerSeguidor(
    seguidorId,
    seguidoId,
    callback
) {
    const sql = `
        DELETE FROM seguidores
        WHERE seguidor_id = ?
            AND seguido_id = ?
    `;

    db.query(
        sql,
        [
            seguidorId,
            seguidoId
        ],
        callback
    );
}

// Nesta lista o perfil exibido é o seguidor; em listarSeguindo, o JOIN aponta para a pessoa acompanhada.
function listarSeguidores(usuarioId, callback) {
    const sql = `
        SELECT
            u.id,
            u.nome,
            u.username,
            u.foto_perfil
        FROM seguidores s
        JOIN usuarios u
            ON s.seguidor_id = u.id
        WHERE s.seguido_id = ?
        ORDER BY s.id DESC
    `;

    db.query(sql, [usuarioId], callback);
}

function listarSeguindo(usuarioId, callback) {
    const sql = `
        SELECT
            u.id,
            u.nome,
            u.username,
            u.foto_perfil
        FROM seguidores s
        JOIN usuarios u
            ON s.seguido_id = u.id
        WHERE s.seguidor_id = ?
        ORDER BY s.id DESC
    `;

    db.query(sql, [usuarioId], callback);
}

module.exports = {
    buscarUsuario,
    verificarSeguimento,
    seguir,
    deixarDeSeguir,
    removerSeguidor,
    listarSeguidores,
    listarSeguindo
};
