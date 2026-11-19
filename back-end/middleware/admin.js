const db = require("../config/database");

// validação do acesso administrativo
function verificarAdministrador(
    req,
    res,
    next
) {
    if (
        !req.usuario ||
        !req.usuario.id
    ) {
        return res.status(401).json({
            mensagem:
                "Usuário não autenticado."
        });
    }

    // A permissão é consultada no banco a cada acesso; o middleware de JWT deve preencher req.usuario antes.
    const sql = `
        SELECT id
        FROM administradores
        WHERE usuario_id = ?
        LIMIT 1
    `;

    db.query(
        sql,
        [req.usuario.id],
        (err, administradores) => {
            if (err) {
                console.error(
                    "Erro ao verificar administrador:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao verificar permissão."
                });
            }

            if (
                !administradores ||
                administradores.length === 0
            ) {
                return res.status(403).json({
                    mensagem:
                        "Acesso permitido apenas para administradores."
                });
            }

            next();
        }
    );
}

module.exports = verificarAdministrador;
