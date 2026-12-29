
# Use Node.js
FROM node:22-alpine

# Set working directory inside the container
WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy frontend source code
COPY . .

# Build React application
RUN npm run build

# Vite preview server
EXPOSE 4173

CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0"]
