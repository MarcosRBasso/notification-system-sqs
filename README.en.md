*Leia em [português](./README.md).*

# 🔔 Notification Hub - AWS SQS + Firebase + Twilio + SQLite (audit log)

An asynchronous, **multichannel** notification system built with Node.js. A message queue separates receiving a notification from sending it, and each one goes out as a **push notification (Firebase)** and a **WhatsApp message (Twilio)**, with an audit record of the result.

---

## 🏗️ Architecture

The project follows an **event-driven architecture**: a message broker decouples the API from the delivery process, and a local database keeps the audit log.

1. **Producer (REST API)**: receives the payload and publishes it to **Amazon SQS**.
2. **Message broker (Amazon SQS)**: holds messages until a worker is available to process them.
3. **Consumer (worker)**: background service that reads the queue with **long polling** and sends each notification through Firebase Cloud Messaging (FCM) and Twilio.
4. **Audit log (SQLite + Knex)**: stores `sqs_id`, `firebase_id` and `twilio_sid` for each notification, so it can be traced end to end.

---

## 🛠️ Technologies

* **Runtime:** Node.js v24 (LTS)
* **Messaging:** Amazon SQS (Simple Queue Service)
* **Push notifications:** Firebase Admin SDK (FCM)
* **WhatsApp:** Twilio WhatsApp Business API
* **Database:** SQLite3 with Knex.js (query builder and migrations)
* **Cloud SDK:** AWS SDK v3 (modular)

---

## ⚙️ Environment setup

Create a `.env` file in the project root:

```env
# AWS
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=YOUR_AWS_KEY
AWS_SECRET_ACCESS_KEY=YOUR_AWS_SECRET
SQS_QUEUE_URL=https://sqs.us-east-1.amazonaws.com/YOUR_ACCOUNT/notif-queue

# Firebase Admin
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json

# Twilio
TWILIO_ACCOUNT_SID=YOUR_ACCOUNT_SID
TWILIO_AUTH_TOKEN=YOUR_AUTH_TOKEN
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
MY_WHATSAPP_NUMBER=whatsapp:+55...
```

## 🚀 Running the project

**1. Install the dependencies**

```bash
npm install
```

**2. Create the database tables**

```bash
npm run migrate
```

**3. Start the services**, each in its own terminal:

```bash
npm run start:worker     # reads the SQS queue and sends the notifications
npm run start:producer   # exposes the endpoint for new notifications
npm run test:flow        # sends a test notification (uses PowerShell)
```

**4. See the audit report**

```bash
npm run report
```

## 🌐 Deployment

**PM2** keeps the producer and the worker running in the background and restarts them if they crash.

```bash
pm2 start src/producer.js --name "notif-producer"
pm2 start src/worker.js --name "notif-worker"

# Start on system boot
pm2 startup
pm2 save
```

## 📺 Demo

### 1. Creating the database

Knex migrations create the audit table and keep the schema versioned.

![Running the migration](./Images/migration.png)

### 2. Sending a notification (producer)

The API receives a POST request, publishes the message to Amazon SQS and returns the queue tracking ID.

![Sending the request from PowerShell](./Images/SendMessage.png)

Producer logs, showing the message sent to AWS:

![Producer logs](./Images/Producer.png)

### 3. Processing and delivery (worker)

The worker picks up the message, sends it through Firebase and Twilio, and saves the log.

![Worker logs: message received](./Images/worker.png)

![Worker logs: message sent and logged](./Images/workerSended.png)

### 4. Audit report

Before any notification:

![Empty audit report](./Images/ReportClean.png)

After sending, with the tracking IDs:

![Audit report with data](./Images/ReportLogDb.png)

## 🧠 Engineering highlights

* **Two channels:** each notification goes out by push and WhatsApp. An error in one channel does not stop the other.
* **At-least-once delivery:** a message leaves the queue only after Firebase and Twilio accept it and the log is saved. If one channel fails, the message is retried and only that channel is sent again. In production, set up a **dead-letter queue** in SQS to limit the number of attempts.
* **Long polling:** with `WaitTimeSeconds: 20`, the worker makes fewer empty requests to SQS, which lowers cost.
* **Horizontal scaling:** because the queue decouples the two sides, more workers can be added without changing the API.
* **Provider tracing:** `firebase_id` and `twilio_sid` are stored together, so a single SQLite query is enough to look up a delivery in the providers' consoles.

March 2026
