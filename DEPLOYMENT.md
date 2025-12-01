# VPS Deployment Guide for Web3 DAO Application

This guide covers deploying the Web3 DAO application to a Hostinger VPS with MongoDB.

## Prerequisites

- Hostinger VPS with Ubuntu 20.04+ or similar Linux distribution
- SSH access to your VPS
- Domain name pointed to your VPS IP (optional but recommended)

## Step 1: Install MongoDB on VPS

```bash
# Import MongoDB public GPG key
curl -fsSL https://pgp.mongodb.com/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor

# Add MongoDB repository
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

# Update and install MongoDB
sudo apt-get update
sudo apt-get install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod

# Verify MongoDB is running
sudo systemctl status mongod
```

## Step 2: Install Node.js

```bash
# Install Node.js 18.x LTS
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

## Step 3: Install PM2 (Process Manager)

```bash
sudo npm install -g pm2
```

## Step 4: Upload Application Files

Upload your application to the VPS using SCP, SFTP, or Git:

```bash
# Option 1: Using Git
cd /var/www
git clone <your-repo-url> web3-dao
cd web3-dao

# Option 2: Using SCP from local machine
scp -r ./web3-DAO-main user@your-vps-ip:/var/www/web3-dao
```

## Step 5: Configure Environment Variables

```bash
cd /var/www/web3-dao/server

# Copy example env file
cp .env.example .env

# Edit with your settings
nano .env
```

Update the `.env` file with your VPS settings:

```env
# Database - MongoDB on VPS
MONGODB_URI=mongodb://127.0.0.1:27017/doa-voting

# JWT Configuration - CHANGE THIS!
JWT_SECRET=your-unique-secret-key-at-least-32-characters
JWT_EXPIRE=7d

# Server Configuration
PORT=3000
NODE_ENV=production

# Client URL (your domain)
CLIENT_URL=https://yourdomain.com

# File Upload
MAX_FILE_SIZE=5242880

# Admin Credentials - CHANGE THESE!
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=your-secure-admin-password

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=465
EMAIL_SECURE=true
EMAIL_USERNAME=info@yourdomain.com
EMAIL_PASSWORD=your-email-password
EMAIL_FROM=info@yourdomain.com
```

## Step 6: Install Dependencies

```bash
# Install server dependencies
cd /var/www/web3-dao/server
npm install

# Install client dependencies and build
cd /var/www/web3-dao/client
npm install
npm run build
```

## Step 7: Start Application with PM2

```bash
cd /var/www/web3-dao/server

# Start the application
pm2 start index.js --name "web3-dao"

# Save PM2 process list
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

## Step 8: Configure Nginx (Reverse Proxy)

```bash
sudo apt-get install -y nginx

# Create Nginx config
sudo nano /etc/nginx/sites-available/web3-dao
```

Add this configuration:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket support
    location /ws {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/web3-dao /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## Step 9: Setup SSL with Let's Encrypt (Optional but Recommended)

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

## Step 10: Configure Firewall

```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

## Useful Commands

```bash
# View application logs
pm2 logs web3-dao

# Restart application
pm2 restart web3-dao

# Stop application
pm2 stop web3-dao

# Monitor application
pm2 monit

# Check MongoDB status
sudo systemctl status mongod

# Access MongoDB shell
mongosh
```

## MongoDB Security (Optional but Recommended)

Create an admin user for MongoDB:

```bash
mongosh

use admin
db.createUser({
  user: "adminUser",
  pwd: "securePassword",
  roles: [ { role: "userAdminAnyDatabase", db: "admin" } ]
})

use doa-voting
db.createUser({
  user: "daoUser",
  pwd: "securePassword",
  roles: [ { role: "readWrite", db: "doa-voting" } ]
})
```

Then update your `.env`:

```env
MONGODB_URI=mongodb://daoUser:securePassword@127.0.0.1:27017/doa-voting?authSource=doa-voting
```

Enable MongoDB authentication:

```bash
sudo nano /etc/mongod.conf
```

Add:

```yaml
security:
  authorization: enabled
```

Restart MongoDB:

```bash
sudo systemctl restart mongod
```

## Troubleshooting

### Application not starting
```bash
pm2 logs web3-dao --lines 100
```

### MongoDB connection issues
```bash
sudo systemctl status mongod
mongosh --eval "db.adminCommand('ping')"
```

### Port already in use
```bash
sudo lsof -i :3000
sudo kill -9 <PID>
```

### Permission issues
```bash
sudo chown -R $USER:$USER /var/www/web3-dao
```

## Data Persistence

All application data is now stored in MongoDB:
- **Users**: User accounts, points, voting rights
- **Votes**: Voting rounds and submissions
- **Contributions**: Contribution receipts
- **Settings**: Wallets, timers, join applications, activity logs

No data is stored in browser localStorage except:
- JWT authentication token (for session)
- Temporary wizard state (sessionStorage)

This ensures data persists across:
- Page refreshes
- Browser restarts
- Different devices
- Server restarts
