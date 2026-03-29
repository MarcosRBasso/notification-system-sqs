const knex = require('knex');
const config = require('./knexfile');
const db = knex(config.development);

async function showReport() {
    console.log("\n📊 --- LOGS DE NOTIFICAÇÕES (AUDITORIA COMPLETA) ---");
    try {
        const logs = await db('notification_logs')
            .select(
                'id', 
                'title', 
                'body',
                'sent_via',
                'status', 
                'created_at'
            )
            .orderBy('created_at', 'desc')
            .limit(10);
        
        if (logs.length === 0) {
            console.log("ℹ️ Nenhum log encontrado ainda. Rode o Worker e envie um teste!");
        } else {
            const formattedLogs = logs.map(log => ({
                ID: log.id,
                Titulo: log.title,
                Mensagem: log.body,
                Canal: log.sent_via ? log.sent_via.toUpperCase() : 'N/A',
                Status: log.status || 'SUCCESS',
                Data: log.created_at
            }));
            
            console.table(formattedLogs);
        }
    } catch (err) {
        console.error("❌ Erro ao ler banco:", err.message);
    } finally {
        await db.destroy();
        process.exit();
    }
}

showReport();