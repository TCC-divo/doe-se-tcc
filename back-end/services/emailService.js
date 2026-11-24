const URL_API_EMAIL = "https://api.resend.com/emails";

async function enviarEmail({ to, subject, text, html, replyTo }) {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const remetente = process.env.EMAIL_FROM?.trim();

    if (!apiKey || !remetente) {
        const erro = new Error("O provedor de e-mail não está configurado.");
        erro.code = "EMAIL_NOT_CONFIGURED";
        throw erro;
    }

    const resposta = await fetch(URL_API_EMAIL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: remetente,
            to: [to],
            subject,
            text,
            html,
            ...(replyTo ? { reply_to: replyTo } : {})
        })
    });

    const resultado = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
        const erro = new Error("O provedor recusou o envio do e-mail.");
        erro.code = String(
            resultado.name || resultado.statusCode || `RESEND_HTTP_${resposta.status}`
        ).slice(0, 80);
        erro.statusCode = resposta.status;
        erro.providerMessage = String(resultado.message || "")
            .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail ocultado]")
            .replace(/Bearer\s+\S+/gi, "Bearer [ocultado]")
            .slice(0, 300);
        throw erro;
    }

    return resultado;
}

async function enviarCodigoRecuperacao(email, codigo) {
    await enviarEmail({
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
    await enviarEmail({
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

async function enviarMensagemSuporte({ nome, email, assunto, mensagem }) {
    await enviarEmail({
        to: process.env.SUPPORT_EMAIL || "doe.se.contato@gmail.com",
        replyTo: email,
        subject: `Suporte Doe-se: ${assunto}`,
        text: `Nome: ${nome}\nE-mail: ${email}\n\n${mensagem}`
    });
}

module.exports = {
    enviarMensagemSuporte,
    enviarCodigoRecuperacao,
    enviarCodigoVerificacao
};
