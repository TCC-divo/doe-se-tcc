const multer = require("multer");
const path = require("path");
const fs = require("fs");

// O diretório padrão permanece em back-end/uploads; testes podem isolar arquivos via UPLOADS_DIR.
const pastaUploads = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, "..", "uploads");
if (!fs.existsSync(pastaUploads)) {
  fs.mkdirSync(pastaUploads, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, pastaUploads),
  filename: (req, file, cb) => {
    const sufixoUnico = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const extensao = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${sufixoUnico}${extensao}`);
  }
});

const extensoesPermitidas = [".jpg", ".jpeg", ".png", ".webp"];
const mimeTypesPermitidos = ["image/jpeg", "image/png", "image/webp"];
// Este filtro confere extensão e MIME informado. A leitura real da imagem ocorre depois, no imageProcessingService.
const fileFilter = (req, file, cb) => {
  const extensao = path.extname(file.originalname).toLowerCase();
  const extensaoValida = extensoesPermitidas.includes(extensao);
  const mimeValido = mimeTypesPermitidos.includes(file.mimetype) || ["", "application/octet-stream", "image/x-webp", "image/jpg"].includes(file.mimetype);
  if (extensaoValida && mimeValido) return cb(null, true);
  return cb(new Error("Apenas imagens JPG, JPEG, PNG e WEBP são permitidas."), false);
};

// O Multer grava os arquivos antes do controller; se a validação posterior falhar, o controller tenta removê-los.
module.exports = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter
});