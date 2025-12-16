const express = require('express');
const path = require('path');
const session = require('express-session');
const FileStore = require('session-file-store')(session);
const bodyParser = require('body-parser');
const cors = require('cors');
require('dotenv').config();

// Импорт маршрутов
const authRoutes = require('./server/routes/auth');
const taskRoutes = require('./server/routes/tasks');
const projectRoutes = require('./server/routes/projects');
const reminderRoutes = require('./server/routes/reminders');
const exportRoutes = require('./server/routes/export');

// Импорт сервисов
const { initDatabase } = require('./server/config/database');
const { startScheduler } = require('./server/services/scheduler.service');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Настройка сессий
app.use(session({
    store: new FileStore({
        path: path.join(__dirname, 'sessions')
    }),
    secret: process.env.SESSION_SECRET || 'taskflow-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // В продакшене должно быть true при использовании HTTPS
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 часа
    }
}));

// Статические файлы
app.use(express.static(path.join(__dirname, 'public')));

// API маршруты
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/export', exportRoutes);

// Middleware аутентификации (пример для защищённых маршрутов)
const { authenticate } = require('./server/middleware/auth');

// Защищённый маршрут для проверки сессии
app.get('/api/check-session', authenticate, (req, res) => {
    res.json({
        authenticated: true,
        user: {
            id: req.user.id,
            email: req.user.email,
            username: req.user.username
        }
    });
});

// Все остальные запросы направляем на index.html для SPA
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Инициализация и запуск сервера
async function startServer() {
    try {
        // Инициализация базы данных
        await initDatabase();
        console.log('✅ База данных инициализирована');

        // Запуск планировщика напоминаний
        startScheduler();
        console.log('✅ Планировщик напоминаний запущен');

        // Запуск сервера
        app.listen(PORT, () => {
            console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
            console.log(`📧 Демо аккаунт: demo@example.com / demo123`);
        });
    } catch (error) {
        console.error('❌ Ошибка при запуске сервера:', error);
        process.exit(1);
    }
}

startServer();