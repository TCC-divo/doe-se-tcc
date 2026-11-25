const db = require("../config/database");

// dados das conversas
function verificarParticipante(conversaId, usuarioId, callback) {
    const sql = `
        SELECT
            id,
            doador_id,
            interessado_id
        FROM conversas
        WHERE id = ?
        AND (doador_id = ? OR interessado_id = ?)
        AND NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = conversas.doador_id AND bu.bloqueado_id = conversas.interessado_id)
               OR (bu.bloqueador_id = conversas.interessado_id AND bu.bloqueado_id = conversas.doador_id)
        )
    `;

    db.query(
        sql,
        [conversaId, usuarioId, usuarioId],
        callback
    );
}

// Os CASE apresentam sempre a outra pessoa; as subconsultas trazem a última mensagem e as não lidas para a lista.
function listarMinhasConversas(usuarioId, callback) {
    const sql = `
        SELECT
            c.id,
            c.item_id,
            i.titulo AS item_titulo,

            CASE
                WHEN c.doador_id = ?
                THEN c.interessado_id
                ELSE c.doador_id
            END AS outro_usuario_id,

            CASE
                WHEN c.doador_id = ?
                THEN ui.nome
                ELSE ud.nome
            END AS outro_usuario_nome,

            CASE
                WHEN c.doador_id = ?
                THEN ui.foto_perfil
                ELSE ud.foto_perfil
            END AS outro_usuario_foto,

            (
                SELECT m.mensagem
                FROM mensagens m
                WHERE m.conversa_id = c.id
                ORDER BY m.id DESC
                LIMIT 1
            ) AS ultima_mensagem,

            (
                SELECT m.enviada_em
                FROM mensagens m
                WHERE m.conversa_id = c.id
                ORDER BY m.id DESC
                LIMIT 1
            ) AS ultima_mensagem_em,

            (
                SELECT COUNT(*)
                FROM mensagens m
                WHERE m.conversa_id = c.id
                AND m.remetente_id <> ?
                AND m.lida = 0
            ) AS mensagens_nao_lidas

        FROM conversas c

        JOIN itens i
            ON c.item_id = i.id

        JOIN usuarios ud
            ON c.doador_id = ud.id

        JOIN usuarios ui
            ON c.interessado_id = ui.id

        WHERE (c.doador_id = ? OR c.interessado_id = ?)
            AND NOT EXISTS (
                SELECT 1 FROM bloqueios_usuarios bu
                WHERE (bu.bloqueador_id = c.doador_id AND bu.bloqueado_id = c.interessado_id)
                   OR (bu.bloqueador_id = c.interessado_id AND bu.bloqueado_id = c.doador_id)
            )

        ORDER BY COALESCE(ultima_mensagem_em, c.criado_em) DESC, c.id DESC
    `;

    db.query(
        sql,
        [
            usuarioId,
            usuarioId,
            usuarioId,
            usuarioId,
            usuarioId,
            usuarioId
        ],
        callback
    );
}

// A entrega é ligada ao item para também indicar se já existe negociação de entrega em outro chat.
function buscarDetalhesConversa(
    conversaId,
    usuarioId,
    callback
) {
    const sql = `
        SELECT
            c.id,
            c.item_id,
            i.titulo AS item_titulo,
            i.status AS item_status,
            c.doador_id,
            c.interessado_id,
            CASE WHEN e.conversa_id = c.id THEN e.solicitada_em END AS entrega_solicitada_em,
            CASE WHEN e.conversa_id = c.id THEN e.confirmada_em END AS entrega_confirmada_em,
            (e.item_id IS NOT NULL AND e.conversa_id <> c.id) AS entrega_em_outra_conversa,

            CASE
                WHEN c.doador_id = ?
                THEN c.interessado_id
                ELSE c.doador_id
            END AS outro_usuario_id,

            CASE
                WHEN c.doador_id = ?
                THEN ui.nome
                ELSE ud.nome
            END AS outro_usuario_nome,

            CASE
                WHEN c.doador_id = ?
                THEN ui.foto_perfil
                ELSE ud.foto_perfil
            END AS outro_usuario_foto,

            EXISTS (
                SELECT 1
                FROM avaliacoes a
                WHERE a.conversa_id = c.id
                    AND a.avaliador_id = ?
            ) AS usuario_ja_avaliou

        FROM conversas c
        INNER JOIN itens i
            ON i.id = c.item_id
        INNER JOIN usuarios ud
            ON ud.id = c.doador_id
        INNER JOIN usuarios ui
            ON ui.id = c.interessado_id
        LEFT JOIN entregas_doacoes e ON e.item_id = c.item_id
        WHERE c.id = ?
            AND (
                c.doador_id = ?
                OR c.interessado_id = ?
            )
            AND NOT EXISTS (
                SELECT 1 FROM bloqueios_usuarios bu
                WHERE (bu.bloqueador_id = c.doador_id AND bu.bloqueado_id = c.interessado_id)
                   OR (bu.bloqueador_id = c.interessado_id AND bu.bloqueado_id = c.doador_id)
            )
    `;

    db.query(
        sql,
        [
            usuarioId,
            usuarioId,
            usuarioId,
            usuarioId,
            conversaId,
            usuarioId,
            usuarioId
        ],
        callback
    );
}

module.exports = {
    verificarParticipante,
    listarMinhasConversas,
    buscarDetalhesConversa
};
