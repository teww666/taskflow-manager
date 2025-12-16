const cron = require('node-cron');
const { db } = require('../config/database');
const { sendEmailNotification, createInAppNotification } = require('./notification.service');
require('dotenv').config();

// Функция для проверки и отправки напоминаний
async function checkAndSendReminders() {
    const now = new Date();
    console.log(`⏰ Проверка напоминаний: ${now.toLocaleString('ru-RU')}`);

    try {
        // Находим напоминания, которые должны быть отправлены (время наступило, но ещё не отправлены)
        db.all(
            `SELECT r.*, 
                    t.title as task_title, 
                    t.description as task_description,
                    u.email as user_email
             FROM reminders r
             JOIN tasks t ON r.task_id = t.id
             JOIN users u ON r.user_id = u.id
             WHERE r.is_sent = 0 
               AND r.reminder_time <= datetime('now', 'localtime')
             LIMIT 50`,
            async (err, reminders) => {
                if (err) {
                    console.error('❌ Ошибка при получении напоминаний:', err);
                    return;
                }

                console.log(`📊 Найдено напоминаний для отправки: ${reminders.length}`);

                for (const reminder of reminders) {
                    try {
                        let sentSuccessfully = false;

                        // Отправляем уведомление в зависимости от типа
                        if (reminder.type === 'email') {
                            const result = await sendEmailNotification(
                                reminder.user_email,
                                reminder.task_title,
                                reminder.reminder_time,
                                reminder.task_description
                            );
                            sentSuccessfully = result.success;
                        } else {
                            // In-app уведомление
                            const result = await createInAppNotification(
                                db,
                                reminder.user_id,
                                reminder.task_id,
                                reminder.task_title,
                                reminder.reminder_time
                            );
                            sentSuccessfully = result.success;
                        }

                        if (sentSuccessfully) {
                            // Помечаем напоминание как отправленное
                            db.run(
                                'UPDATE reminders SET is_sent = 1 WHERE id = ?',
                                [reminder.id],
                                (updateErr) => {
                                    if (updateErr) {
                                        console.error(`❌ Ошибка обновления статуса напоминания ${reminder.id}:`, updateErr);
                                    } else {
                                        console.log(`✅ Напоминание ${reminder.id} отправлено и помечено как отправленное`);
                                    }
                                }
                            );

                            // Обработка повторяющихся напоминаний
                            if (reminder.repeat_type !== 'none') {
                                scheduleNextReminder(reminder);
                            }
                        }
                    } catch (error) {
                        console.error(`❌ Ошибка обработки напоминания ${reminder.id}:`, error);
                    }
                }
            }
        );
    } catch (error) {
        console.error('❌ Ошибка в функции проверки напоминаний:', error);
    }
}

// Функция для планирования следующего повторяющегося напоминания
function scheduleNextReminder(reminder) {
    const now = new Date();
    const reminderTime = new Date(reminder.reminder_time);
    let nextTime = new Date(reminderTime);

    switch (reminder.repeat_type) {
        case 'daily':
            nextTime.setDate(nextTime.getDate() + 1);
            break;
        case 'weekly':
            nextTime.setDate(nextTime.getDate() + 7);
            break;
        case 'monthly':
            nextTime.setMonth(nextTime.getMonth() + 1);
            break;
        default:
            return; // Не повторяется
    }

    // Создаём новое напоминание на следующее время
    db.run(
        `INSERT INTO reminders (
            task_id, user_id, reminder_time, type, repeat_type, is_sent
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
            reminder.task_id,
            reminder.user_id,
            nextTime.toISOString(),
            reminder.type,
            reminder.repeat_type,
            0 // Не отправлено
        ],
        (err) => {
            if (err) {
                console.error(`❌ Ошибка создания следующего напоминания:`, err);
            } else {
                console.log(`✅ Следующее напоминание запланировано на ${nextTime.toLocaleString('ru-RU')}`);
            }
        }
    );
}

// Функция для запуска планировщика
function startScheduler() {
    // Проверяем напоминания каждую минуту
    cron.schedule(process.env.REMINDER_CHECK_INTERVAL || '*/1 * * * *', () => {
        checkAndSendReminders();
    });

    console.log('🚀 Планировщик напоминаний запущен');
    
    // Также запускаем немедленную проверку при старте
    checkAndSendReminders();
}

// Очистка старых отправленных напоминаний (старше 30 дней)
function cleanOldReminders() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    db.run(
        'DELETE FROM reminders WHERE is_sent = 1 AND reminder_time < ?',
        [thirtyDaysAgo.toISOString()],
        function(err) {
            if (err) {
                console.error('❌ Ошибка очистки старых напоминаний:', err);
            } else if (this.changes > 0) {
                console.log(`🧹 Очищено ${this.changes} старых напоминаний`);
            }
        }
    );
}

// Запускаем очистку раз в день в 3:00 ночи
cron.schedule('0 3 * * *', () => {
    cleanOldReminders();
});

module.exports = {
    startScheduler,
    checkAndSendReminders,
    cleanOldReminders
};