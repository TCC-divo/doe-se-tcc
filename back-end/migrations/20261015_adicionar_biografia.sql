-- adiciona a biografia sem recriar o banco nem apagar os cadastros
ALTER TABLE usuarios
ADD COLUMN biografia VARCHAR(280) NULL AFTER bairro;
