# Doe-se

Plataforma acadêmica para doação e reaproveitamento de objetos em bom estado. Aproxima quem deseja doar de pessoas interessadas e permite combinar a retirada pelo chat.

## Tecnologias e estrutura

- front-end/: HTML, CSS e JavaScript puro; estilos e scripts compartilhados, imagens oficiais e fontes em uploads/.
- back-end/: Node.js e Express; routes, controllers, models, middleware, services e config.
- back-end/DATABASE.sql: estrutura MySQL e categorias iniciais, sem contas, mensagens ou publicações.

## Instalação

Requer Node.js 22 ou superior, npm e MySQL/MariaDB compatível com o esquema. O desenvolvimento usou XAMPP. Crie um banco novo e vazio e importe back-end/DATABASE.sql pelo phpMyAdmin ou cliente MySQL. Não importe sobre um banco com dados a preservar. O pacote não inclui dados pessoais ou uploads de usuários; o checkout de desenvolvimento original os preserva.

No terminal, execute:

```powershell
cd back-end
npm ci
Copy-Item .env.example .env
```

Edite .env com DB_HOST, DB_USER, DB_PASSWORD e DB_NAME do banco criado. Configure JWT_SECRET com uma chave forte e exclusiva. Uma opção para gerar a chave é:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Configure também PORT, FRONTEND_ORIGIN, RESEND_API_KEY, EMAIL_FROM, SUPPORT_EMAIL e OPENAI_API_KEY. Use como remetente um endereço do domínio verificado na Resend, por exemplo `Doe-se <notificacoes@doe-se.sophiacaradesign.com.br>`. Os valores do exemplo são placeholders; obtenha a chave de API na Resend e guarde-a somente no `.env` local ou nas variáveis privadas do Render. Verificação/recuperação de conta e suporte dependem da configuração do provedor de e-mail; a moderação de imagens depende da chave e do acesso ao serviço. Preserve essas validações. Não publique o arquivo `.env` nem a chave da Resend.

Inicie a API com npm start (porta padrão 3000). Sirva front-end/ com um servidor HTTP estático, como Live Server do VS Code, e abra index.html. O endereço da API é definido em front-end/config.js. A origem usada pelo frontend deve constar em FRONTEND_ORIGIN. Ao servir a raiz completa, a URL usual é http://127.0.0.1:5500/front-end/index.html; ao servir apenas front-end/, use http://127.0.0.1:5500/index.html.

## Funcionalidades

Cadastro e verificação de e-mail, login, recuperação de senha, publicação e edição de doações, imagens moderadas, catálogo com pesquisa/filtros, solicitações, chat em tempo real, notificações, perfis, seguidores, entrega, avaliações e administração. Os endpoints administrativos exigem permissão registrada no banco; não há credenciais administrativas padrão neste pacote.


