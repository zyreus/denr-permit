# DENR Permit Collection and Expiration Monitoring System

A modern, production-ready web application for managing DENR Land Permits, Collections, and automated expiration notifications via SMTP email.

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React (Vite), TailwindCSS, React Query, Chart.js, React Data Table |
| Backend | Node.js, Express.js, Prisma ORM |
| Database | MySQL |
| Auth | JWT + bcrypt |
| Email | Nodemailer SMTP |
| Deployment | PM2, Nginx, Hostinger-ready |

## Features

- **Role-based access**: Super Admin, District Admin, Client
- **Permit management**: CRUD, Excel import/export, QR verification, bulk operations
- **Collection tracking**: Daily/monthly/annual revenue dashboards
- **Automated email notifications**: 30/15/7/3/1 day reminders + post-expiration alerts
- **Reports**: Permit, collection, expired, expiring, district, municipality reports
- **Audit logs**: Full activity tracking
- **PWA support**: Installable progressive web app
- **Dark mode**: Toggle light/dark theme

## Quick Start (Development)

### Prerequisites

- Node.js 18+
- MySQL 8.0+
- npm

### 1. Clone and install

```bash
cd dentr-permit-system
npm run install:all
```

### 2. Configure environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env` with your MySQL credentials and SMTP settings:

```env
  DATABASE_URL_WOOD="mysql://root:yourpassword@localhost:3306/denr_wood_processing"
  DATABASE_URL_DEALER="mysql://root:yourpassword@localhost:3306/denr_lumber_dealer"
JWT_SECRET=your-secret-key
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USER=your-email@gmail.com
MAIL_PASS=your-app-password
```

### 3. Setup database

```bash
# Create the MySQL database first
mysql -u root -p -e "CREATE DATABASE dentr_permits;"

npm run db:setup
```

### 4. Start development servers

Terminal 1 (Backend):
```bash
npm run dev:server
```

Terminal 2 (Frontend):
```bash
npm run dev:client
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

### Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@denr.gov.ph | Admin@123 |
| District Admin | district@denr.gov.ph | Admin@123 |
| Client | client@example.com | Admin@123 |

## Project Structure

```
dentr-permit-system/
├── client/                 # React frontend (Vite)
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Route pages
│   │   ├── layouts/        # Layout wrappers
│   │   ├── contexts/       # React contexts (Auth)
│   │   ├── services/       # API service layer
│   │   └── utils/          # Helper functions
│   └── public/
├── server/                 # Express backend
│   ├── src/
│   │   ├── controllers/    # Route handlers
│   │   ├── routes/         # API routes
│   │   ├── services/       # Business logic
│   │   ├── middlewares/    # Auth, upload, error handling
│   │   ├── utils/          # Validators, helpers
│   │   └── config/         # Database, env config
│   ├── prisma/             # Database schema & seed
│   └── uploads/            # File uploads
├── ecosystem.config.js     # PM2 configuration
├── nginx.conf              # Nginx reverse proxy config
└── package.json
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password
- `GET /api/auth/profile` - Get profile
- `PUT /api/auth/profile` - Update profile

### Permits
- `GET /api/permits` - List permits (paginated, filterable)
- `POST /api/permits` - Create permit
- `PUT /api/permits/:id` - Update permit
- `DELETE /api/permits/:id` - Delete permit
- `POST /api/permits/import` - Excel import
- `GET /api/permits/export` - Excel export
- `POST /api/permits/:id/renew` - Renew permit
- `GET /api/permits/verify/:permNo` - Public QR verification

### Collections
- `GET /api/collections` - List collections
- `POST /api/collections` - Record collection
- `GET /api/collections/stats` - Collection statistics

### Dashboard
- `GET /api/dashboard/admin` - Admin dashboard data
- `GET /api/dashboard/client` - Client dashboard data
- `GET /api/dashboard/notifications` - Notification logs

### Reports
- `GET /api/reports/permits` - Permit report
- `GET /api/reports/expired` - Expired permits
- `GET /api/reports/expiring` - Expiring permits
- `GET /api/reports/collections` - Collection report
- `GET /api/reports/export/:type` - Export report to Excel

## Hostinger Deployment Guide

### Step 1: Prepare Hostinger VPS

1. Purchase a Hostinger VPS plan (KVM 1 or higher recommended)
2. Install Node.js 18+, MySQL, Nginx, and PM2:

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs mysql-server nginx
sudo npm install -g pm2
```

### Step 2: Upload project

```bash
# Via Git
git clone <your-repo-url> /home/username/dentr-permit-system
cd /home/username/dentr-permit-system
npm run install:all
```

### Step 3: Configure production environment

```bash
cp server/.env.example server/.env
nano server/.env
```

Set production values:
```env
NODE_ENV=production
PORT=5000
CLIENT_URL=https://your-domain.com
  DATABASE_URL_WOOD="mysql://dbuser:dbpass@localhost:3306/denr_wood_processing"
  DATABASE_URL_DEALER="mysql://dbuser:dbpass@localhost:3306/denr_lumber_dealer"
JWT_SECRET=<generate-a-strong-secret>
MAIL_HOST=smtp.your-provider.com
MAIL_USER=your-email
MAIL_PASS=your-password
```

### Step 4: Setup database

```bash
sudo mysql -e "CREATE DATABASE dentr_permits;"
sudo mysql -e "CREATE USER 'dbuser'@'localhost' IDENTIFIED BY 'dbpass';"
sudo mysql -e "GRANT ALL ON dentr_permits.* TO 'dbuser'@'localhost';"
npm run db:setup
```

### Step 5: Build and deploy

```bash
npm run build
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Step 6: Configure Nginx

```bash
sudo cp nginx.conf /etc/nginx/sites-available/dentr-permit
# Edit server_name and paths
sudo nano /etc/nginx/sites-available/dentr-permit
sudo ln -s /etc/nginx/sites-available/dentr-permit /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 7: SSL Certificate (recommended)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### Updating the application

```bash
cd /home/username/dentr-permit-system
git pull
npm run install:all
npm run build
cd server && npx prisma db push
pm2 restart dentr-permit-api
```

## Email Notification Schedule

The cron job runs every midnight and sends:

| Timing | Notification Type |
|--------|------------------|
| 30 days before | EXPIRY_30_DAYS |
| 15 days before | EXPIRY_15_DAYS |
| 7 days before | EXPIRY_7_DAYS |
| 3 days before | EXPIRY_3_DAYS |
| 1 day before | EXPIRY_1_DAY |
| Expiration day | EXPIRY_DAY |
| Every 7 days after | POST_EXPIRY |

Duplicate notifications are prevented via the NotificationLogs table.

## Security Features

- Helmet.js security headers
- CORS protection
- Rate limiting (200 req/15min general, 20 req/15min login)
- JWT authentication with refresh tokens
- bcrypt password hashing (12 rounds)
- Zod input validation
- Prisma ORM (SQL injection protection)
- Audit logging for all critical actions

## License

Government use - Department of Environment and Natural Resources
