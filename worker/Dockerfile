FROM node:20-alpine

# Install Docker CLI so we can spawn sibling containers
RUN apk add --no-cache docker-cli

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY . .

CMD ["node", "src/worker.js"]
