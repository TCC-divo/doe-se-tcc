const db = require("../config/database");

// dados de usuários

function criarUsuario(usuario, callback) {
    const sql = `
        INSERT INTO usuarios
        (nome, username, email, telefone, cpf, senha, cidade, estado, bairro, foto_perfil, foto_documento)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [
        usuario.nome,
        usuario.username,
        usuario.email,
        usuario.telefone,
        usuario.cpf,
        usuario.senha,
        usuario.cidade,
        usuario.estado,
        usuario.bairro,
        usuario.foto_perfil,
        usuario.foto_documento
    ], callback);
}

function buscarPorEmailOuCpf(email, cpf, callback) {
    const sql = `
        SELECT *
        FROM usuarios
        WHERE email = ? OR cpf = ?
    `;

    db.query(sql, [email, cpf], callback);
}

// A presença de @ escolhe a busca por e-mail; o nome de usuário chega sem o prefixo exibido na interface.
function buscarPorIdentificador(identificador, callback) {
    const sql = identificador.includes('@')
        ? 'SELECT * FROM usuarios WHERE email = ? LIMIT 1'
        : 'SELECT * FROM usuarios WHERE username = ? LIMIT 1';
    db.query(sql, [identificador], callback);
}

function buscarPorEmail(email, callback) {
    const sql = `
        SELECT *
        FROM usuarios
        WHERE email = ?
    `;

    db.query(sql, [email], callback);
}

function buscarPorId(id, callback) {
    const sql = `
        SELECT
            id,
            nome,
            username,
            email,
            telefone,
            cpf,
            cidade,
            estado,
            bairro,
            biografia,
            foto_perfil,

            EXISTS (
                SELECT 1
                FROM administradores a
                WHERE a.usuario_id = usuarios.id
            ) AS administrador

        FROM usuarios
        WHERE id = ?
    `;

    db.query(sql, [id], callback);
}

function buscarFotoPerfilPorId(id, callback) {
    const sql = `
        SELECT foto_perfil
        FROM usuarios
        WHERE id = ?
    `;

    db.query(sql, [id], callback);
}

function atualizarFotoPerfil(
    usuarioId,
    fotoPerfil,
    callback
) {
    const sql = `
        UPDATE usuarios
        SET foto_perfil = ?
        WHERE id = ?
    `;

    db.query(
        sql,
        [fotoPerfil, usuarioId],
        callback
    );
}

// Expõe dados de apresentação e totais de contas ativas, sem incluir CPF, telefone, e-mail ou senha.
function buscarPerfilPublico(usuarioId, callback) {
    const sql = `
        SELECT
            u.id,
            u.nome,
            u.username,
            u.cidade,
            u.estado,
            u.bairro,
            u.biografia,
            u.foto_perfil,
            IFNULL(ROUND(AVG(a.nota), 1), 0) AS media_avaliacoes,
            COUNT(a.id) AS total_avaliacoes,
            (
                SELECT COUNT(*)
                FROM seguidores s
                WHERE s.seguido_id = u.id
            ) AS total_seguidores,
            (
                SELECT COUNT(*)
                FROM itens i
                WHERE i.usuario_id = u.id
                AND i.status = 'Disponível'
            ) AS total_itens_disponiveis
        FROM usuarios u
        LEFT JOIN avaliacoes a
            ON a.avaliado_id = u.id
        WHERE u.id = ?
        AND u.status = 'ativo'
        GROUP BY
            u.id,
            u.nome,
            u.username,
            u.cidade,
            u.estado,
            u.bairro,
            u.biografia,
            u.foto_perfil
    `;

    db.query(sql, [usuarioId], callback);
}

function buscarSenhaPorId(id, callback) {
    const sql = `
        SELECT id, senha
        FROM usuarios
        WHERE id = ?
    `;

    db.query(
        sql,
        [id],
        callback
    );
}

// HTTP e Socket.IO consultam estes campos para comparar o JWT com o estado atual da conta.
function buscarStatusPorId(id, callback) {
    const sql = `
        SELECT
            id,
            status,
            email_verificado,
            sessao_versao
        FROM usuarios
        WHERE id = ?
    `;

    db.query(sql, [id], callback);
}

// dados do perfil

function buscarMediaAvaliacoes(usuarioId, callback) {
    const sql = `
        SELECT
            IFNULL(ROUND(AVG(nota), 1), 0) AS media_avaliacoes,
            COUNT(*) AS total_avaliacoes
        FROM avaliacoes
        WHERE avaliado_id = ?
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}


