const db = require("../config/database");

// consultas e alterações dos itens
// Item e referências das imagens usam a mesma transação. A remoção dos arquivos físicos fica com o controller.
function criarItem(
    item,
    imagens,
    callback
) {
    const sql = `
        INSERT INTO itens
        (
            usuario_id,
            categoria_id,
            titulo,
            descricao,
            estado,
            cidade,
            estado_local,
            bairro,
            latitude,
            longitude
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const valoresItem = [
        item.usuario_id,
        item.categoria_id,
        item.titulo,
        item.descricao,
        item.estado,
        item.cidade || null,
        item.estado_local || null,
        item.bairro || null,
        item.latitude,
        item.longitude
    ];

    db.getConnection(
        (
            erroConexao,
            conexao
        ) => {
            if (erroConexao) {
                return callback(erroConexao);
            }

            conexao.beginTransaction(
                erroTransacao => {
                    if (erroTransacao) {
                        conexao.release();

                        return callback(
                            erroTransacao
                        );
                    }

                    const desfazer = erro => {
                        conexao.rollback(() => {
                            conexao.release();
                            callback(erro);
                        });
                    };

                    conexao.query(
                        sql,
                        valoresItem,
                        (
                            erroItem,
                            resultado
                        ) => {
                            if (erroItem) {
                                return desfazer(
                                    erroItem
                                );
                            }

                            if (
                                !imagens ||
                                imagens.length === 0
                            ) {
                                return conexao.commit(
                                    erroCommit => {
                                        if (erroCommit) {
                                            return desfazer(
                                                erroCommit
                                            );
                                        }

                                        conexao.release();

                                        return callback(
                                            null,
                                            resultado
                                        );
                                    }
                                );
                            }

                            const valoresImagens =
                                imagens.map(
                                    imagem => [
                                        resultado.insertId,
                                        imagem.filename
                                    ]
                                );

                            const sqlImagens = `
                                INSERT INTO imagens_itens
                                (
                                    item_id,
                                    caminho_imagem
                                )
                                VALUES ?
                            `;

                            conexao.query(
                                sqlImagens,
                                [valoresImagens],
                                erroImagens => {
                                    if (erroImagens) {
                                        return desfazer(
                                            erroImagens
                                        );
                                    }

                                    conexao.commit(
                                        erroCommit => {
                                            if (erroCommit) {
                                                return desfazer(
                                                    erroCommit
                                                );
                                            }

                                            conexao.release();

                                            return callback(
                                                null,
                                                resultado
                                            );
                                        }
                                    );
                                }
                            );
                        }
                    );
                }
            );
        }
    );
}

function listarCategorias(callback) {
    db.query(
        `SELECT id, nome, categoria_pai_id
         FROM categorias
         ORDER BY categoria_pai_id IS NOT NULL, nome`,
        callback
    );
}

function buscarCategoriaPorId(
    id,
    callback
) {
    const sql = `
        SELECT id
        FROM categorias
        WHERE id = ?
    `;

    db.query(
        sql,
        [id],
        callback
    );
}

// Monta somente filtros previstos e envia os valores em parâmetros; a vitrine inclui itens disponíveis de contas ativas.
function listarItens(filtros, callback, visualizadorId = null) {
    let sql = `
        SELECT
            i.id,
            i.usuario_id,
            i.categoria_id,
            i.titulo,
            i.descricao,
            i.estado,
            i.cidade,
            i.estado_local,
            i.bairro,
            i.latitude,
            i.longitude,
            i.status,
            i.data_doacao,
            i.criado_em,
            u.nome AS nome_doador,
            c.nome AS categoria,
            (
                SELECT ii.caminho_imagem
                FROM imagens_itens ii
                WHERE ii.item_id = i.id
                ORDER BY ii.id
                LIMIT 1
            ) AS imagem
        FROM itens i
        JOIN usuarios u ON i.usuario_id = u.id
        LEFT JOIN categorias c ON i.categoria_id = c.id
        WHERE i.status = 'Disponível'
        AND u.status = 'ativo'
    `;

    const params = [];

    if (filtros.nome) {
        sql += ` AND i.titulo LIKE ?`;
        params.push(`%${filtros.nome}%`);
    }

    if (filtros.categoria) {
        // Ao selecionar uma categoria principal, o catálogo também exibe os
        // itens cadastrados nas subcategorias vinculadas a ela.
        sql += ` AND (
            i.categoria_id = ?
            OR c.categoria_pai_id = ?
        )`;
        params.push(filtros.categoria, filtros.categoria);
    }

    if (filtros.cidade) {
        sql += ` AND i.cidade LIKE ?`;
        params.push(`%${filtros.cidade}%`);
    }

    if (filtros.bairro) {
        sql += ` AND i.bairro LIKE ?`;
        params.push(`%${filtros.bairro}%`);
    }

    // Uma relação de bloqueio em qualquer direção oculta os itens entre as duas contas.
    if (Number.isSafeInteger(Number(visualizadorId)) && Number(visualizadorId) > 0) {
        sql += ` AND NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = ? AND bu.bloqueado_id = i.usuario_id)
               OR (bu.bloqueador_id = i.usuario_id AND bu.bloqueado_id = ?)
        )`;
        params.push(Number(visualizadorId), Number(visualizadorId));
    }

    sql += ` ORDER BY i.id DESC`;

    db.query(
        sql,
        params,
        callback
    );
}

function listarItensPorUsuario(
    usuarioId,
    callback
) {
    const sql = `
        SELECT
            i.id,
            i.usuario_id,
            i.categoria_id,
            i.titulo,
            i.descricao,
            i.estado,
            i.cidade,
            i.estado_local,
            i.bairro,
            i.latitude,
            i.longitude,
            i.status,
            i.data_doacao,
            i.criado_em,
            c.nome AS categoria,
            (
                SELECT ii.caminho_imagem
                FROM imagens_itens ii
                WHERE ii.item_id = i.id
                ORDER BY ii.id
                LIMIT 1
            ) AS imagem
        FROM itens i
        LEFT JOIN categorias c
            ON c.id = i.categoria_id
        WHERE i.usuario_id = ?
        ORDER BY i.id DESC
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

