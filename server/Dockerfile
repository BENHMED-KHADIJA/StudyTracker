# Use Node.js
FROM node:22-alpine

# Set working directory
WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy backend source code
COPY . .

# Backend port
EXPOSE 5000

# Start Express backend
CMD ["npm", "start"]
