const express = require('express');
const bcrypt = require('bcrypt');
const { db } = require('../config/database');
const router = express.Router();

// Регистрация нового пользователя
router.post('/register', async (req, res) => {
    try {
        const { email, username, password } = req.body;

        // Валидация
        if (!email || !username || !password) {
            return res.status(400).json({ 
                error: 'Все поля обязательны для заполнения' 
            });
        }

        if (password.length < 6) {
            return res.status(400).json({ 
                error: 'Пароль должен содержать минимум 6 символов' 
            });
        }

        // Проверяем, существует ли пользователь
        db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }

            if (row) {
                return res.status(400).json({ 
                    error: 'Пользователь с таким email уже существует' 
                });
            }

            // Хешируем пароль
            const saltRounds = 10;
            const passwordHash = await bcrypt.hash(password, saltRounds);

            // Создаём пользователя
            db.run(
                'INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)',
                [email, username, passwordHash],
                function(err) {
                    if (err) {
                        return res.status(500).json({ 
                            error: 'Ошибка при создании пользователя' 
                        });
                    }

                    // Автоматически входим после регистрации
                    req.session.userId = this.lastID;
                    
                    res.status(201).json({
                        message: 'Регистрация успешна',
                        user: {
                            id: this.lastID,
                            email,
                            username
                        }
                    });
                }
            );
        });
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        res.status(500).json({ 
            error: 'Внутренняя ошибка сервера' 
        });
    }
});

// Вход в систему
router.post('/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ 
            error: 'Email и пароль обязательны' 
        });
    }

    // Ищем пользователя
    db.get(
        'SELECT id, email, username, password_hash FROM users WHERE email = ?',
        [email],
        async (err, user) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }

            if (!user) {
                return res.status(401).json({ 
                    error: 'Неверный email или пароль' 
                });
            }

            // Проверяем пароль
            const passwordMatch = await bcrypt.compare(password, user.password_hash);
            
            if (!passwordMatch) {
                return res.status(401).json({ 
                    error: 'Неверный email или пароль' 
                });
            }

            // Создаём сессию
            req.session.userId = user.id;
            
            res.json({
                message: 'Вход выполнен успешно',
                user: {
                    id: user.id,
                    email: user.email,
                    username: user.username
                }
            });
        }
    );
});

// Выход из системы
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ 
                error: 'Ошибка при выходе из системы' 
            });
        }
        
        res.clearCookie('connect.sid');
        res.json({ 
            message: 'Выход выполнен успешно' 
        });
    });
});

// Проверка текущей сессии
router.get('/session', (req, res) => {
    if (!req.session.userId) {
        return res.json({ 
            authenticated: false 
        });
    }

    db.get(
        'SELECT id, email, username FROM users WHERE id = ?',
        [req.session.userId],
        (err, user) => {
            if (err || !user) {
                return res.json({ 
                    authenticated: false 
                });
            }

            res.json({
                authenticated: true,
                user
            });
        }
    );
});

module.exports = router;