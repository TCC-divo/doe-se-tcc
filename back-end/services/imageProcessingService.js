const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
// Decodifica cada arquivo e gera um JPEG sem os metadados originais antes da moderação e da gravação no banco.
async function limparMetadadosImagens(imagens = []) {
    // Cada conversão termina antes da próxima: ao falhar, o controller pode limpar todos os arquivos sem corridas.
    for (const arquivo of imagens) {
        const original = arquivo.path;
        const nomeOriginal = arquivo.filename;
        const destino = original + '.normalizada.jpg';
        let etapa = 'leitura';
        try {
            const entrada = await fs.promises.readFile(original);
            etapa = 'decodificacao';
            const imagem = sharp(entrada, { limitInputPixels: 40000000, animated: false });
            const meta = await imagem.metadata();
            if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw new Error('Formato inválido');
            const buffer = await imagem.rotate().flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer();
            etapa = 'gravacao';
            await fs.promises.writeFile(destino, buffer);
            // Atualiza o objeto recebido do Multer para que moderação, persistência e limpeza usem o arquivo convertido.
            arquivo.path = destino;
            arquivo.filename = path.basename(destino);
            arquivo.mimetype = 'image/jpeg';
            arquivo.size = buffer.length;
            await fs.promises.unlink(original).catch(erro => console.error('Falha ao remover imagem temporária:', erro.code));
        } catch (causa) {
            await fs.promises.unlink(destino).catch(() => {});
            arquivo.path = original;
            arquivo.filename = nomeOriginal;
            console.error('Falha ao processar imagem:', { etapa, code: causa.code || null, message: causa.message });
            const erro = new Error(etapa === 'decodificacao'
                ? 'Não foi possível ler a imagem. Envie um JPG, PNG ou WEBP válido, de até 40 megapixels.'
                : 'Não foi possível processar a imagem no servidor. Tente novamente.');
            erro.statusCode = etapa === 'decodificacao' ? 422 : 500; erro.cause = causa;
            throw erro;
        }
    }
}
module.exports = { limparMetadadosImagens };
