const nodemailer = require('nodemailer');
require('dotenv').config();

// Создаём транспорт для отправки email
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // true для порта 465, false для других портов
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    },
    tls: {
        rejectUnauthorized: false // Для локальных SMTP серверов
    }
});

// Функция для отправки email-уведомления
async function sendEmailNotification(userEmail, taskTitle, reminderTime, taskDescription = '') {
    try {
        const mailOptions = {
            from: process.env.SMTP_FROM || 'TaskFlow Manager <noreply@taskflow.com>',
            to: userEmail,
            subject: `🔔 Напоминание: ${taskTitle}`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                        .task-title { font-size: 24px; font-weight: bold; color: #2c3e50; margin-bottom: 10px; }
                        .task-description { color: #7f8c8d; margin-bottom: 20px; }
                        .reminder-time { background: #3498db; color: white; padding: 10px 15px; border-radius: 5px; display: inline-block; }
                        .footer { text-align: center; margin-top: 30px; color: #95a5a6; font-size: 12px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>⏰ TaskFlow Напоминание</h1>
                        </div>
                        <div class="content">
                            <h2 class="task-title">${taskTitle}</h2>
                            ${taskDescription ? `<p class="task-description">${taskDescription}</p>` : ''}
                            <p>Время напоминания: <span class="reminder-time">${new Date(reminderTime).toLocaleString('ru-RU')}</span></p>
                            <p>Пожалуйста, выполните задачу в ближайшее время!</p>
                            <hr>
                            <p>Это автоматическое сообщение от системы TaskFlow. Пожалуйста, не отвечайте на это письмо.</p>
                        </div>
                        <div class="footer">
                            <p>© ${new Date().getFullYear()} TaskFlow Manager. Все права защищены.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
            text: `Напоминание: ${taskTitle}\n\nОписание: ${taskDescription || 'Нет описания'}\n\nВремя напоминания: ${new Date(reminderTime).toLocaleString('ru-RU')}\n\nПожалуйста, выполните задачу в ближайшее время!\n\n---\nЭто автоматическое сообщение от системы TaskFlow.`
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ Email отправлен: ${info.messageId}`);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Ошибка отправки email:', error);
        return { success: false, error: error.message };
    }
}

// Функция для отправки in-app уведомления (сохраняет в БД)
function createInAppNotification(db, userId, taskId, taskTitle, reminderTime) {
    return new Promise((resolve, reject) => {
        // В реальном приложении здесь можно сохранять уведомления в отдельную таблицу
        // или использовать WebSocket для реального времени
        // Для простоты просто логируем
        console.log(`📱 In-App уведомление для пользователя ${userId}: "${taskTitle}" в ${new Date(reminderTime).toLocaleString('ru-RU')}`);
        resolve({ success: true });
    });
}

// Проверка настроек SMTP
async function testSMTPSettings() {
    try {
        await transporter.verify();
        console.log('✅ SMTP настройки проверены успешно');
        return true;
    } catch (error) {
        console.error('❌ Ошибка проверки SMTP настроек:', error);
        return false;
    }
}

module.exports = {
    sendEmailNotification,
    createInAppNotification,
    testSMTPSettings
};