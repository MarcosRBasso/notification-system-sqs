exports.up = function(knex) {
  return knex.schema.createTable('notification_logs', (table) => {
    table.increments('id').primary();
    table.string('title').notNullable();
    table.text('body').notNullable();
    table.string('sqs_id').index();
    table.string('firebase_id').index();
    table.string('twilio_sid').index();
    table.string('sent_via');
    table.string('status');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('notification_logs');
};