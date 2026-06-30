// Cấu hình PM2 — chạy 2 tiến trình BE 24/7 trên server.
module.exports = {
  apps: [
    {
      name: "smart-scale-api",
      script: "src/server.js",      
      instances: 1,
      autorestart: true,
      watch: false,                 
      max_memory_restart: "300M",
      env: { NODE_ENV: "production" }
    },
    {
      name: "smart-scale-worker",
      script: "src/worker/index.js",
      instances: 1,                 
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: { NODE_ENV: "production" }
    }
  ]
}
