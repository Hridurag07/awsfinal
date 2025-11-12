# Expense Tracker - AWS EC2 + RDS Deployment Guide

## Overview
Your expense tracker app currently runs entirely on the client side using localStorage. To deploy on AWS with MySQL RDS, we need to:
1. Create Node.js/Express backend API routes
2. Replace localStorage calls with API calls
3. Set up the EC2 instance and RDS database
4. Configure environment variables and security

## Current Architecture Analysis

### What Works Client-Side ✅
- All UI components
- Form validation
- Gamification calculations (points, levels, badges)
- Avatar customization logic
- Real-time calculations

### What Needs Backend 🔧
- **Authentication**: User signup/login with password hashing
- **Data Persistence**: All CRUD operations (Expenses, Budgets, Income, etc.)
- **User Isolation**: Ensuring users can only see their own data
- **Session Management**: JWT tokens for stateless authentication
- **Database Queries**: Complex filtering and aggregations

---

## Step 1: Prerequisites

### Local Machine
- Node.js 18+ installed
- MySQL Workbench or CLI client
- Git installed
- AWS account with EC2 and RDS access

### AWS Setup
- EC2 instance (t3.small or larger, Ubuntu 22.04 LTS recommended)
- RDS MySQL 8.0+ instance (db.t3.micro for testing, db.t3.small for production)
- Security Groups configured for communication between EC2 ↔ RDS
- Elastic IP for EC2 instance

---

## Step 2: Prepare Your Database

### 2.1 Create RDS Instance
1. Go to **AWS RDS Console**
2. Click **Create Database**
3. Choose **MySQL** (version 8.0+)
4. Configuration:
   - **DB Instance Class**: `db.t3.micro` (free tier) or `db.t3.small` (recommended)
   - **Storage**: 20 GB
   - **Engine**: MySQL 8.0.35+
   - **DB Name**: `expense_tracker`
   - **Master Username**: `admin`
   - **Master Password**: (strong password - save it!)
5. **Connectivity**:
   - Make it publicly accessible (or restrict to EC2 security group)
   - Create new security group or use existing
6. Click **Create Database** (takes 5-10 minutes)

### 2.2 Get RDS Connection Details
After RDS instance is created:
- **Endpoint**: Copy the RDS endpoint (looks like: `expense-db.xxxxx.us-east-1.rds.amazonaws.com`)
- **Port**: 3306 (default)
- **Username**: `admin`
- **Password**: (what you set above)
- **Database**: `expense_tracker`

### 2.3 Import Database Schema
Connect to your RDS instance and run the provided SQL schema:

