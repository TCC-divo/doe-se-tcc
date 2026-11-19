const nodemailer = require("nodemailer");

// As três mensagens compartilham o transporte SMTP; gerar e validar os códigos fica no controller e no model.
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
    }
});

async function enviarCodigoRecuperacao(email, codigo) {
    await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: email,
        subject: "Código de recuperação de senha - Doe-se",
        text: `Seu código para redefinir a senha é: ${codigo}. Ele expira em 15 minutos.`,
        html: `
            <h1>Doe-se</h1>
            <p>Recebemos uma solicitação para redefinir sua senha.</p>
            <p>Use este código:</p>
            <h2>${codigo}</h2>
            <p>O código expira em 15 minutos.</p>
            <p>Se você não solicitou a alteração, ignore este e-mail.</p>
        `
    });
}

async function enviarCodigoVerificacao(email, codigo) {
    await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: email,
        subject: "Confirme seu e-mail - Doe-se",
        text: `Seu código de confirmação é: ${codigo}. Ele expira em 15 minutos.`,
        html: `
            <h1>Doe-se</h1>
            <p>Confirme que este e-mail pertence a você.</p>
            <p>Use este código:</p>
            <h2>${codigo}</h2>
            <p>O código expira em 15 minutos.</p>
        `
    });
}

// O remetente continua sendo o endereço configurado; replyTo direciona a resposta ao e-mail do formulário.
async function enviarMensagemSuporte({nome, email, assunto, mensagem}) {
    if (!process.env.EMAIL_HOST || !process.env.EMAIL_FROM) throw new Error('SMTP não configurado');
    await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: process.env.SUPPORT_EMAIL || 'doe.se.contato@gmail.com',
        replyTo: email,
        subject: 'Suporte Doe-se: ' + assunto,
        text: 'Nome: ' + nome + '\nE-mail: ' + email + '\n\n' + mensagem
    });
}

module.exports = {
    enviarMensagemSuporte,
    enviarCodigoRecuperacao,
    enviarCodigoVerificacao
};