function atualizarUsuario(usuario, callback) {
    const sql = `
        UPDATE usuarios
        SET
            nome = ?,
            username = COALESCE(?, username),
            telefone = ?,
            cidade = ?,
            estado = ?,
            bairro = ?,
            biografia = ?
        WHERE id = ?
    `;

    db.query(sql, [
        usuario.nome,
        usuario.username ?? null,
        usuario.telefone,
        usuario.cidade,
        usuario.estado,
        usuario.bairro,
        usuario.biografia,
        usuario.id
    ], callback);
}


function excluirUsuario(id, callback) {
    const sql = `
        DELETE FROM usuarios
        WHERE id = ?
    `;

    db.query(sql, [id], callback);
}

// Reúne as fotos da conta e dos itens antes da exclusão; UNION evita repetir o mesmo nome na limpeza.
function listarArquivosDoUsuario(id, callback) {
    const sql = `
        SELECT foto_perfil AS filename
        FROM usuarios
        WHERE id = ?

        UNION

        SELECT foto_documento AS filename
        FROM usuarios
        WHERE id = ?

        UNION

        SELECT imagens_itens.caminho_imagem AS filename
        FROM imagens_itens
        JOIN itens
            ON itens.id = imagens_itens.item_id
        WHERE itens.usuario_id = ?
    `;

    db.query(sql, [id, id, id], callback);
}

// recuperação de acesso

function buscarUsuarioParaRecuperacao(email, callback) {
    const sql = `
        SELECT id, email
        FROM usuarios
        WHERE email = ?
    `;

    db.query(
        sql,
        [email],
        callback
    );
}

function criarRecuperacao(usuarioId, codigoHash, callback) {
    const sql = `
        INSERT INTO recuperacoes_senha
        (usuario_id, codigo_hash, expira_em)
        VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))
    `;

    db.query(
        sql,
        [usuarioId, codigoHash],
        callback
    );
}

