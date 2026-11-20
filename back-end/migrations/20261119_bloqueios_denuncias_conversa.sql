-- Aplicar uma vez em banco existente, após backup; não recria dados existentes.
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
