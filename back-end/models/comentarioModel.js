const db = require("../config/database");

// Devolve perguntas e respostas em uma lista; o frontend agrupa as respostas pelo parent_id.
function listarPorItem(itemId, callback) {
    const sql = `
        SELECT 
            c.id,
            c.item_id,
            c.usuario_id,
            c.comentario,
            c.parent_id,
            c.data,
            u.nome AS nome_usuario
        FROM comentarios c
        JOIN usuarios u ON c.usuario_id = u.id
        WHERE c.item_id = ?
        ORDER BY c.data ASC, c.id ASC
    `;

    db.query(sql, [itemId], callback);
}

function buscarPerguntaParaResposta(
    perguntaId,
    itemId,
    callback
) {
    const sql = `
        SELECT
            c.id,
            c.parent_id,
            c.item_id,
            i.usuario_id AS dono_item_id
        FROM comentarios c
        JOIN itens i ON i.id = c.item_id
        WHERE c.id = ?
          AND c.item_id = ?
    `;

    db.query(
        sql,
        [perguntaId, itemId],
        callback
    );
}

function criar(comentario, callback) {
    const sql = `
        INSERT INTO comentarios
        (item_id, usuario_id, comentario, parent_id)
        VALUES (?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            comentario.item_id,
            comentario.usuario_id,
            comentario.comentario,
            comentario.parent_id || null
        ],
        callback
    );
}

// A exclusão comum exige o autor; a administração utiliza o método separado protegido nas rotas administrativas.
function excluir(id, usuarioId, callback) {
    const sql = `
        DELETE FROM comentarios
        WHERE id = ? AND usuario_id = ?
    `;

    db.query(sql, [id, usuarioId], callback);
}

function excluirComoAdministrador(
    comentarioId,
    callback
) {
    const sql = `
        DELETE FROM comentarios
        WHERE id = ?
    `;

    db.query(
        sql,
        [comentarioId],
        callback
    );
}

module.exports = {
    listarPorItem,
    buscarPerguntaParaResposta,
    criar,
    excluir,
    excluirComoAdministrador
};