function listarItensPublicosPorUsuario(
    usuarioId,
    callback,
    visualizadorId = null
) {
    let sql = `
        SELECT
            i.id,
            i.titulo,
            i.descricao,
            i.estado,
            i.cidade,
            i.estado_local,
            i.bairro,
            i.status,
            c.nome AS categoria,
            (
                SELECT ii.caminho_imagem
                FROM imagens_itens ii
                WHERE ii.item_id = i.id
                ORDER BY ii.id
                LIMIT 1
            ) AS imagem
        FROM itens i
        JOIN usuarios u
            ON u.id = i.usuario_id
        LEFT JOIN categorias c
            ON c.id = i.categoria_id
        WHERE i.usuario_id = ?
        AND i.status = 'Disponível'
        AND u.status = 'ativo'
    `;

    const params = [usuarioId];
    if (Number.isSafeInteger(Number(visualizadorId)) && Number(visualizadorId) > 0 && Number(visualizadorId) !== Number(usuarioId)) {
        sql += ` AND NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = ? AND bu.bloqueado_id = i.usuario_id)
               OR (bu.bloqueador_id = i.usuario_id AND bu.bloqueado_id = ?)
        )`;
        params.push(Number(visualizadorId), Number(visualizadorId));
    }
    sql += ' ORDER BY i.id DESC';
    db.query(sql, params, callback);
}

// Carrega primeiro os dados do item e depois todas as imagens, preservando a ordem usada na galeria.
function buscarItemPorId(id, callback) {
    const itemSql = `
        SELECT
            i.id,
            i.usuario_id,
            i.categoria_id,
            i.titulo,
            i.descricao,
            i.estado,
            i.cidade,
            i.estado_local,
            i.bairro,
            i.status,
            i.data_doacao,
            i.criado_em,
            u.nome AS nome_doador,
            u.foto_perfil AS foto_doador,
            c.nome AS categoria
        FROM itens i
        JOIN usuarios u ON i.usuario_id = u.id
        LEFT JOIN categorias c ON i.categoria_id = c.id
        WHERE i.id = ?
        AND u.status = 'ativo'
    `;

    db.query(
        itemSql,
        [id],
        (err, results) => {

            if (err) {
                return callback(err);
            }

            if (!results.length) {
                return callback(null, []);
            }

            const item = results[0];

            db.query(
                `
                    SELECT
                        id,
                        caminho_imagem
                    FROM imagens_itens
                    WHERE item_id = ?
                    ORDER BY id
                `,
                [id],
                (imageErr, images) => {

                    if (imageErr) {
                        return callback(imageErr);
                    }

                    item.imagens =
                        images || [];

                    callback(null, [item]);
                }
            );
        }
    );
}

