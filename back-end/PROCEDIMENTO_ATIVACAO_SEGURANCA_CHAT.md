# Ativação controlada de bloqueios e denúncias de conversa

Este procedimento é um roteiro de preparação. A execução no banco e no servidor utilizados pelo site requer autorização explícita.

## Antes da ativação

1. Agendar uma janela de manutenção e suspender gravações para evitar perda de dados durante a cópia ou uma eventual restauração.
2. Confirmar, no ambiente correto, o nome do banco e a origem do servidor. Conferir se a tabela `bloqueios_usuarios` ou as colunas `denunciado_id` e `criado_em` de `denuncias` já existem. A migração não é idempotente e não deve ser executada duas vezes.
3. Criar uma cópia completa consistente do banco, incluindo estrutura e dados, com a ferramenta de administração disponível. Armazená-la em local protegido e verificar sua restauração em outro banco isolado. Preservar também os arquivos de uploads e o código anterior.
4. Confirmar no banco de homologação que `20261119_bloqueios_denuncias_conversa.sql`, o código novo e o schema de instalação são compatíveis com a versão do MySQL/MariaDB utilizada.

## Ativação após autorização

1. Com gravações suspensas, aplicar **uma única vez** `migrations/20261119_bloqueios_denuncias_conversa.sql` ao banco confirmado. Não importar `DATABASE.sql` em um banco existente: ele é destinado a instalações novas.
2. Conferir a tabela, as chaves estrangeiras e únicas, os novos valores dos enums e as colunas acrescentadas. Confirmar que denúncias anteriores permanecem acessíveis.
3. Disponibilizar a versão validada do código e configurar `DOE_SE_SEGURANCA_CHAT=1` no processo do backend. Reiniciar esse processo para carregar tanto as rotas quanto a proteção do envio. Não alterar o segredo JWT como parte da ativação.
4. Em contas de teste autorizadas, conferir bloqueio e desbloqueio nas duas direções, preservação do histórico, recusa de envio, denúncia de conversa e atualização no painel administrativo. Conferir logs e recuperar o funcionamento normal somente após as verificações.

## Recuperação

- Se uma verificação falhar, manter as gravações suspensas, desativar `DOE_SE_SEGURANCA_CHAT` no processo e reiniciar o backend para remover as novas rotas e usar o fluxo anterior. Isso **não remove a migração** e não deve ser tratado como proteção de bloqueios pessoais.
- Com a funcionalidade desativada, bloqueios pessoais eventualmente criados deixam de ser aplicados. Avaliar essa consequência antes de retomar o acesso dos usuários.
- Alterações de esquema MySQL/MariaDB podem ser confirmadas implicitamente: uma falha da migração pode deixá-la parcialmente aplicada. Inspecionar o estado antes de qualquer nova tentativa; não executar novamente às cegas.
- Se for necessário restaurar o banco, usar a cópia completa validada e o procedimento operacional do ambiente. Uma restauração pode descartar gravações realizadas após o backup; preservar e avaliar esses dados antes de restaurar. Restaurar também a versão compatível do código e conferir login, chat e denúncias existentes.