function invalidarRecuperacoesPendentes(
    usuarioId,
    callback
) {
    const sql = `
        UPDATE recuperacoes_senha
        SET usado = TRUE
        WHERE usuario_id = ?
        AND usado = FALSE
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

function buscarRecuperacaoRecente(
    usuarioId,
    callback
) {
    const sql = `
        SELECT id
        FROM recuperacoes_senha
        WHERE usuario_id = ?
        AND criado_em > DATE_SUB(
            NOW(),
            INTERVAL 1 MINUTE
        )
        ORDER BY id DESC
        LIMIT 1
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

// Só devolve códigos com hash correspondente, ainda não usados e dentro do prazo de quinze minutos.
function buscarRecuperacao(
    usuarioId,
    codigoHash,
    callback
) {
    const sql = `
        SELECT *
        FROM recuperacoes_senha
        WHERE usuario_id = ?
        AND codigo_hash = ?
        AND usado = FALSE
        AND expira_em > NOW()
        ORDER BY id DESC
        LIMIT 1
    `;

    db.query(
        sql,
        [usuarioId, codigoHash],
        callback
    );
}

function marcarRecuperacaoComoUsada(
    id,
    callback
) {
    const sql = `
        UPDATE recuperacoes_senha
        SET usado = TRUE
        WHERE id = ?
    `;

    db.query(
        sql,
        [id],
        callback
    );
}

// confirmação de e-mail

function criarVerificacaoEmail(
    usuarioId,
    codigoHash,
    callback
) {
    const sql = `
        INSERT INTO verificacoes_email
        (usuario_id, codigo_hash, expira_em)
        VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))
    `;

    db.query(
        sql,
        [usuarioId, codigoHash],
        callback
    );
}

function invalidarVerificacoesPendentes(
    usuarioId,
    callback
) {
    const sql = `
        UPDATE verificacoes_email
        SET usado = TRUE
        WHERE usuario_id = ?
        AND usado = FALSE
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

function buscarVerificacaoRecente(
    usuarioId,
    callback
) {
    const sql = `
        SELECT id
        FROM verificacoes_email
        WHERE usuario_id = ?
        AND criado_em > DATE_SUB(
            NOW(),
            INTERVAL 1 MINUTE
        )
        ORDER BY id DESC
        LIMIT 1
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

// A confirmação usa o mesmo critério de validade da recuperação, mas consulta os códigos de verificação de e-mail.
function buscarVerificacaoEmail(
    usuarioId,
    codigoHash,
    callback
) {
    const sql = `
        SELECT id
        FROM verificacoes_email
        WHERE usuario_id = ?
        AND codigo_hash = ?
        AND usado = FALSE
        AND expira_em > NOW()
        ORDER BY id DESC
        LIMIT 1
    `;

    db.query(
        sql,
        [usuarioId, codigoHash],
        callback
    );
}

function marcarVerificacaoComoUsada(
    id,
    callback
) {
    const sql = `
        UPDATE verificacoes_email
        SET usado = TRUE
        WHERE id = ?
    `;

    db.query(
        sql,
        [id],
        callback
    );
}

function marcarEmailComoVerificado(
    usuarioId,
    callback
) {
    const sql = `
        UPDATE usuarios
        SET email_verificado = TRUE
        WHERE id = ?
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

// Alterar o hash e incrementar a versão na mesma consulta permite recusar os JWTs anteriores em acessos seguintes.
function atualizarSenha(
    id,
    senha,
    callback
) {
    const sql = `
        UPDATE usuarios
        SET
            senha = ?,
            sessao_versao = sessao_versao + 1
        WHERE id = ?
    `;
    db.query(
        sql,
        [senha, id],
        callback
    );
}

function listarParaAdministracao(
    callback
) {
    const sql = `
        SELECT
            u.id,
            u.nome,
            u.username,
            u.email,
            u.telefone,
            u.cidade,
            u.bairro,
            u.status,
            u.criado_em,

            EXISTS (
                SELECT 1
                FROM administradores a
                WHERE a.usuario_id = u.id
            ) AS administrador

        FROM usuarios u
        ORDER BY u.id DESC
    `;

    db.query(sql, callback);
}

function atualizarStatusAdministrativo(
    usuarioId,
    status,
    callback
) {
    const sql = `
        UPDATE usuarios
        SET status = ?
        WHERE id = ?
    `;

    db.query(
        sql,
        [
            status,
            usuarioId
        ],
        callback
    );
}

module.exports = {
    criarUsuario,
    buscarPorEmailOuCpf,
    buscarPorIdentificador,
    buscarPorEmail,
    buscarPorId,
    buscarPerfilPublico,
    buscarSenhaPorId,
    buscarStatusPorId,
    buscarMediaAvaliacoes,
    atualizarUsuario,
    excluirUsuario,
    listarArquivosDoUsuario,
    buscarUsuarioParaRecuperacao,
    criarRecuperacao,
    invalidarRecuperacoesPendentes,
    buscarRecuperacaoRecente,
    buscarRecuperacao,
    marcarRecuperacaoComoUsada,
    atualizarSenha,
    listarParaAdministracao,
    atualizarStatusAdministrativo,
    criarVerificacaoEmail,
    invalidarVerificacoesPendentes,
    buscarVerificacaoRecente,
    buscarVerificacaoEmail,
    marcarVerificacaoComoUsada,
    marcarEmailComoVerificado,
    buscarFotoPerfilPorId,
    atualizarFotoPerfil,
};
