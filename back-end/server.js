const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

require("dotenv").config({
    path: path.join(__dirname, ".env")
});

const { urlPublicaImagem } = require("./services/uploadService");

require("./config/database");

const multer = require("multer");
const configurarChat = require("./services/socketChatService");
const conversaModel = require("./models/conversaModel");
const userModel = require("./models/userModel");

const app = express();
const server = http.createServer(app);

// O Render recebe as conexões por um proxy; confia no salto encaminhado para
// que req.ip usado pelos limitadores represente o IP do visitante.
app.set("trust proxy", 1);

// Evita revelar Express nos cabeçalhos de resposta.
app.disable("x-powered-by");

const origensPermitidas = (
    process.env.FRONTEND_ORIGIN ||
    "http://localhost:5500,http://127.0.0.1:5500"
)
    .split(",")
    .map(origem => origem.trim())
    .filter(Boolean);

// A lista vem de FRONTEND_ORIGIN e é usada tanto pelas requisições HTTP quanto pelo Socket.IO.
const opcoesCors = {
    origin: (origem, callback) => {
        if (!origem || origensPermitidas.includes(origem)) {
            return callback(null, true);
        }

        return callback(
            new Error("Origem não autorizada."),
            false
        );
    },
    methods: ["GET", "POST", "PUT", "DELETE"]
};

// comunicação em tempo real
const io = new Server(server, {
    cors: {
        origin: origensPermitidas,
        methods: opcoesCors.methods
    }
});

// Os controllers recuperam esta instância com req.app.get("io") para avisar as salas do chat.
app.set("io", io);
configurarChat(io, { userModel, conversaModel });


// cabeçalhos básicos de segurança
app.use((req, res, next) => {
    res.setHeader(
        "X-Content-Type-Options",
        "nosniff"
    );
    res.setHeader(
        "X-Frame-Options",
        "DENY"
    );
    res.setHeader(
        "Referrer-Policy",
        "strict-origin-when-cross-origin"
    );
    res.setHeader(
        "Permissions-Policy",
        "geolocation=(self), camera=(), microphone=()"
    );
    res.setHeader(
        "Cross-Origin-Resource-Policy",
        req.path.startsWith("/uploads/")
            ? "cross-origin"
            : "same-site"
    );

    // A API não é uma página HTML, mas a política reduz o risco caso uma
    // resposta seja interpretada fora do fluxo esperado.
    res.setHeader(
        "Content-Security-Policy",
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
    );

    if (!req.path.startsWith("/uploads/")) {
        res.setHeader("Cache-Control", "no-store");
    }

    next();
});

app.use(cors(opcoesCors));
app.use(express.json({ limit: "1mb" }));
app.use(
    express.urlencoded({
        extended: true,
        limit: "1mb"
    })
);

// Endpoint público e mínimo para monitoramento externo de disponibilidade.
app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
});

// Exponha as imagens do mesmo diretório usado na gravação.
const pastaUploads = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(__dirname, "uploads");
app.use("/uploads", express.static(pastaUploads));
app.get("/uploads/:nomeArquivo", (req, res) => {
    const nomeArquivo = path.basename(req.params.nomeArquivo || "");
    const urlPublica = urlPublicaImagem(nomeArquivo);

    if (!nomeArquivo || nomeArquivo !== req.params.nomeArquivo || !urlPublica) {
        return res.status(404).end();
    }

    return res.redirect(302, urlPublica);
});

app.use('/enderecos', require('./routes/enderecoRoutes'));
app.use('/suporte', require('./routes/suporteRoutes'));
// A funcionalidade só é ativada quando o banco escolhido já recebeu a migração.
if (process.env.DOE_SE_SEGURANCA_CHAT === '1') app.use('/bloqueios', require('./routes/bloqueioRoutes'));


const userRoutes =
    require("./routes/userRoutes");

const itemRoutes =
    require("./routes/itemRoutes");

const solicitacaoRoutes =
    require("./routes/solicitacaoRoutes");

const comentarioRoutes =
    require("./routes/comentarioRoutes");

const conversaRoutes =
    require("./routes/conversaRoutes");

const mensagemRoutes =
    require("./routes/mensagemRoutes");

const avaliacaoRoutes =
    require("./routes/avaliacaoRoutes");

const denunciaRoutes =
    require("./routes/denunciaRoutes");

const adminRoutes =
    require("./routes/adminRoutes");

const seguidorRoutes =
    require("./routes/seguidorRoutes");

app.use(
    "/usuarios",
    userRoutes
);

app.use(
    "/itens",
    itemRoutes
);

app.use(
    "/solicitacoes",
    solicitacaoRoutes
);

app.use(
    "/comentarios",
    comentarioRoutes
);

app.use(
    "/conversas",
    conversaRoutes
);

app.use(
    "/conversas",
    mensagemRoutes
);

app.use(
    "/avaliacoes",
    avaliacaoRoutes
);

app.use(
    "/denuncias",
    denunciaRoutes
);

app.use(
    "/admin",
    adminRoutes
);

app.use(
    "/seguidores",
    seguidorRoutes
);

const notificacaoRoutes =
    require("./routes/notificacaoRoutes");

app.use(
    "/notificacoes",
    notificacaoRoutes
);

// Depois das rotas, converte falhas de upload e de origem em respostas que o frontend consegue exibir.
app.use(
    (
        erro,
        req,
        res,
        next
    ) => {
        if (erro.message === "Origem não autorizada.") {
            return res.status(403).json({
                mensagem: "Origem não autorizada."
            });
        }

        if (erro instanceof multer.MulterError) {
            const mensagens = {
                LIMIT_FILE_SIZE:
                    "Cada imagem pode ter no máximo 5 MB.",
                LIMIT_FILE_COUNT:
                    "Você pode enviar no máximo 5 imagens.",
                LIMIT_UNEXPECTED_FILE:
                    "Campo de imagem inválido."
            };

            return res.status(400).json({
                mensagem:
                    mensagens[erro.code] ||
                    "Erro ao enviar imagens."
            });
        }

        if (
            erro.message ===
            "Apenas imagens JPG, JPEG, PNG e WEBP são permitidas."
        ) {
            return res.status(400).json({
                mensagem: erro.message
            });
        }

        console.error(
            "Erro não tratado na API:",
            erro
        );

        return res.status(500).json({
            mensagem:
                "Erro interno do servidor."
        });
    }
);
// verificação rápida

app.get(
    "/",
    (req, res) => {
        res.send(
            "Servidor funcionando!"
        );
    }
);

if (require.main === module) {
    const porta = process.env.PORT || 3000;
    server.listen(porta, () => {
        console.log("Servidor iniciado e rodando na porta " + porta + "!");
    });
}

module.exports = { server, io };