\`\`\`bash
# From your local machine
mysql -h <RDS_ENDPOINT> -u admin -p expense_tracker < 01-init-schema.sql

# When prompted, enter your RDS master password
\`\`\`

Verify tables were created:
\`\`\`bash
mysql -h <RDS_ENDPOINT> -u admin -p expense_tracker
SHOW TABLES;
# Should show: users, expenses, budgets, objectives, badges, rewards, etc.
\`\`\`

---

## Step 3: Create Backend API Server

We'll use Express.js as the backend framework.

### 3.1 Set Up Node Project
\`\`\`bash
mkdir expense-tracker-backend
cd expense-tracker-backend
npm init -y
npm install express mysql2 jsonwebtoken bcryptjs dotenv cors uuid
\`\`\`

### 3.2 Create `.env` file
\`\`\`
# Database Configuration
DB_HOST=<YOUR_RDS_ENDPOINT>
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=<YOUR_RDS_PASSWORD>
DB_NAME=expense_tracker

# Server Configuration
PORT=3001
NODE_ENV=production

# Authentication
JWT_SECRET=<GENERATE_A_STRONG_SECRET_KEY>
\`\`\`

To generate JWT_SECRET:
\`\`\`bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
\`\`\`

### 3.3 Backend Implementation Files
See the attached API files below.

---

## Step 4: Launch EC2 Instance

### 4.1 Create EC2 Instance
1. Go to **AWS EC2 Console**
2. Click **Launch Instance**
3. Configuration:
   - **AMI**: Ubuntu 22.04 LTS (free tier eligible)
   - **Instance Type**: `t3.small` (recommended) or `t3.micro` (free tier)
   - **Security Group**: 
     - Allow SSH (port 22) from your IP
     - Allow HTTP (port 80) for frontend
     - Allow HTTPS (port 443) for frontend
     - Allow port 3001 for backend API
   - **Storage**: 30 GB
4. Add **Elastic IP** to preserve the IP address

### 4.2 Connect to EC2
\`\`\`bash
ssh -i your-key-pair.pem ubuntu@<EC2_PUBLIC_IP>
\`\`\`

### 4.3 Install Dependencies
\`\`\`bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js and npm
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install MySQL client (for testing)
sudo apt install -y mysql-client

# Install PM2 (for keeping backend running)
sudo npm install -g pm2

# Install Nginx (for reverse proxy)
sudo apt install -y nginx
\`\`\`

### 4.4 Verify RDS Connection
\`\`\`bash
mysql -h <RDS_ENDPOINT> -u admin -p -e "SELECT VERSION();"
\`\`\`

---

## Step 5: Deploy Backend

### 5.1 Clone/Upload Backend Code
\`\`\`bash
# Option 1: Upload via SCP
scp -i your-key-pair.pem -r ./expense-tracker-backend ubuntu@<EC2_PUBLIC_IP>:/home/ubuntu/

# Option 2: Git clone (if using Git repository)
git clone <YOUR_REPO> expense-tracker-backend
cd expense-tracker-backend
\`\`\`

### 5.2 Install Dependencies
\`\`\`bash
cd ~/expense-tracker-backend
npm install
\`\`\`

### 5.3 Set Up Environment Variables
\`\`\`bash
# Create .env file
sudo nano .env

# Paste your configuration:
DB_HOST=<RDS_ENDPOINT>
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=<YOUR_PASSWORD>
DB_NAME=expense_tracker
PORT=3001
NODE_ENV=production
JWT_SECRET=<YOUR_JWT_SECRET>
\`\`\`

### 5.4 Test Backend Locally
\`\`\`bash
node server.js
# Should show: Server running on port 3001
\`\`\`

### 5.5 Start Backend with PM2
\`\`\`bash
pm2 start server.js --name "expense-tracker-api"
pm2 startup
pm2 save
\`\`\`

This ensures your backend restarts automatically if the EC2 instance reboots.

---

## Step 6: Configure Nginx Reverse Proxy

### 6.1 Create Nginx Configuration
\`\`\`bash
sudo nano /etc/nginx/sites-available/expense-tracker
\`\`\`

Paste:
\`\`\`nginx
server {
    listen 80;
    server_name _;

    # Frontend serving
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API proxy
    location /api/ {
        proxy_pass http://localhost:3001/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
\`\`\`

### 6.2 Enable Configuration
\`\`\`bash
sudo ln -s /etc/nginx/sites-available/expense-tracker /etc/nginx/sites-enabled/
sudo nginx -t  # Test configuration
sudo systemctl restart nginx
\`\`\`

---

## Step 7: Deploy Frontend

### 7.1 Update Frontend API URLs
In your Next.js app, create `.env.production`:
\`\`\`
NEXT_PUBLIC_API_URL=http://<EC2_PUBLIC_IP>:3001/api
# Or if using domain: https://yourdomain.com/api
\`\`\`

### 7.2 Build Frontend
\`\`\`bash
npm run build
\`\`\`

### 7.3 Deploy to EC2
\`\`\`bash
# Transfer build files
scp -i your-key-pair.pem -r .next ubuntu@<EC2_PUBLIC_IP>:/home/ubuntu/expense-tracker-frontend/

# On EC2, start the frontend
cd ~/expense-tracker-frontend
npm install --production
npm start
\`\`\`

Or use a process manager:
\`\`\`bash
pm2 start "npm start" --name "expense-tracker-frontend"
\`\`\`

---

## Step 8: SSL Certificate (HTTPS)

### 8.1 Install Certbot
\`\`\`bash
sudo apt install -y certbot python3-certbot-nginx
\`\`\`

### 8.2 Get Certificate
\`\`\`bash
sudo certbot certonly --standalone -d your-domain.com
# Or if using Nginx:
sudo certbot --nginx -d your-domain.com
\`\`\`

Update Nginx configuration with HTTPS.

---

## Step 9: Monitoring and Maintenance

### 9.1 Monitor Processes
\`\`\`bash
pm2 monitor
pm2 logs expense-tracker-api
pm2 logs expense-tracker-frontend
\`\`\`

### 9.2 Check Database Connection
\`\`\`bash
mysql -h <RDS_ENDPOINT> -u admin -p -e "SELECT COUNT(*) FROM users;"
\`\`\`

### 9.3 View Server Logs
\`\`\`bash
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log
\`\`\`

---

## Step 10: Security Best Practices

1. **RDS Security Group**: Restrict to EC2 security group only (don't expose to 0.0.0.0)
2. **EC2 Security Group**: Allow SSH only from your IP
3. **Database Password**: Use strong, random password
4. **JWT Secret**: Use cryptographically secure secret
5. **Environment Variables**: Never commit .env to Git
6. **HTTPS**: Always use SSL certificates
7. **Rate Limiting**: Add rate limiting to API routes
8. **Input Validation**: Validate all user inputs on backend

---

## Troubleshooting

### Backend won't connect to RDS
\`\`\`bash
# Test connection
mysql -h <RDS_ENDPOINT> -u admin -p -e "SELECT 1;"

# Check security group allows 3306
# Check RDS is in public/same VPC as EC2
\`\`\`

### API requests timing out
- Check EC2 and RDS security groups allow communication
- Verify RDS endpoint is accessible
- Check backend is running: `pm2 status`

### Frontend can't reach API
- Verify NEXT_PUBLIC_API_URL is correct
- Check Nginx reverse proxy is working
- Verify backend port 3001 is running

### Database errors
- Check tables exist: `mysql -h <RDS_ENDPOINT> -u admin -p expense_tracker -e "SHOW TABLES;"`
- Verify user has correct permissions
- Check RDS storage/capacity

---

## Estimated Costs (AWS Free Tier + Paid)

- **EC2** (t3.micro): ~$7/month (or free tier 12 months)
- **RDS** (db.t3.micro): ~$15/month (or free tier 12 months)
- **Data Transfer**: ~$0.09 per GB (usually minimal)
- **Total**: ~$22/month (or free first 12 months with free tier)

---

## Next Steps

1. Create API routes (provided below)
2. Update frontend storage layer
3. Test all features with real database
4. Set up monitoring/backups
5. Configure auto-scaling if needed
