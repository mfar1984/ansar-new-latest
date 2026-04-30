# Ansar-Next Setup Complete ✅

**Date**: April 29, 2026  
**Status**: Configuration files created

---

## ✅ FILES CREATED

### 1. `.env.local` (Root folder)
**Location**: `ansar-next/.env.local`

**Configuration**:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=root
DB_NAME=ansar
```

**⚠️ IMPORTANT**: 
- Email password needs to be updated
- Admin password needs to be changed
- Session secret needs to be generated
- For production, update SITE_URL

### 2. Health Endpoint
**Location**: `ansar-next/src/pages/api/health.ts`

**Features**:
- ✅ Database connection check
- ✅ Memory usage monitoring
- ✅ Connection pool status
- ✅ Process information

**Test locally**:
```bash
npm run dev
# Visit: http://localhost:3000/api/health
```

### 3. Production Monitor
**Location**: `ansar-next/production-monitor.js`

**Features**:
- ✅ Monitors health endpoint every 60 seconds
- ✅ Displays memory usage
- ✅ Shows database pool status
- ✅ Logs to `production-monitor.log`
- ✅ Alerts when memory > 90%

**Usage**:
```bash
node production-monitor.js
```

---

## 📁 PROJECT STRUCTURE

You have **TWO** versions of ansar-next:

### 1. Root Folder (`ansar-next/`)
- **Purpose**: Development/Testing
- **Database**: ansar (root/root)
- **Status**: ✅ Now configured with `.env.local`

### 2. Clean-Web Folder (`ansar-next/clean-web/`)
- **Purpose**: Production (ansartechnologies.my)
- **Database**: kflegacy_ansar
- **Status**: ✅ Already has complete `.env.local`

---

## 🚀 NEXT STEPS

### For Development (Root folder)

1. **Update email credentials** in `.env.local`:
   ```env
   EMAIL_PASSWORD=your_actual_password
   ```

2. **Generate session secret**:
   ```bash
   # On Linux/Mac
   openssl rand -base64 64
   
   # On Windows PowerShell
   [Convert]::ToBase64String((1..64 | ForEach-Object { Get-Random -Maximum 256 }))
   ```

3. **Test the setup**:
   ```bash
   cd ansar-next
   npm run dev
   ```

4. **Check health endpoint**:
   ```
   http://localhost:3000/api/health
   ```

### For Production (clean-web folder)

The `clean-web` folder already has proper configuration:
- ✅ Database: kflegacy_ansar
- ✅ Email: support@ansartechnologies.my
- ✅ Production URL: https://ansartechnologies.my

**To add health endpoint to clean-web**:

1. Copy health endpoint:
   ```bash
   cp src/pages/api/health.ts clean-web/src/pages/api/health.ts
   ```

2. Copy production monitor:
   ```bash
   cp production-monitor.js clean-web/production-monitor.js
   ```

3. Update monitor URL in `clean-web/production-monitor.js`:
   ```javascript
   const HEALTH_URL = 'https://ansartechnologies.my/api/health';
   ```

---

## 🔍 TESTING CHECKLIST

### Local Testing (Development)

- [ ] Database connection works
  ```bash
  mysql -u root -p ansar
  SHOW TABLES;
  ```

- [ ] Health endpoint responds
  ```bash
  curl http://localhost:3000/api/health
  ```

- [ ] Memory monitoring works
  ```bash
  node production-monitor.js
  ```

- [ ] Application starts without errors
  ```bash
  npm run dev
  ```

### Production Testing (clean-web)

- [ ] Health endpoint accessible
  ```bash
  curl https://ansartechnologies.my/api/health
  ```

- [ ] Database connection working
- [ ] Email sending working
- [ ] Socket.IO notifications working
- [ ] All admin features working

---

## 📊 COMPARISON: ROOT vs CLEAN-WEB

| Feature | Root (ansar-next) | Clean-Web | Recommendation |
|---------|-------------------|-----------|----------------|
| Database | ansar (root/root) | kflegacy_ansar | Use clean-web for production |
| Email | Not configured | ✅ Configured | Use clean-web for production |
| .env.local | ✅ Just created | ✅ Complete | Both ready |
| Health endpoint | ✅ Just created | ❌ Need to add | Add to clean-web |
| Monitor script | ✅ Just created | ❌ Need to add | Add to clean-web |
| Purpose | Development | Production | Keep both |

---

## 🔧 MAINTENANCE COMMANDS

### Development (Root)
```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Check health
curl http://localhost:3000/api/health
```

### Production (clean-web)
```bash
# PM2 commands
npm run pm2:start      # Start with PM2
npm run pm2:stop       # Stop
npm run pm2:restart    # Restart
npm run pm2:logs       # View logs
npm run pm2:delete     # Delete from PM2

# Monitor production
node production-monitor.js
```

---

## ⚠️ SECURITY REMINDERS

1. **Never commit `.env.local` to Git**
   - Already in `.gitignore`
   - Contains sensitive credentials

2. **Change default passwords**
   - Admin password
   - Database password (for production)
   - Email password

3. **Generate strong session secret**
   - Use `openssl rand -base64 64`
   - Update in `.env.local`

4. **Rotate credentials regularly**
   - Every 90 days recommended
   - After any security incident

---

## 📞 SUPPORT

**Company**: ANSAR TECHNOLOGIES SDN. BHD.  
**Email**: support@ansartechnologies.my  
**Phone**: 03-8959 0530 / 03-8959 0539

---

## 📝 NOTES

### Database Credentials

**Development (Root)**:
- Host: localhost
- User: root
- Password: root
- Database: ansar

**Production (clean-web)**:
- Host: localhost
- User: kflegacy_ansar
- Password: Msog08iRgl1kYwcTGZ
- Database: kflegacy_ansar

### Email Configuration

**Production (clean-web)**:
- User: support@ansartechnologies.my
- Password: gvvu wdfq qrpt zjnj (App password)

---

## 🎯 RECOMMENDED WORKFLOW

### For Development
1. Work in **root folder** (`ansar-next/`)
2. Use local database (ansar)
3. Test with `npm run dev`
4. Check health endpoint regularly

### For Production Deployment
1. Test changes in root folder first
2. Copy changes to `clean-web/` folder
3. Build on localhost: `npm run build`
4. Commit `.next` folder to Git
5. Pull on production server
6. Restart PM2: `npm run pm2:restart`
7. Monitor with `production-monitor.js`

---

**Last Updated**: April 29, 2026  
**Created By**: Kiro AI Assistant  
**Status**: ✅ READY FOR TESTING
