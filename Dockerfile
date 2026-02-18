# Usar uma imagem oficial do Node.js
FROM node:22-slim

# Instalar o PostgreSQL Client para o script de backup funcionar
RUN apt-get update && apt-get install -y postgresql-client && rm -rf /var/lib/apt/lists/*

# Definir o diretório de trabalho
WORKDIR /app

# Instalar o pnpm globalmente
RUN npm install -g pnpm

# Copiar arquivos de dependências
COPY package.json pnpm-lock.yaml ./

# Instalar dependências
RUN pnpm install

# Copiar o restante do código
COPY . .

# Expor a porta que o Render vai usar
EXPOSE 3000

# Comando para iniciar o servidor
# O Render define a variável PORT automaticamente
CMD ["pnpm", "dev"]
