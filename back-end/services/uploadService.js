const fs = require("fs");
const path = require("path");
const { Client } = require("basic-ftp");

const pastaUploads = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, "..", "uploads");

const modoArmazenamento = (process.env.IMAGE_STORAGE || "local").toLowerCase();
if (!["local", "hostgator_ftps"].includes(modoArmazenamento)) {
  throw new Error("IMAGE_STORAGE deve ser 'local' ou 'hostgator_ftps'.");
}

const usarFtps = modoArmazenamento === "hostgator_ftps";
const nomesVariaveisFtps = [
  "MEDIA_FTPS_HOST",
  "MEDIA_FTPS_USERNAME",
  "MEDIA_FTPS_PASSWORD",
  "MEDIA_FTPS_REMOTE_DIR",
  "MEDIA_PUBLIC_BASE_URL"
];
const faltandoFtps = usarFtps
  ? nomesVariaveisFtps.filter(nome => !process.env[nome])
  : [];

if (faltandoFtps.length) {
  throw new Error(
    `IMAGE_STORAGE=hostgator_ftps exige configurar: ${faltandoFtps.join(", ")}`
  );
}

const diretorioRemotoInformado = usarFtps
  ? process.env.MEDIA_FTPS_REMOTE_DIR.trim()
  : "";
const diretorioRemoto = usarFtps
  ? path.posix.normalize(diretorioRemotoInformado)
  : "";
if (
  usarFtps &&
  (!path.posix.isAbsolute(diretorioRemotoInformado) ||
    diretorioRemotoInformado.split("/").includes(".."))
) {
  throw new Error("MEDIA_FTPS_REMOTE_DIR deve ser um caminho absoluto seguro.");
}

const urlBasePublica = usarFtps
  ? process.env.MEDIA_PUBLIC_BASE_URL.replace(/\/+$/, "")
  : "";
if (usarFtps) {
  let urlPublica;
  try {
    urlPublica = new URL(urlBasePublica);
  } catch {
    throw new Error("MEDIA_PUBLIC_BASE_URL deve ser uma URL HTTPS válida.");
  }

  if (
    urlPublica.protocol !== "https:" ||
    urlPublica.username ||
    urlPublica.password ||
    urlPublica.search ||
    urlPublica.hash
  ) {
    throw new Error("MEDIA_PUBLIC_BASE_URL deve usar HTTPS e não conter query ou fragmento.");
  }
}

const portaFtps = Number(process.env.MEDIA_FTPS_PORT || 21);
if (usarFtps && (!Number.isInteger(portaFtps) || portaFtps < 1 || portaFtps > 65535)) {
  throw new Error("MEDIA_FTPS_PORT deve ser uma porta válida.");
}

async function comClienteFtps(operacao) {
  const cliente = new Client(20000);

  try {
    await cliente.access({
      host: process.env.MEDIA_FTPS_HOST,
      port: portaFtps,
      user: process.env.MEDIA_FTPS_USERNAME,
      password: process.env.MEDIA_FTPS_PASSWORD,
      secure: true,
      // O servidor FTP responde no domínio do site, mas apresenta o certificado da HostGator.
      secureOptions: {
        rejectUnauthorized: true,
        servername: process.env.MEDIA_FTPS_TLS_SERVERNAME ||
          (process.env.MEDIA_FTPS_HOST === 'ftp.sophiacaradesign.com.br'
            ? 'sh00082.hostgator.com.br' : process.env.MEDIA_FTPS_HOST)
      }
    });
    return await operacao(cliente);
  } catch (erro) {
    console.error("Falha no armazenamento FTPS de imagens:", erro);
    throw new Error("Não foi possível acessar o armazenamento de imagens. Tente novamente.");
  } finally {
    cliente.close();
  }
}

function caminhoRemoto(nomeArquivo) {
  return path.posix.join(diretorioRemoto, path.posix.basename(nomeArquivo));
}

async function armazenarImagens(imagens = []) {
  if (!usarFtps) return imagens;

  await comClienteFtps(async cliente => {
    for (const imagem of imagens) {
      const caminhoLocal = imagem.path;
      const chave = path.basename(imagem.filename || caminhoLocal || "");
      if (!caminhoLocal || !chave) {
        throw new Error("A imagem não possui arquivo temporário ou nome válido para armazenamento.");
      }

      await cliente.uploadFrom(caminhoLocal, caminhoRemoto(chave));
      imagem.filename = chave;
      imagem.storageProvider = "hostgator_ftps";

      await fs.promises.unlink(caminhoLocal).catch(erro => {
        if (erro.code !== "ENOENT") throw erro;
      });
    }
  });

  return imagens;
}

async function removerArquivosRemotos(nomes) {
  if (!usarFtps || nomes.length === 0) return;

  await comClienteFtps(async cliente => {
    for (const nome of nomes) {
      await cliente.remove(caminhoRemoto(nome));
    }
  });
}

async function removerImagens(imagens) {
  const arquivos = imagens || [];
  const nomes = arquivos
    .map(imagem => path.basename(imagem.filename || imagem.caminho_imagem || ""))
    .filter(Boolean);

  let erroRemocaoRemota;
  try {
    await removerArquivosRemotos(nomes);
  } catch (erro) {
    erroRemocaoRemota = erro;
  }

  await Promise.all(arquivos.map(async imagem => {
    const nomeArquivo = path.basename(imagem.filename || imagem.caminho_imagem || "");
    if (!nomeArquivo) return;

    const caminhoArquivo = path.join(pastaUploads, nomeArquivo);
    try {
      await fs.promises.unlink(imagem.path || caminhoArquivo);
    } catch (erro) {
      if (erro.code !== "ENOENT") throw erro;
    }
  }));

  if (erroRemocaoRemota) throw erroRemocaoRemota;
}

module.exports = {
  armazenarImagens,
  removerImagens,
  usarFtps,
  urlPublicaImagem: chave => usarFtps && chave
    ? `${urlBasePublica}/${encodeURIComponent(path.basename(chave))}`
    : null
};
