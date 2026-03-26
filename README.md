# 🚀 Notification System: AWS SQS & Twilio WhatsApp

Este projeto é uma solução de mensageria assíncrona robusta, projetada para demonstrar uma arquitetura moderna de microsserviços. O sistema utiliza uma fila de mensagens para garantir que notificações críticas sejam entregues com **alta disponibilidade** e **consitência**.

---

## 🏗️ Arquitetura do Sistema

A solução utiliza o conceito de **Event-Driven Architecture (EDA)**, desacoplando a entrada de dados do processamento de envio através de um Message Broker.

### Fluxo de Funcionamento:
1.  **Producer (API REST)**: Recebe a carga **(payload)** e a valida antes de despachá-la para a nuvem da AWS.
2.  **Message Broker (AWS SQS)**: Atua como um buffer inteligente. Se o serviço de WhatsApp estiver instável, as mensagens ficam seguras na fila para reprocessamento automático.
3.  **Consumer (Worker)**: Um serviço em background que monitora a fila via **Long Polling**, processa os dados e consome a API da Twilio.

---

## 🛠️ Tecnologias e Ferramentas

* **Runtime:** Node.js v24 (LTS)
* **Mensageria:** Amazon SQS (Simple Queue Service)
* **Comunicação:** Twilio WhatsApp Business API
* **Cloud SDK:** AWS SDK v3 (Modular)
* **Shell:** PowerShell (para testes de integração)

---

## ⚙️ Configuração do Ambiente

### 1. Variáveis de Ambiente (`.env`)
Crie um arquivo chamado `.env` na raiz do diretório (não incluído no controle de versão por segurança) e preencha com suas chaves:

```env
# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=SUA_CHAVE_AWS
AWS_SECRET_ACCESS_KEY=SEU_SEGREDO_AWS
SQS_QUEUE_URL=[https://sqs.us-east-1.amazonaws.com/SUA_CONTA/notif-queue](https://sqs.us-east-1.amazonaws.com/SUA_CONTA/notif-queue)

# Twilio Configuration
TWILIO_ACCOUNT_SID=SEU_ACCOUNT_SID
TWILIO_AUTH_TOKEN=SEU_AUTH_TOKEN
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
MY_WHATSAPP_NUMBER=whatsapp:+55...
```

## 🚀 Como Executar

### 1. Instalação das Dependências

```
npm install
```

## 2. Iniciando os Serviços
**Abra dois terminais e execute:**

* **Terminal 1 (API): node src/producer.js**

* **Terminal 2 (Worker): node src/worker.js**

## 📺 Demonstrativo de Funcionamento
O sistema opera de forma totalmente assíncrona, conforme demonstrado nos logs de execução reais abaixo:

1. **Trigger de Envio (PowerShell)**
O cliente envia uma requisição POST para a API e recebe o ID de rastreio instantaneamente.

![Comando de Envio](./Images/SendMessage.png)

2. **Processamento no Producer**
A API recebe os dados e protocola a mensagem no Amazon SQS com sucesso.
![Logs do Producer](./Images/producer.png)

3. **Execução no Worker & Entrega**
O Worker detecta a mensagem, dispara o WhatsApp e remove o item da fila após a confirmação.
![Logs do Worker](./Images/Worker.png)

## 🧠 Diferenciais de Engenharia
**Garantia de Entrega (At-Least-Once):** A mensagem só é deletada do SQS após a Twilio confirmar o recebimento. Isso evita perda de notificações em caso de falha sistêmica.

**Resiliência:** Implementação de Long Polling (WaitTimeSeconds: 20) para otimização de custos e performance.

**Escalabilidade:** O desacoplamento permite que múltiplos Workers sejam escalados horizontalmente para processar grandes volumes de mensagens.

Março de 2026