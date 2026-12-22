*Read this in [English](./README.en.md).*

# 🔔 Notification Hub - AWS SQS + Firebase + Twilio + SQLite (Auditoria)

Este projeto é uma solução de mensageria assíncrona robusta e **multicanal**, projetada para demonstrar uma arquitetura moderna de microsserviços. O sistema utiliza uma fila de mensagens para garantir que notificações críticas sejam entregues via **Push (Firebase)** e **WhatsApp (Twilio)** com alta disponibilidade e rastreabilidade total.

---

## 🏗️ Arquitetura do Sistema

A solução utiliza o conceito de **Event-Driven Architecture (EDA)**, desacoplando a entrada de dados do processamento de envio através de um Message Broker e garantindo a persistência local para auditoria técnica.

### Fluxo de Funcionamento:
1.  **Producer (API REST)**: Recebe o payload, realiza a validação e protocoliza no **Amazon SQS**.
2.  **Message Broker (AWS SQS)**: Atua como buffer resiliente. Se um provedor (Firebase/Twilio) estiver instável, as mensagens permanecem seguras na fila para reprocessamento.
3.  **Consumer (Worker)**: Serviço em background que monitora a fila via **Long Polling**, Ele orquestra o disparo multicanal: envia o Push via Firebase Cloud Messaging (FCM) e a mensagem de WhatsApp via Twilio, garantindo a entrega em diferentes plataformas.
4.  **Auditoria (SQLite + Knex)**: Registra cada transação vinculando o sqs_id, o firebase_id e o twilio_sid, permitindo auditoria end-to-end e rastreabilidade total do disparo.

---

## 🛠️ Tecnologias e Ferramentas

* **Runtime: Node.js v24 (LTS)**
* **Mensageria: Amazon SQS (Simple Queue Service)**
* **Notificações Push: Firebase Admin SDK (FCM)**
* **Comunicação WhatsApp: Twilio WhatsApp Business API**
* **Persistência & ORM: SQLite3 com Knex.js (Query Builder & Migrations)**
* **Cloud SDK: AWS SDK v3 (Modular)**

---

## ⚙️ Configuração do Ambiente

### 1. Variáveis de Ambiente (`.env`)
Crie um arquivo `.env` na raiz com as seguintes chaves:
```env
# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=SUA_CHAVE_AWS
AWS_SECRET_ACCESS_KEY=SEU_SEGREDO_AWS
SQS_QUEUE_URL=[https://sqs.us-east-1.amazonaws.com/SUA_CONTA/notif-queue](https://sqs.us-east-1.amazonaws.com/SUA_CONTA/notif-queue)

# Firebase Admin
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json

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
## 2. Configuração do Banco de Dados (Migrations)
**O sistema utiliza Migrations para garantir a integridade do schema entre ambientes. Para provisionar a base de auditoria e criar as tabelas necessárias:**

```
npm run migrate
```

## 3. Iniciando os Serviços
Abra terminais distintos e execute os comandos abaixo na ordem:

**Terminal 1 (Worker): npm run start:worker**

(Monitora a fila SQS e processa os envios)

**Terminal 2 (API/Producer): npm run start:producer**

(Disponibiliza o endpoint para novas notificações)

**Terminal 3 (Teste): npm run test:flow**

## 🌐 Deploy & Manutenção (Production Ready)

Para garantir que o ecossistema de notificações permaneça online e recupere de falhas automaticamente, a estratégia de deploy adotada é a utilização do **PM2 (Process Manager 2)**, devido à sua eficácia, simplicidade e robustez na gestão de processos Node.js.

### 1. Gestão de Processos com PM2
O PM2 é utilizado para monitorar e manter os serviços `Producer` (API) e `Worker` ativos em background. Caso algum serviço sofra um crash por erro inesperado, o PM2 realiza o auto-healing, reiniciando-o instantaneamente.

**Comandos de Inicialização:**
```bash
# Inicia a API e o Worker com nomes identificáveis
pm2 start src/producer.js --name "notif-producer"
pm2 start src/worker.js --name "notif-worker"

# Configura a persistência para o boot do sistema
pm2 startup
pm2 save
```

## 📺 Demonstrativo de Funcionamento

O sistema opera de forma totalmente assíncrona, multicanal e auditável. Abaixo, detalhamos o fluxo real de execução através dos logs do ecossistema:

### 1. Provisionamento do Banco de Dados

A estrutura de tabelas e colunas de auditoria é criada via **Knex Migrations**, garantindo a consistência do schema SQLite e o versionamento da base de dados.

![Execução da Migration](./Images/migration.png)

### 2. Gatilho de Envio (API Producer)

A API recebe a carga via POST, realiza a validação e protocoliza a mensagem no **Amazon SQS** instantaneamente, retornando o ID de rastreio da fila.

![Comando de Envio via PowerShell](./Images/SendMessage.png)

Logs do **Producer** confirmando a entrada da mensagem e o despacho bem-sucedido para a nuvem da AWS:

![Logs do Producer](./Images/Producer.png)

### 3. Processamento no Worker & Entrega

O **Worker** detecta a mensagem na fila via Long Polling, realiza o disparo para os provedores (Firebase e Twilio) e confirma a persistência do log.

![Logs do Worker - Captura](./Images/worker.png)

Confirmação visual da integração concluída e do registro de auditoria salvo com sucesso:

![Confirmação de Envio e Log](./Images/workerSended.png)

### 4. Auditoria de Dados (DBA View)

Através do script de relatório, é possível monitorar o estado do banco. O sistema garante que os logs sejam gerados apenas após a confirmação dos provedores.

**Estado Inicial (Sem registros):**

![Relatório de Auditoria Limpo](./Images/ReportClean.png)

**Estado Final (Log Consolidado com IDs de Rastreio):**

![Relatório de Auditoria com Dados](./Images/ReportLogDb.png)

## 🧠 Diferenciais de Engenharia

* **Estratégia Multicanal (Push & WhatsApp):** O sistema não depende de um único canal. Ele utiliza o **Firebase Cloud Messaging (FCM)** para notificações instantâneas em dispositivos móveis e a **API do Twilio** para mensagens de alta prioridade via WhatsApp, aumentando a taxa de leitura e o alcance da comunicação.

* **Garantia de Entrega (At-Least-Once):** A mensagem só é deletada da fila SQS após a confirmação positiva de recebimento de ambos os provedores (Firebase/Twilio) e a devida persistência no log de auditoria. Isso evita "buracos" de informação em caso de falha sistêmica durante o processamento. Se um canal falhar, a mensagem volta à fila e só esse canal é reenviado. Em produção, configure uma **Dead Letter Queue** na fila SQS para limitar as tentativas.

* **Resiliência e Custo-Eficiência:** Implementação de **Long Polling (WaitTimeSeconds: 20)** na comunicação com a AWS SQS. Essa técnica reduz drasticamente o número de requisições vazias, otimizando os custos de infraestrutura e reduzindo a latência no recebimento de novas mensagens.

* **Escalabilidade Horizontal:** Graças ao desacoplamento via Message Broker, o sistema permite escalar múltiplos **Workers** de forma independente para processar grandes volumes de notificações simultaneamente, sem sobrecarregar a API de entrada (Producer).

* **Auditoria Técnica de Provedores:** Diferente de logs simples, o sistema armazena o `firebase_id` e o `twilio_sid` de forma relacional, permitindo que o time de suporte realize o rastreio diretamente nos consoles dos provedores a partir de uma única consulta no SQLite.

Março de 2026