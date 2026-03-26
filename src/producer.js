require('dotenv').config();
const express = require('express');
const { SendMessageCommand } = require("@aws-sdk/client-sqs");
const sqsClient = require('./config/aws');

const app = express();
app.use(express.json());

app.post('/notify', async (req, res) => {
  console.log("--- Nova Requisição Recebida ---");
  console.log("Dados:", req.body); 

  const { deviceToken, title, body } = req.body;
  const params = {
    QueueUrl: process.env.SQS_QUEUE_URL,
    MessageBody: JSON.stringify({ deviceToken, title, body }),
  };

  try {
    const command = new SendMessageCommand(params);
    const data = await sqsClient.send(command);
    
    console.log("Sucesso: Notificação enviada para o SQS. ID:", data.MessageId);
    
    return res.status(202).json({ 
      message: "Notificação aceita e enviada para fila", 
      id: data.MessageId 
    });
  } catch (error) {
    console.error("Erro crítico no SQS:", error.message);
    return res.status(500).json({ error: "Falha ao enfileirar mensagem" });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log("========================================");
  console.log(`API Producer rodando na porta ${PORT}`);
  console.log("Aguardando comandos via PowerShell...");
  console.log("========================================");
});