-- Estrutura inicial do Doe-se. Importar somente em banco novo/vazio.
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

CREATE TABLE `administradores` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `avaliacoes` (
  `id` int(11) NOT NULL,
  `conversa_id` int(11) NOT NULL,
  `avaliador_id` int(11) NOT NULL,
  `avaliado_id` int(11) NOT NULL,
  `nota` int(11) NOT NULL,
  `comentario` text NOT NULL,
  `data` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `categorias` (
  `id` int(11) NOT NULL,
  `nome` varchar(100) NOT NULL,
  `categoria_pai_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `comentarios` (
  `id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `comentario` varchar(500) NOT NULL,
  `data` timestamp NOT NULL DEFAULT current_timestamp(),
  `parent_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `conversas` (
  `id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `doador_id` int(11) NOT NULL,
  `interessado_id` int(11) NOT NULL,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `denuncias` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `tipo` enum('item proibido ou inadequado','violação de dados','pratica de coerção','conteúdo inadequado','não cumpriu o combinado') NOT NULL,
  `tipo_referencia` enum('usuario','item','comentario','mensagem') NOT NULL,
  `referencia_id` int(11) NOT NULL,
  `motivo` text NOT NULL,
  `status` enum('pendente','em análise','resolvida','rejeitada') NOT NULL DEFAULT 'pendente'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `enderecos` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `apelido` varchar(150) NOT NULL,
  `cep` varchar(150) DEFAULT NULL,
  `rua` varchar(150) DEFAULT NULL,
  `numero` varchar(150) DEFAULT NULL,
  `complemento` varchar(150) DEFAULT NULL,
  `cidade` varchar(150) NOT NULL,
  `estado` char(2) NOT NULL,
  `bairro` varchar(150) NOT NULL,
  `favorito` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `entregas_doacoes` (
  `item_id` int(11) NOT NULL,
  `conversa_id` int(11) NOT NULL,
  `solicitada_em` timestamp NOT NULL DEFAULT current_timestamp(),
  `confirmada_em` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `imagens_itens` (
  `id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `caminho_imagem` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `itens` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `categoria_id` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descricao` text NOT NULL,
  `estado` enum('Ótimo','Bom','Razoável') NOT NULL,
  `cidade` varchar(100) DEFAULT NULL,
  `estado_local` char(2) DEFAULT NULL,
  `bairro` varchar(100) DEFAULT NULL,
  `latitude` decimal(5,2) DEFAULT NULL,
  `longitude` decimal(5,2) DEFAULT NULL,
  `status` enum('Disponível','Reservado','Doado','Cancelado') DEFAULT 'Disponível',
  `data_doacao` datetime DEFAULT NULL,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `mensagens` (
  `id` int(11) NOT NULL,
  `conversa_id` int(11) NOT NULL,
  `remetente_id` int(11) NOT NULL,
  `mensagem` text NOT NULL,
  `lida` tinyint(1) NOT NULL DEFAULT 0,
  `enviada_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `notificacoes` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `item_id` int(11) DEFAULT NULL,
  `conversa_id` int(11) DEFAULT NULL,
  `usuario_referencia_id` int(11) DEFAULT NULL,
  `tipo` enum('lembrete_status_item','nova_solicitacao','solicitacao_aceita','nova_pergunta_item','resposta_pergunta_item','novo_seguidor','status_item_atualizado','solicitacao_recusada') NOT NULL,
  `mensagem` varchar(255) NOT NULL,
  `lida` tinyint(1) NOT NULL DEFAULT 0,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `recuperacoes_senha` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `codigo_hash` varchar(64) NOT NULL,
  `expira_em` datetime NOT NULL,
  `usado` tinyint(1) DEFAULT 0,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `seguidores` (
  `id` int(11) NOT NULL,
  `seguidor_id` int(11) NOT NULL,
  `seguido_id` int(11) NOT NULL,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `solicitacoes` (
  `id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `mensagem` text NOT NULL,
  `status` enum('pendente','aceita','recusada') NOT NULL DEFAULT 'pendente',
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `tentativas_login` (
  `email` varchar(200) NOT NULL,
  `tentativas` int(11) NOT NULL DEFAULT 0,
  `bloqueado_ate` datetime DEFAULT NULL,
  `atualizado_em` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `usuarios` (
  `id` int(11) NOT NULL,
  `nome` varchar(100) NOT NULL,
  `username` varchar(30) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `email` varchar(200) NOT NULL,
  `telefone` varchar(20) NOT NULL,
  `cpf` varchar(14) NOT NULL,
  `senha` varchar(255) NOT NULL,
  `sessao_versao` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `cidade` varchar(100) NOT NULL,
  `estado` char(2) NOT NULL,
  `bairro` varchar(100) NOT NULL,
  `biografia` varchar(280) DEFAULT NULL,
  `foto_perfil` varchar(255) DEFAULT NULL,
  `foto_documento` varchar(255) DEFAULT NULL,
  `email_verificado` tinyint(1) DEFAULT 0,
  `status` enum('ativo','bloqueado','pendente') DEFAULT 'ativo',
  `ultimo_acesso` datetime DEFAULT NULL,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `verificacoes_email` (
  `id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `codigo_hash` varchar(64) NOT NULL,
  `expira_em` datetime NOT NULL,
  `usado` tinyint(1) DEFAULT 0,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `categorias` (`id`, `nome`, `categoria_pai_id`) VALUES
(1, 'Móveis', NULL),
(2, 'Eletrodomésticos', NULL),
(3, 'Roupas', NULL),
(4, 'Livros', NULL),
(5, 'Outros', NULL),
(6, 'Cadeiras e bancos', 1),
(7, 'Mesas', 1),
(8, 'Organização', 1),
(9, 'Cozinha', 2),
(10, 'Lavanderia', 2),
(11, 'Pequenos aparelhos', 2),
(12, 'Femininas', 3),
(13, 'Masculinas', 3),
(14, 'Infantis', 3),
(15, 'Calçados', 3),
(16, 'Literatura', 4),
(17, 'Didáticos', 4),
(18, 'Infantil', 4),
(19, 'HQs e revistas', 4),
(20, 'Brinquedos', 5),
(21, 'Papelaria', 5),
(22, 'Esporte e lazer', 5),
(23, 'Sofás e poltronas', 1),
(24, 'Camas e colchões', 1),
(25, 'Armários e estantes', 1),
(26, 'Geladeiras e freezers', 2),
(27, 'Ventiladores', 2),
(28, 'Acessórios', 3),
(29, 'Agasalhos', 3),
(30, 'Técnicos e acadêmicos', 4),
(31, 'Decoração', 5),
(32, 'Informática e eletrônicos', 5),
(33, 'Utensílios domésticos', 5),
(34, 'Artigos para bebês', 5);

ALTER TABLE `administradores`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_admin_usuario` (`usuario_id`);

ALTER TABLE `avaliacoes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_avaliacao_conversa_avaliador` (`conversa_id`,`avaliador_id`),
  ADD KEY `fk_avaliacoes_avaliador` (`avaliador_id`),
  ADD KEY `fk_avaliacoes_avaliado` (`avaliado_id`);

ALTER TABLE `categorias`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_categoria_pai` (`categoria_pai_id`);

ALTER TABLE `comentarios`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_comentarios_item` (`item_id`),
  ADD KEY `fk_comentarios_usuario` (`usuario_id`),
  ADD KEY `fk_comentarios_parent` (`parent_id`);

ALTER TABLE `conversas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_conversas_item` (`item_id`),
  ADD KEY `fk_conversas_doador` (`doador_id`),
  ADD KEY `fk_conversas_interessado` (`interessado_id`);

ALTER TABLE `denuncias`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_denuncias_usuario` (`usuario_id`);

ALTER TABLE `enderecos`
  ADD PRIMARY KEY (`id`),
  ADD KEY `usuario_id` (`usuario_id`);

ALTER TABLE `entregas_doacoes`
  ADD PRIMARY KEY (`item_id`),
  ADD UNIQUE KEY `conversa_id` (`conversa_id`);

ALTER TABLE `imagens_itens`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_imagens_item` (`item_id`);

ALTER TABLE `itens`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_itens_usuario` (`usuario_id`),
  ADD KEY `fk_itens_categoria` (`categoria_id`);

ALTER TABLE `mensagens`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_mensagens_conversa` (`conversa_id`),
  ADD KEY `fk_mensagens_remetente` (`remetente_id`);

ALTER TABLE `notificacoes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_notificacao_usuario_item_tipo` (`usuario_id`,`item_id`,`tipo`),
  ADD UNIQUE KEY `uq_notificacao_usuario_referencia_tipo` (`usuario_id`,`usuario_referencia_id`,`tipo`),
  ADD KEY `fk_notificacoes_item` (`item_id`),
  ADD KEY `fk_notificacoes_conversa` (`conversa_id`),
  ADD KEY `fk_notificacoes_usuario_referencia` (`usuario_referencia_id`);

ALTER TABLE `recuperacoes_senha`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_recuperacoes_usuario` (`usuario_id`);

ALTER TABLE `seguidores`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_seguidores_par` (`seguidor_id`,`seguido_id`),
  ADD KEY `fk_seguidores_seguido` (`seguido_id`);

ALTER TABLE `solicitacoes`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_solicitacoes_item` (`item_id`),
  ADD KEY `fk_solicitacoes_usuario` (`usuario_id`);

ALTER TABLE `tentativas_login`
  ADD PRIMARY KEY (`email`);

ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD UNIQUE KEY `cpf` (`cpf`),
  ADD UNIQUE KEY `uq_usuarios_username` (`username`);

ALTER TABLE `verificacoes_email`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_verificacoes_email_usuario` (`usuario_id`);

ALTER TABLE `administradores`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `avaliacoes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `categorias`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `comentarios`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `conversas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `denuncias`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `enderecos`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `imagens_itens`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `itens`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `mensagens`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `notificacoes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `recuperacoes_senha`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `seguidores`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `solicitacoes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `usuarios`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `verificacoes_email`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `administradores`
  ADD CONSTRAINT `fk_admin_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `avaliacoes`
  ADD CONSTRAINT `fk_avaliacoes_avaliado` FOREIGN KEY (`avaliado_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_avaliacoes_avaliador` FOREIGN KEY (`avaliador_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_avaliacoes_conversa` FOREIGN KEY (`conversa_id`) REFERENCES `conversas` (`id`) ON DELETE CASCADE;

ALTER TABLE `categorias`
  ADD CONSTRAINT `fk_categoria_pai` FOREIGN KEY (`categoria_pai_id`) REFERENCES `categorias` (`id`) ON DELETE CASCADE;

ALTER TABLE `comentarios`
  ADD CONSTRAINT `fk_comentarios_item` FOREIGN KEY (`item_id`) REFERENCES `itens` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_comentarios_parent` FOREIGN KEY (`parent_id`) REFERENCES `comentarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_comentarios_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `conversas`
  ADD CONSTRAINT `fk_conversas_doador` FOREIGN KEY (`doador_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_conversas_interessado` FOREIGN KEY (`interessado_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_conversas_item` FOREIGN KEY (`item_id`) REFERENCES `itens` (`id`) ON DELETE CASCADE;

ALTER TABLE `denuncias`
  ADD CONSTRAINT `fk_denuncias_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `enderecos`
  ADD CONSTRAINT `enderecos_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `entregas_doacoes`
  ADD CONSTRAINT `fk_entrega_conversa` FOREIGN KEY (`conversa_id`) REFERENCES `conversas` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_entrega_item` FOREIGN KEY (`item_id`) REFERENCES `itens` (`id`) ON DELETE CASCADE;

ALTER TABLE `imagens_itens`
  ADD CONSTRAINT `fk_imagens_item` FOREIGN KEY (`item_id`) REFERENCES `itens` (`id`) ON DELETE CASCADE;

ALTER TABLE `itens`
  ADD CONSTRAINT `fk_itens_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`),
  ADD CONSTRAINT `fk_itens_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `mensagens`
  ADD CONSTRAINT `fk_mensagens_conversa` FOREIGN KEY (`conversa_id`) REFERENCES `conversas` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_mensagens_remetente` FOREIGN KEY (`remetente_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `notificacoes`
  ADD CONSTRAINT `fk_notificacoes_conversa` FOREIGN KEY (`conversa_id`) REFERENCES `conversas` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_notificacoes_item` FOREIGN KEY (`item_id`) REFERENCES `itens` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_notificacoes_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_notificacoes_usuario_referencia` FOREIGN KEY (`usuario_referencia_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `recuperacoes_senha`
  ADD CONSTRAINT `fk_recuperacoes_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `seguidores`
  ADD CONSTRAINT `fk_seguidores_seguido` FOREIGN KEY (`seguido_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_seguidores_seguidor` FOREIGN KEY (`seguidor_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `solicitacoes`
  ADD CONSTRAINT `fk_solicitacoes_item` FOREIGN KEY (`item_id`) REFERENCES `itens` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_solicitacoes_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

ALTER TABLE `verificacoes_email`
  ADD CONSTRAINT `fk_verificacoes_email_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;


-- Estrutura incremental para bloqueios pessoais e denúncias de conversa.
CREATE TABLE bloqueios_usuarios (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  bloqueador_id INT NOT NULL,
  bloqueado_id INT NOT NULL,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_bloqueio_direcional UNIQUE (bloqueador_id, bloqueado_id),
  CONSTRAINT chk_bloqueio_distinto CHECK (bloqueador_id <> bloqueado_id),
  CONSTRAINT fk_bloqueador FOREIGN KEY (bloqueador_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_bloqueado FOREIGN KEY (bloqueado_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE denuncias
  MODIFY tipo ENUM('item proibido ou inadequado','violação de dados','pratica de coerção','conteúdo inadequado','não cumpriu o combinado','assédio ou ameaças','linguagem ofensiva','tentativa de golpe','compartilhamento indevido de dados pessoais','comportamento inadequado','outro motivo') NOT NULL,
  MODIFY tipo_referencia ENUM('usuario','item','comentario','mensagem','conversa') NOT NULL,
  ADD COLUMN denunciado_id INT DEFAULT NULL,
  ADD COLUMN criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD CONSTRAINT fk_denuncias_denunciado FOREIGN KEY (denunciado_id) REFERENCES usuarios(id) ON DELETE SET NULL;
