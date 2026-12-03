FROM node:24-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm run build

ENV ADMIN_PORT=5001
EXPOSE 5001

CMD ["node", "server.js"]
