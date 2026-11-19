const crypto = require("crypto");
const fs = require("fs");
const path = require("path");


//renovação local da configuração de segurança.

//execute com: npm run security:refresh-env

// este comando cria uma nova chave jwt aleatória e registra as origens locais permitidas para o frontend no arquivo .env. 
// a chave jwt é usada para assinar os tokens de login; por isso, ao renová-la, todos os tokens anteriores deixam de ser válidos e os usuários precisam entrar novamente.
// o valor nunca é exibido no terminal e o .env não deve ser enviado ao github.
// vamos usar apenas se a chave precisar ser substituída, por exemplo, após um possível vazamento. depois de executar, reinicie a api para ela carregar a nova chave, com ctrl c + npm run start.

const caminhoEnv = path.join(__dirname, "..", ".env");
const quebraLinha = "\r\n";
const segredo = crypto.randomBytes(48)
    .toString("base64url");

function atualizarVariavel(texto, nome, valor) {

    // substitui uma variável existente ou acrescenta uma nova ao final do .env
    const expressao = new RegExp(
        `^${nome}=.*$`,
        "m"
    );
    const linha = `${nome}=${valor}`;

    if (expressao.test(texto)) {
        return texto.replace(expressao, linha);
    }

    const fim = texto.endsWith("\n") ? "" : quebraLinha;

    return `${texto}${fim}${linha}${quebraLinha}`;
}

// lê o .env atual quando ele existe; caso contrário, cria seu conteúdo do zero
let conteudo = fs.existsSync(caminhoEnv)
    ? fs.readFileSync(caminhoEnv, "utf8")
    : "";

// cria um segredo longo e imprevisível para assinar os novos tokens jwt
conteudo = atualizarVariavel(
    conteudo,
    "JWT_SECRET",
    segredo
);

// permite somente os endereços locais usados pelo frontend durante o desenvolvimento
conteudo = atualizarVariavel(
    conteudo,
    "FRONTEND_ORIGIN",
    "http://localhost:5500,http://127.0.0.1:5500"
);

// salva as alterações no mesmo arquivo de ambiente utilizado pela api
fs.writeFileSync(caminhoEnv, conteudo, "utf8");

console.log(
    "Configuração de segurança renovada. Reinicie a API para aplicar a nova chave JWT."
);
