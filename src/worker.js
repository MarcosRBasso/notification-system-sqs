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

// Processa uma mensagem da fila. Retorna true somente quando os dois canais
// confirmaram o envio e o log foi salvo. Só então ela pode sair da fila.
const processMessage = async (message) => {
    const payload = JSON.parse(message.Body);
    console.log(`\n[WORKER] 📥 Processando: ${payload.title}`);

    // O log é criado antes do envio. Em uma nova tentativa, ele mostra
    // quais canais já receberam a mensagem, para não enviar de novo.
    let log = await db('notification_logs').where({ sqs_id: message.MessageId }).first();
    if (!log) {
        await db('notification_logs').insert({
            title: payload.title,
            body: payload.body,
            sqs_id: message.MessageId,
            status: 'PENDING'
        });
        log = { firebase_id: null, twilio_sid: null };
    }

    let fcmId = log.firebase_id;
    let twiSid = log.twilio_sid;

    // Fluxo Firebase
    if (!fcmId) {
        try {
            fcmId = await admin.messaging().send({
                notification: { title: payload.title, body: payload.body },
                topic: "allDevices"
            });
        } catch (e) { console.error("Firebase Error:", e.message); }
    }

    // Fluxo Twilio
    if (!twiSid) {
        try {
            const res = await twilioClient.messages.create({
                from: process.env.TWILIO_WHATSAPP_FROM,
                to: process.env.MY_WHATSAPP_NUMBER,
                body: `🔔 *${payload.title}*\n${payload.body}`
            });
            twiSid = res.sid;
        } catch (e) { console.error("Twilio Error:", e.message); }
    }

    const delivered = Boolean(fcmId && twiSid);

    await db('notification_logs').where({ sqs_id: message.MessageId }).update({
        firebase_id: fcmId,
        twilio_sid: twiSid,
        sent_via: delivered ? 'both' : (fcmId ? 'firebase' : (twiSid ? 'twilio' : null)),
        status: delivered ? 'SUCCESS' : (fcmId || twiSid ? 'PARTIAL' : 'FAILED')
    });
    console.log(`[DB] 💾 Log salvo com sucesso.`);

    return delivered;
};

const pollMessages = async () => {
    const params = { QueueUrl: process.env.SQS_QUEUE_URL, MaxNumberOfMessages: 1, WaitTimeSeconds: 20 };

    try {
        const data = await sqsClient.send(new ReceiveMessageCommand(params));
        for (const message of data.Messages || []) {
            const delivered = await processMessage(message);

            if (delivered) {
                await sqsClient.send(new DeleteMessageCommand({
                    QueueUrl: process.env.SQS_QUEUE_URL, ReceiptHandle: message.ReceiptHandle
                }));
            } else {
                // Sem o delete, o SQS entrega a mensagem de novo após o visibility timeout.
                console.warn(`[WORKER] 🔁 Envio incompleto. A mensagem ${message.MessageId} continua na fila.`);
            }
        }
    } catch (err) { console.error("Worker Error:", err); }
    setImmediate(pollMessages);
};

pollMessages();