// O WHERE exige o dono do item; os CASE só alteram as coordenadas quando a edição pede atualização ou remoção.
function atualizarItem(item, callback) {
    const sql = `
        UPDATE itens
        SET
            titulo = ?,
            descricao = ?,
            categoria_id = ?,
            estado = ?,
            cidade = ?,
            estado_local = ?,
            bairro = ?,
            latitude = CASE
                WHEN ? THEN NULL
                WHEN ? THEN ?
                ELSE latitude
            END,
            longitude = CASE
                WHEN ? THEN NULL
                WHEN ? THEN ?
                ELSE longitude
            END
        WHERE id = ?
        AND usuario_id = ?
    `;

    db.query(sql, [
        item.titulo,
        item.descricao,
        item.categoria_id,
        item.estado,
        item.cidade,
        item.estado_local,
        item.bairro,
        item.remover_localizacao,
        item.atualizar_localizacao,
        item.latitude,
        item.remover_localizacao,
        item.atualizar_localizacao,
        item.longitude,
        item.id,
        item.usuario_id
    ], callback);
}

// Um registro de entrega impede a mudança por esta consulta; nesse caso, a ação deve passar pelo fluxo do chat.
function atualizarStatus(
    id,
    status,
    usuario_id,
    callback
) {
    const sql = `
        UPDATE itens
        SET
            status = ?,
            data_doacao = CASE
                WHEN ? = 'Doado' THEN
                    COALESCE(
                        data_doacao,
                        NOW()
                    )
                ELSE NULL
            END
        WHERE id = ?
        AND usuario_id = ?
        AND NOT EXISTS (SELECT 1 FROM entregas_doacoes e WHERE e.item_id = itens.id)
    `;

    db.query(
        sql,
        [
            status,
            status,
            id,
            usuario_id
        ],
        callback
    );
}

// O bloqueio do item serializa inclusões simultâneas antes de contar as imagens e aplicar o limite de cinco.
async function adicionarImagens(itemId, usuarioId, imagens) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        const [itens] = await conexao.query(
            "SELECT id FROM itens WHERE id = ? AND usuario_id = ? FOR UPDATE",
            [itemId, usuarioId]
        );
        if (!itens.length) {
            await conexao.rollback();
            return "sem_permissao";
        }

        const [[{ total }]] = await conexao.query(
            "SELECT COUNT(*) AS total FROM imagens_itens WHERE item_id = ?",
            [itemId]
        );
        if (total + imagens.length > 5) {
            await conexao.rollback();
            return "limite";
        }

        const valores = imagens.map(imagem => [itemId, imagem.filename]);
        await conexao.query(
            "INSERT INTO imagens_itens (item_id, caminho_imagem) VALUES ?",
            [valores]
        );
        await conexao.commit();
        return "adicionadas";
    } catch (erro) {
        try {
            await conexao.rollback();
        } catch (erroRollback) {
            conexao.destroy();
            console.error("Erro ao reverter a inclusão de imagens:", erroRollback);
        }
        throw erro;
    } finally {
        conexao.release();
    }
}

// Confere de uma só vez a imagem, o item e o proprietário antes de o controller autorizar a exclusão.
function buscarImagemDoItem(
    imagemId,
    itemId,
    usuarioId,
    callback
) {
    const sql = `
        SELECT
            ii.id,
            ii.caminho_imagem
        FROM imagens_itens ii
        INNER JOIN itens i
            ON i.id = ii.item_id
        WHERE ii.id = ?
            AND ii.item_id = ?
            AND i.usuario_id = ?
    `;

    db.query(
        sql,
        [
            imagemId,
            itemId,
            usuarioId
        ],
        callback
    );
}

function excluirImagem(
    imagemId,
    itemId,
    callback
) {
    const sql = `
        DELETE FROM imagens_itens
        WHERE id = ?
            AND item_id = ?
    `;

    db.query(
        sql,
        [
            imagemId,
            itemId
        ],
        callback
    );
}

function listarImagensPorItem(
    itemId,
    callback
) {
    const sql = `
        SELECT caminho_imagem
        FROM imagens_itens
        WHERE item_id = ?
    `;

    db.query(
        sql,
        [itemId],
        callback
    );
}

function excluirItem(
    id,
    usuario_id,
    callback
) {
    const sql = `
        DELETE FROM itens
        WHERE id = ?
        AND usuario_id = ?
    `;

    db.query(
        sql,
        [id, usuario_id],
        callback
    );
}

function excluirItemAdministrativo(
    itemId,
    callback
) {
    const sql = `
        DELETE FROM itens
        WHERE id = ?
    `;

    db.query(
        sql,
        [itemId],
        callback
    );
}

module.exports = {
    criarItem,
    listarCategorias,
    listarItens,
    buscarItemPorId,
    atualizarItem,
    atualizarStatus,
    adicionarImagens,
    buscarImagemDoItem,
    excluirImagem,
    listarImagensPorItem,
    excluirItem,
    excluirItemAdministrativo,
    buscarCategoriaPorId,
    listarItensPorUsuario,
    listarItensPublicosPorUsuario,
};
