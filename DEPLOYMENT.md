# Cyber Forum - Production Deployment Guide

## Overview
This guide provides comprehensive instructions for deploying the Cyber Forum application to production environments.

## Prerequisites

### System Requirements
- Node.js 18.x or higher
- MongoDB 4.4 or higher
- 2GB+ RAM recommended
- 10GB+ disk space

### Required Environment Variables
Copy `.env.example` to `.env.production` and configure:

```bash
# Database
MONGODB_URI=mongodb://username:password@host:port/database

# Application
NODE_ENV=production
NEXTAUTH_URL=https://your-domain.com
NEXTAUTH_SECRET=your-secret-key-here

# Security
JWT_SECRET=your-jwt-secret-here
ENCRYPTION_KEY=your-32-character-encryption-key
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# Session
SESSION_SECRET=your-session-secret-here
SESSION_MAX_AGE=2592000
SESSION_SECURE=true
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=strict

# CORS
CORS_ORIGIN=https://your-domain.com
CORS_CREDENTIALS=true

# Performance
CACHE_TTL=3600
BUNDLE_ANALYZER=false
```

## Deployment Steps

### 1. Build the Application
```bash
# Install dependencies
npm ci --only=production

# Build the application
npm run build

# Verify build
npm run start
```

### 2. MongoDB Setup
```bash
# Create database user with appropriate permissions
use cyberforum
db.createUser({
  user: "forumuser",
  pwd: "secure-password",
  roles: [{ role: "readWrite", db: "cyberforum" }]
})

# Create indexes for performance
db.posts.createIndex({ createdAt: -1 })
db.posts.createIndex({ authorId: 1 })
db.posts.createIndex({ title: "text", content: "text" })
```

### 3. Server Configuration

#### PM2 Process Manager
```bash
# Install PM2 globally
npm install -g pm2

# Create PM2 ecosystem file
cat > ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'cyber-forum',
    script: 'npm',
    args: 'start',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
EOF

# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

#### Nginx Reverse Proxy
```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://\(server_name\)request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \)http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \(host;
        proxy_set_header X-Real-IP \)remote_addr;
        proxy_set_header X-Forwarded-For \(proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \)scheme;
        proxy_cache_bypass \(http_upgrade;
    }

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload";
}
```

### 4. SSL Certificate Setup
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain SSL certificate
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

## Security Configuration

### 1. Firewall Setup
```bash
# UFW Firewall
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### 2. MongoDB Security
```bash
# Enable authentication in mongod.conf
security:
  authorization: enabled

# Bind to localhost only
net:
  bindIp: 127.0.0.1
```

### 3. Application Security
- All inputs are sanitized and validated
- Rate limiting is implemented (10 requests/minute for posts, 100/minute for reads)
- CSRF protection is enabled
- Security headers are configured
- Input validation prevents XSS and injection attacks

## Performance Optimization

### 1. Database Optimization
- Indexes created for common queries
- Connection pooling configured (max 10, min 2)
- Query optimization with projection and limits

### 2. Caching Strategy
- Static assets cached for 1 year
- API responses cached appropriately
- Browser caching enabled

### 3. Bundle Optimization
- Console logs removed in production
- Unused code eliminated
- Images optimized with WebP/AVIF formats
- CSS and JS minified

## Monitoring and Logging

### 1. Application Logs
```bash
# PM2 logs
pm2 logs cyber-forum

# Custom logs location
logs/
├── combined.log
├── err.log
└── out.log
```

### 2. Health Checks
```bash
# Basic health check
curl -f http://localhost:3000/api/health || exit 1
```

### 3. Monitoring Setup
Consider integrating with:
- Sentry for error tracking
- New Relic for performance monitoring
- LogRocket for user session recording

## Backup Strategy

### 1. Database Backups
```bash
# Daily MongoDB backup
0 2 * * * mongodump --host localhost:27017 --db cyberforum --out /backup/\(date +%Y%m%d)

# Weekly backup cleanup
0 3 * * 0 find /backup -type d -mtime +30 -exec rm -rf {} \;
```

### 2. Application Backups
```bash
# Backup application files
tar -czf /backup/cyber-forum-\)date +%Y%m%d.tar.gz /var/www/cyber-forum
```

## Troubleshooting

### Common Issues

1. **MongoDB Connection Issues**
   - Check connection string format
   - Verify user permissions
   - Ensure MongoDB is running

2. **Build Failures**
   - Clear node_modules and reinstall
   - Check for TypeScript errors
   - Verify environment variables

3. **Performance Issues**
   - Monitor database queries
   - Check server resources
   - Review application logs

### Health Check Endpoints
```bash
# Application health
curl http://localhost:3000/api/health

# Database connection
curl http://localhost:3000/api/health/db
```

## Scaling Considerations

### Horizontal Scaling
- Use PM2 cluster mode
- Implement Redis for session storage
- Consider MongoDB replica sets

### Vertical Scaling
- Increase server resources
- Optimize database queries
- Implement CDN for static assets

## Maintenance

### Regular Updates
```bash
# Update dependencies
npm update

# Security audit
npm audit
npm audit fix

# Rebuild application
npm run build
pm2 restart cyber-forum
```

### Log Rotation
```bash
# Configure logrotate
sudo nano /etc/logrotate.d/cyber-forum
```

## Support

For issues and questions:
- Check application logs
- Review MongoDB logs
- Monitor system resources
- Contact development team

---

**Created by J3AN • UDLA**