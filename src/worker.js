const { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } = require('@aws-sdk/client-sqs');
const admin = require('firebase-admin');
const twilio = require('twilio');
const path = require('path');
const knex = require('knex');
const knexConfig = require('../knexfile');

const db = knex(knexConfig.development);
require('dotenv').config();

// Firebase Init
const serviceAccount = require(path.join(__dirname, '../firebase-service-account.json'));
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

// Twilio Init
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

const sqsClient = new SQSClient({ region: process.env.AWS_REGION });

const pollMessages = async () => {
    const params = { QueueUrl: process.env.SQS_QUEUE_URL, MaxNumberOfMessages: 1, WaitTimeSeconds: 20 };

    try {
        const data = await sqsClient.send(new ReceiveMessageCommand(params));
        if (data.Messages) {
            for (const message of data.Messages) {
                const payload = JSON.parse(message.Body);
                console.log(`\n[WORKER] 📥 Processando: ${payload.title}`);

                let fcmId = null;
                let twiSid = null;

                // Fluxo Firebase
                try {
                    fcmId = await admin.messaging().send({
                        notification: { title: payload.title, body: payload.body },
                        topic: "allDevices"
                    });
                } catch (e) { console.error("Firebase Error:", e.message); }

                // Fluxo Twilio
                try {
                    const res = await twilioClient.messages.create({
                        from: process.env.TWILIO_WHATSAPP_FROM,
                        to: process.env.MY_WHATSAPP_NUMBER,
                        body: `🔔 *${payload.title}*\n${payload.body}`
                    });
                    twiSid = res.sid;
                } catch (e) { console.error("Twilio Error:", e.message); }

                // --- insert ---
                try {
                    await db('notification_logs').insert({
                        title: payload.title,
                        body: payload.body,
                        sqs_id: message.MessageId,
                        firebase_id: fcmId,
                        twilio_sid: twiSid,
                        sent_via: (fcmId && twiSid) ? 'both' : (fcmId ? 'firebase' : 'twilio'),
                        status: 'SUCCESS'
                    });
                    console.log(`[DB] 💾 Log salvo com sucesso.`);
                } catch (dbErr) {
                    console.error(`[DB] ❌ Erro de Schema: Verifique se rodou as migrations.`, dbErr.message);
                }

                await sqsClient.send(new DeleteMessageCommand({
                    QueueUrl: process.env.SQS_QUEUE_URL, ReceiptHandle: message.ReceiptHandle
                }));
            }
        }
    } catch (err) { console.error("Worker Error:", err); }
    setImmediate(pollMessages);
};

pollMessages();