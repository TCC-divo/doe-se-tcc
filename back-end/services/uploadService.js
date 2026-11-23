const fs = require("fs");
const path = require("path");
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const pastaUploads = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, "..", "uploads");

const modoArmazenamento = (process.env.IMAGE_STORAGE || "local").toLowerCase();
if (!['local', 'r2'].includes(modoArmazenamento)) {
  throw new Error("IMAGE_STORAGE deve ser 'local' ou 'r2'.");
}

const usarR2 = modoArmazenamento === "r2";
const camposR2 = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_BASE_URL"
];
const faltandoR2 = usarR2
  ? camposR2.filter(nome => !process.env[nome])
  : [];

if (faltandoR2.length) {
  throw new Error(`IMAGE_STORAGE=r2 exige configurar: ${faltandoR2.join(", ")}`);
}

const basePublicaR2 = process.env.R2_PUBLIC_BASE_URL
  ? process.env.R2_PUBLIC_BASE_URL.replace(/\/+$/, "")
  : "";
if ((usarR2 || basePublicaR2) && !/^https:\/\//i.test(basePublicaR2)) {
  throw new Error("R2_PUBLIC_BASE_URL deve usar HTTPS.");
}
if (usarR2 && process.env.R2_ENDPOINT && !/^https:\/\//i.test(process.env.R2_ENDPOINT)) {
  throw new Error("R2_ENDPOINT deve usar HTTPS.");
}
const clienteR2 = usarR2
  ? new S3Client({
      region: "auto",
      endpoint: process.env.R2_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
      }
    })
  : null;

async function armazenarImagens(imagens = []) {
  if (!usarR2) return imagens;

  for (const imagem of imagens) {
    const caminhoLocal = imagem.path;
    const chave = path.basename(imagem.filename || caminhoLocal || "");
    if (!caminhoLocal || !chave) {
      throw new Error("A imagem não possui arquivo temporário ou nome válido para armazenamento.");
    }

    const corpo = await fs.promises.readFile(caminhoLocal);
    await clienteR2.send(new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: chave,
      Body: corpo,
      ContentType: imagem.mimetype || "application/octet-stream",
      CacheControl: "public, max-age=31536000, immutable"
    }));

    imagem.filename = chave;
    imagem.storageProvider = "r2";

    await fs.promises.unlink(caminhoLocal).catch(erro => {
      if (erro.code !== "ENOENT") throw erro;
    });
  }

  return imagens;
}

async function removerArquivoR2(chave) {
  if (!usarR2 || !chave) return;

  try {
    await clienteR2.send(new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: chave
    }));
  } catch (erro) {
    if (erro.name !== "NoSuchKey" && erro.$metadata?.httpStatusCode !== 404) {
      throw erro;
    }
  }
}

async function removerImagens(imagens) {
  const arquivos = imagens || [];
  await Promise.all(arquivos.map(async imagem => {
    // Aceita tanto o objeto do Multer quanto o registro do banco e usa só o nome dentro da pasta de uploads.
    const nomeArquivo = path.basename(imagem.filename || imagem.caminho_imagem || "");
    if (!nomeArquivo) return;
    const caminhoArquivo = path.join(pastaUploads, nomeArquivo);
    let erroRemocaoR2;

    try {
      await removerArquivoR2(nomeArquivo);
    } catch (erro) {
      erroRemocaoR2 = erro;
    }

    try {
      await fs.promises.unlink(imagem.path || caminhoArquivo);
    } catch (erro) {
      // Um arquivo já ausente não impede a limpeza dos demais.
      if (erro.code !== "ENOENT") throw erro;
    }

    if (erroRemocaoR2) throw erroRemocaoR2;
  }));
}

module.exports = {
  armazenarImagens,
  removerImagens,
  usarR2,
  urlPublicaImagem: chave => basePublicaR2 && chave
    ? `${basePublicaR2}/${encodeURIComponent(path.basename(chave))}`
    : null
};
