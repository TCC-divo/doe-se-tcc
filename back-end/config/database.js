const mysql = require("mysql2");
require("dotenv").config({
    path: require("path").join(
        __dirname,
        "..",
        ".env"
    )
});

const ambienteProducao = process.env.NODE_ENV === "production";
const sslBanco = process.env.DB_SSL === "true"
    ? {
        minVersion: "TLSv1.2",
        ...(process.env.DB_SSL_CA
            ? { ca: process.env.DB_SSL_CA }
            : {})
    }
    : undefined;

if (
    ambienteProducao &&
    (!process.env.DB_HOST ||
        !process.env.DB_USER ||
        !process.env.DB_PASSWORD ||
        !process.env.DB_NAME)
) {
    throw new Error(
        "Em produção, configure DB_HOST, DB_USER, DB_PASSWORD e DB_NAME no .env."
    );
}

// conexão com o banco
// O pool reaproveita até dez conexões. Transações precisam reservar uma delas e devolvê-la ao terminar.
const connection = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "doe_se",
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0,
    ssl: sslBanco
});

// Esta consulta inicial apenas verifica a conexão; os models continuam usando o pool exportado abaixo.
connection.getConnection((err, conn) => {
    if (err) {
        console.error(
            "❌ Erro ao conectar ao banco de dados:",
            err.message
        );

        return;
    }

    console.log(
        "✅ Conectado ao banco de dados MySQL com sucesso!"
    );

    conn.release();
});

module.exports = connection;
