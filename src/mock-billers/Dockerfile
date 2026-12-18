FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY mock-billers/ ./mock-billers/

EXPOSE 5001 5002 5003 5004

CMD ["sh", "-c", "node mock-billers/electroco-server.js & node mock-billers/aquaco-server.js & node mock-billers/topupnet-server.js & node mock-billers/netco-server.js & wait"]