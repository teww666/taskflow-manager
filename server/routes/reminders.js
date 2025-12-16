const express = require('express');
const { authenticate } = require('../middleware/auth');
const { db } = require('../config/database');
const router = express.Router();

// Получить все напоминания пользователя
router.get('/', authenticate, (req, res) => {
    const userId = req.user.id;
    const { upcoming = 'true' } = req.query;

    let query = `
        SELECT r.*, t.title as task_title
        FROM reminders r
        JOIN tasks t ON r.task_id = t.id
        WHERE r.user_id = ?
    `;
    
    const params = [userId];
    
    if (upcoming === 'true') {
        query += ' AND r.reminder_time > datetime("now") AND r.is_sent = 0';
        query += ' ORDER BY r.reminder_time ASC';
    } else {
        query += ' ORDER BY r.reminder_time DESC';
    }

    db.all(query, params, (err, reminders) => {
        if (err) {
            console.error('Ошибка получения напоминаний:', err);
            return res.status(500).json({ 
                error: 'Ошибка при получении напоминаний' 
            });
        }
        
        res.json(reminders);
    });
});

// Создать напоминание для задачи
router.post('/', authenticate, (req, res) => {
    const userId = req.user.id;
    const { task_id, reminder_time, type = 'in_app', repeat_type = 'none' } = req.body;

    // Валидация
    if (!task_id || !reminder_time) {
        return res.status(400).json({ 
            error: 'ID задачи и время напоминания обязательны' 
        });
    }

    // Проверяем, что задача существует и принадлежит пользователю
    db.get(
        'SELECT id FROM tasks WHERE id = ? AND user_id = ?',
        [task_id, userId],
        (err, task) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!task) {
                return res.status(404).json({ 
                    error: 'Задача не найдена' 
                });
            }

            // Проверяем, не существует ли уже напоминание для этой задачи
            db.get(
                'SELECT id FROM reminders WHERE task_id = ? AND user_id = ?',
                [task_id, userId],
                (err, existingReminder) => {
                    if (err) {
                        return res.status(500).json({ 
                            error: 'Ошибка базы данных' 
                        });
                    }
                    
                    if (existingReminder) {
                        return res.status(400).json({ 
                            error: 'Для этой задачи уже установлено напоминание' 
                        });
                    }

                    // Создаём напоминание
                    db.run(
                        `INSERT INTO reminders (
                            task_id, user_id, reminder_time, type, repeat_type
                        ) VALUES (?, ?, ?, ?, ?)`,
                        [task_id, userId, reminder_time, type, repeat_type],
                        function(err) {
                            if (err) {
                                console.error('Ошибка создания напоминания:', err);
                                return res.status(500).json({ 
                                    error: 'Ошибка при создании напоминания' 
                                });
                            }

                            // Возвращаем созданное напоминание
                            db.get(
                                `SELECT r.*, t.title as task_title
                                 FROM reminders r
                                 JOIN tasks t ON r.task_id = t.id
                                 WHERE r.id = ?`,
                                [this.lastID],
                                (err, reminder) => {
                                    if (err || !reminder) {
                                        return res.status(500).json({ 
                                            error: 'Ошибка при получении созданного напоминания' 
                                        });
                                    }

                                    res.status(201).json(reminder);
                                }
                            );
                        }
                    );
                }
            );
        }
    );
});

// Обновить напоминание
router.put('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const { reminder_time, type, repeat_type } = req.body;

    // Проверяем существование напоминания
    db.get(
        'SELECT id FROM reminders WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, reminder) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!reminder) {
                return res.status(404).json({ 
                    error: 'Напоминание не найдено' 
                });
            }

            // Подготавливаем обновления
            const updates = [];
            const params = [];
            
            if (reminder_time !== undefined) {
                updates.push('reminder_time = ?');
                params.push(reminder_time);
            }
            
            if (type !== undefined) {
                updates.push('type = ?');
                params.push(type);
            }
            
            if (repeat_type !== undefined) {
                updates.push('repeat_type = ?');
                params.push(repeat_type);
            }
            
            if (updates.length === 0) {
                return res.status(400).json({ 
                    error: 'Нет данных для обновления' 
                });
            }
            
            params.push(id);
            
            // Выполняем обновление
            db.run(
                `UPDATE reminders SET ${updates.join(', ')} WHERE id = ?`,
                params,
                function(err) {
                    if (err) {
                        console.error('Ошибка обновления напоминания:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при обновлении напоминания' 
                        });
                    }
                    
                    // Получаем обновлённое напоминание
                    db.get(
                        `SELECT r.*, t.title as task_title
                         FROM reminders r
                         JOIN tasks t ON r.task_id = t.id
                         WHERE r.id = ?`,
                        [id],
                        (err, updatedReminder) => {
                            if (err || !updatedReminder) {
                                return res.status(500).json({ 
                                    error: 'Ошибка при получении обновлённого напоминания' 
                                });
                            }
                            
                            res.json(updatedReminder);
                        }
                    );
                }
            );
        }
    );
});

// Удалить напоминание
router.delete('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    db.get(
        'SELECT id FROM reminders WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, reminder) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!reminder) {
                return res.status(404).json({ 
                    error: 'Напоминание не найдено' 
                });
            }
            
            db.run(
                'DELETE FROM reminders WHERE id = ?',
                [id],
                function(err) {
                    if (err) {
                        console.error('Ошибка удаления напоминания:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при удалении напоминания' 
                        });
                    }
                    
                    res.json({ 
                        message: 'Напоминание успешно удалено',
                        deletedId: id
                    });
                }
            );
        }
    );
});

// Получить ближайшие напоминания (на сегодня/неделю)
router.get('/upcoming', authenticate, (req, res) => {
    const userId = req.user.id;
    const { period = 'today' } = req.query; // 'today', 'week'

    let timeCondition = '';
    if (period === 'today') {
        timeCondition = 'AND date(r.reminder_time) = date("now")';
    } else if (period === 'week') {
        timeCondition = 'AND date(r.reminder_time) BETWEEN date("now") AND date("now", "+7 days")';
    }

    db.all(
        `SELECT r.*, t.title as task_title, t.description as task_description
         FROM reminders r
         JOIN tasks t ON r.task_id = t.id
         WHERE r.user_id = ? 
           AND r.is_sent = 0
           ${timeCondition}
         ORDER BY r.reminder_time ASC
         LIMIT 20`,
        [userId],
        (err, reminders) => {
            if (err) {
                console.error('Ошибка получения ближайших напоминаний:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при получении напоминаний' 
                });
            }
            
            res.json(reminders);
        }
    );
});

module.exports = router;