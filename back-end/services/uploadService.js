const fs = require("fs");
const path = require("path");
const pastaUploads = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, "..", "uploads");

async function removerImagens(imagens) {
  const arquivos = imagens || [];
  await Promise.all(arquivos.map(async imagem => {
    // Aceita tanto o objeto do Multer quanto o registro do banco e usa só o nome dentro da pasta de uploads.
    const nomeArquivo = path.basename(imagem.filename || imagem.caminho_imagem || "");
    if (!nomeArquivo) return;
    const caminhoArquivo = path.join(pastaUploads, nomeArquivo);
    try {
      await fs.promises.unlink(caminhoArquivo);
    } catch (erro) {
      // Um arquivo já ausente não impede a limpeza dos demais.
      if (erro.code !== "ENOENT") throw erro;
    }
  }));
}

module.exports = { removerImagens };