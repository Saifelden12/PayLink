FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY mock-billers/ ./mock-billers/

EXPOSE 5001

CMD ["node", "mock-billers/server.js"]