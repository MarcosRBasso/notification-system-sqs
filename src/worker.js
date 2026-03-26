require('dotenv').config();
const { ReceiveMessageCommand, DeleteMessageCommand } = require("@aws-sdk/client-sqs");
const sqsClient = require('./config/aws');
const twilio = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function processarMensagem() {
  const params = {
    QueueUrl: process.env.SQS_QUEUE_URL,
    MaxNumberOfMessages: 1,
    WaitTimeSeconds: 20
  };

  try {
    const data = await sqsClient.send(new ReceiveMessageCommand(params));

    if (data.Messages) {
      for (const message of data.Messages) {
        const payload = JSON.parse(message.Body);
        console.log(`\n[SQS] Mensagem recebida: ${payload.title}`);

        try {
          const result = await twilio.messages.create({
            from: process.env.TWILIO_WHATSAPP_FROM,
            to: process.env.MY_WHATSAPP_NUMBER,
            body: `*${payload.title}*\n${payload.body}`
          });
          console.log(`[TWILIO] WhatsApp enviado! SID: ${result.sid}`);

          await sqsClient.send(new DeleteMessageCommand({
            QueueUrl: process.env.SQS_QUEUE_URL,
            ReceiptHandle: message.ReceiptHandle
          }));
          console.log("[SQS] Mensagem removida da fila.");

        } catch (twError) {
          console.error("[TWILIO] Falha no WhatsApp:", twError.message);
        }
      }
    }
  } catch (err) {
    console.error("[SQS] Erro ao buscar mensagens:", err.message);
  }

  setTimeout(processarMensagem, 1000);
}

console.log("========================================");
console.log("Worker iniciado e monitorando a fila...");
console.log("Aguardando mensagens para enviar via WhatsApp...");
console.log("========================================");
processarMensagem();