const fs = require("fs");

// verificação de conteúdo das imagens
function criarErroModeracao(mensagem, statusCode) {
    const erro = new Error(mensagem);

    erro.statusCode = statusCode;

    return erro;
}

async function moderarImagens(imagens) {
    const arquivos = imagens || [];

    if (arquivos.length === 0) {
        return;
    }

    // Sem acesso configurado à moderação, o upload não prossegue; o controller trata a falha e limpa os arquivos.
    if (!process.env.OPENAI_API_KEY) {
        throw criarErroModeracao(
            "A verificação de imagens não está configurada.",
            503
        );
    }

    for (const arquivo of arquivos) {
        const conteudo = await fs.promises.readFile(
            arquivo.path
        );

        const resposta = await fetch(
            "https://api.openai.com/v1/moderations",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: "omni-moderation-latest",
                    input: [{
                        type: "image_url",
                        image_url: {
                            url: `data:${arquivo.mimetype};base64,${conteudo.toString("base64")}`
                        }
                    }]
                })
            }
        );

        if (!resposta.ok) {
            throw criarErroModeracao(
                "Não foi possível verificar as imagens agora.",
                503
            );
        }

        const dados = await resposta.json();
        const resultado = dados.results && dados.results[0];
        const categorias = resultado && resultado.categories || {};

        // A recusa atual considera estas duas categorias da resposta, e não o indicador geral flagged.
        if (
            categorias.sexual ||
            categorias["sexual/minors"]
        ) {
            throw criarErroModeracao(
                "Uma ou mais imagens foram recusadas por conteúdo inadequado.",
                422
            );
        }
    }
}

module.exports = {
    moderarImagens
};
