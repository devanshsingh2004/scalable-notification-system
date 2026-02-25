# AWS Deployment Guide (Free Tier)

This guide walks you through deploying the Scalable Notification System to AWS using services that fall under the Free Tier for 12 months.

## Architecture recap
- **Database**: AWS RDS (PostgreSQL)
- **Queue/Cache**: Redis running on an EC2 instance
- **API Service**: Node.js Express Server on EC2
- **Worker Service**: Node.js BullMQ Worker on EC2
- **Email Delivery**: AWS SES (Simple Email Service)

## Step 1: Set up AWS SES
1. Go to AWS SES Console.
2. Under "Configuration" -> "Verified identities".
3. Verify your **Sender Email** (e.g., your personal email) and your **Recipient Email(s)** (because SES sandbox mode only allows sending to verified emails).
4. Note the AWS Region you are using (e.g., `us-east-1`).

## Step 2: Set up PostgreSQL on AWS RDS
1. Go to AWS RDS Console -> "Create database".
2. Select **PostgreSQL**.
3. Under Templates, choose **Free tier**.
4. Set the DB instance identifier (e.g., `notification-db`).
5. Configure Master username and Master password.
6. Under Connectivity, set "Public access" to **Yes** temporarily to run migrations from your local machine, or keep it **No** and run migrations from an EC2 instance.
7. Click "Create database".
8. Once created, copy the **Endpoint** URL.

## Step 3: EC2 Instance for Redis & Worker
1. Go to EC2 Console -> "Launch instances".
2. Name it `Worker-Redis-Server`.
3. Choose **Amazon Linux 2023 AMI** or **Ubuntu 22.04 LTS**.
4. Instance type: `t2.micro` or `t3.micro` (Free tier eligible).
5. Open ports 22 (SSH) and 6379 (Redis) in the Security Group.
6. SSH into the instance:
   ```bash
   sudo apt update
   sudo apt install redis-server -y
   # Edit /etc/redis/redis.conf to change bind 127.0.0.1 to bind 0.0.0.0 (if API is on a different EC2)
   sudo systemctl restart redis-server
   ```
7. Note the Public IPv4 Address or Private IPv4 if putting API on the same VPC.

## Step 4: EC2 Instance for API Server
1. Launch another `t2.micro` instance named `API-Server`.
2. Open port 3000 (Custom TCP) and 22 (SSH) in the Security Group.
3. Attach an IAM Role to both EC2 instances that grants:
   - `AmazonSESFullAccess`
   - `CloudWatchLogsFullAccess`
   This allows your Node.js app to use SES and write logs to CloudWatch without hardcoding AWS Keys.

## Step 5: Deploy Code
1. Clone your code onto the API and Worker EC2 instances.
2. Install Node.js:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```
3. Run `npm install`.

## Step 6: Configuration (.env)
Create the `.env` file on your API and Worker EC2 instances:
```env
PORT=3000
DATABASE_URL="postgresql://username:password@rds-endpoint.amazonaws.com:5432/postgres?schema=public"
REDIS_HOST=private-ip-of-redis-ec2
REDIS_PORT=6379
JWT_SECRET=production_secret_key
# SES handles keys via IAM role attached to EC2 automatically
AWS_REGION=us-east-1
AWS_SES_FROM_EMAIL=your_verified_ses_email@example.com
```

## Step 7: Run migrations & Start Servers
On API Server (or Worker):
```bash
npx prisma db push
```

Start the API Server:
```bash
npm run start:api
```

Start the Worker on the Worker EC2:
```bash
npm run start:worker
```

**Note**: In production, use `pm2` to run the processes in the background and ensure they restart on server crash.

## Step 8: Test the system
From your local machine or Postman:
1. **Get Token**: `POST http://<API-EC2-PUBLIC-IP>:3000/api/v1/auth/token`
2. **Send Job**: `POST http://<API-EC2-PUBLIC-IP>:3000/api/v1/notifications` (Pass JWT and Idempotency key).
3. Check the Worker Logs in EC2 or CloudWatch to see the process!
