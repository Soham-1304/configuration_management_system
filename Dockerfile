FROM node:18-alpine

WORKDIR /app

# Install dependencies first for better caching
COPY package*.json ./
RUN npm install

# Copy the rest of the application code
COPY . .

# Expose the API and WebSocket port
EXPOSE 3000

# Start the server
CMD ["npm", "start"]