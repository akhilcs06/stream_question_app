FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

# Expose port
EXPOSE 3000

# Environment variables should be passed at runtime using .env or -e
CMD ["node", "server.js"]
