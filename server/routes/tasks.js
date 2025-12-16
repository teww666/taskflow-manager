const express = require('express');
const { authenticate } = require('../middleware/auth');
const { db } = require('../config/database');
const router = express.Router();

// Получить все задачи пользователя
router.get('/', authenticate, (req, res) => {
    const { status, project_id, category_id, priority, search } = req.query;
    const userId = req.user.id;

    let query = `
        SELECT t.*, 
               p.name as project_name, 
               p.color as project_color,
               c.name as category_name,
               c.color as category_color
        FROM tasks t
        LEFT JOIN projects p ON t.project_id = p.id
        LEFT JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ?
    `;
    
    const params = [userId];
    
    // Фильтрация по статусу
    if (status) {
        query += ' AND t.status = ?';
        params.push(status);
    }
    
    // Фильтрация по проекту
    if (project_id) {
        query += ' AND t.project_id = ?';
        params.push(project_id);
    }
    
    // Фильтрация по категории
    if (category_id) {
        query += ' AND t.category_id = ?';
        params.push(category_id);
    }
    
    // Фильтрация по приоритету
    if (priority) {
        query += ' AND t.priority = ?';
        params.push(priority);
    }
    
    // Поиск
    if (search) {
        query += ' AND (t.title LIKE ? OR t.description LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm);
    }
    
    // Сортировка - исправлена ошибка с кавычками и разрывом строки
    query += ` ORDER BY 
        CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,
        t.due_date ASC,
        t.priority DESC,
        t.created_at DESC`;
    
    db.all(query, params, (err, tasks) => {
        if (err) {
            console.error('Ошибка получения задач:', err);
            return res.status(500).json({ 
                error: 'Ошибка при получении задач' 
            });
        }
        
        // Форматируем даты
        const formattedTasks = tasks.map(task => ({
            ...task,
            due_date: task.due_date ? new Date(task.due_date).toISOString() : null,
            created_at: new Date(task.created_at).toISOString(),
            completed_at: task.completed_at ? new Date(task.completed_at).toISOString() : null
        }));
        
        res.json(formattedTasks);
    });
});

// Получить задачу по ID
router.get('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    db.get(
        `SELECT t.*, 
                p.name as project_name, 
                p.color as project_color,
                c.name as category_name,
                c.color as category_color
         FROM tasks t
         LEFT JOIN projects p ON t.project_id = p.id
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.id = ? AND t.user_id = ?`,
        [id, userId],
        (err, task) => {
            if (err) {
                console.error('Ошибка получения задачи:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при получении задачи' 
                });
            }
            
            if (!task) {
                return res.status(404).json({ 
                    error: 'Задача не найдена' 
                });
            }
            
            // Форматируем даты
            const formattedTask = {
                ...task,
                due_date: task.due_date ? new Date(task.due_date).toISOString() : null,
                created_at: new Date(task.created_at).toISOString(),
                completed_at: task.completed_at ? new Date(task.completed_at).toISOString() : null
            };
            
            res.json(formattedTask);
        }
    );
});

// Создать новую задачу
router.post('/', authenticate, (req, res) => {
    const userId = req.user.id;
    const {
        title,
        description,
        project_id,
        category_id,
        priority = 1,
        status = 1,
        due_date
    } = req.body;

    if (!title || title.trim() === '') {
        return res.status(400).json({ 
            error: 'Название задачи обязательно' 
        });
    }

    // Валидация project_id и category_id (должны принадлежать пользователю)
    const validateOwnership = (table, id, callback) => {
        if (!id) return callback(null, true);
        
        db.get(
            `SELECT id FROM ${table} WHERE id = ? AND user_id = ?`,
            [id, userId],
            (err, row) => {
                if (err) return callback(err);
                callback(null, !!row);
            }
        );
    };

    validateOwnership('projects', project_id, (err, validProject) => {
        if (err) {
            return res.status(500).json({ 
                error: 'Ошибка валидации проекта' 
            });
        }
        
        if (!validProject && project_id) {
            return res.status(400).json({ 
                error: 'Проект не принадлежит пользователю' 
            });
        }

        validateOwnership('categories', category_id, (err, validCategory) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка валидации категории' 
                });
            }
            
            if (!validCategory && category_id) {
                return res.status(400).json({ 
                    error: 'Категория не принадлежит пользователю' 
                });
            }

            // Вставляем задачу
            db.run(
                `INSERT INTO tasks (
                    user_id, project_id, category_id, title, description, 
                    priority, status, due_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    userId, 
                    project_id || null, 
                    category_id || null,
                    title.trim(), 
                    description || null,
                    priority, 
                    status, 
                    due_date || null
                ],
                function(err) {
                    if (err) {
                        console.error('Ошибка создания задачи:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при создании задачи' 
                        });
                    }

                    // Получаем созданную задачу
                    db.get(
                        `SELECT t.*, 
                                p.name as project_name, 
                                p.color as project_color,
                                c.name as category_name,
                                c.color as category_color
                         FROM tasks t
                         LEFT JOIN projects p ON t.project_id = p.id
                         LEFT JOIN categories c ON t.category_id = c.id
                         WHERE t.id = ?`,
                        [this.lastID],
                        (err, task) => {
                            if (err) {
                                console.error('Ошибка получения созданной задачи:', err);
                                return res.status(500).json({ 
                                    error: 'Ошибка при получении созданной задачи' 
                                });
                            }

                            if (!task) {
                                return res.status(500).json({ 
                                    error: 'Задача не найдена после создания' 
                                });
                            }

                            res.status(201).json(task);
                        }
                    );
                }
            );
        });
    });
});

// Обновить задачу
router.put('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const {
        title,
        description,
        project_id,
        category_id,
        priority,
        status,
        due_date
    } = req.body;

    // Сначала проверяем, существует ли задача и принадлежит ли пользователю
    db.get(
        'SELECT id FROM tasks WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, task) => {
            if (err) {
                console.error('Ошибка проверки задачи:', err);
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!task) {
                return res.status(404).json({ 
                    error: 'Задача не найдена' 
                });
            }

            // Подготавливаем поля для обновления
            const updates = [];
            const params = [];
            
            if (title !== undefined) {
                if (!title || title.trim() === '') {
                    return res.status(400).json({ 
                        error: 'Название задачи не может быть пустым' 
                    });
                }
                updates.push('title = ?');
                params.push(title.trim());
            }
            
            if (description !== undefined) {
                updates.push('description = ?');
                params.push(description || null);
            }
            
            if (project_id !== undefined) {
                updates.push('project_id = ?');
                params.push(project_id || null);
            }
            
            if (category_id !== undefined) {
                updates.push('category_id = ?');
                params.push(category_id || null);
            }
            
            if (priority !== undefined) {
                updates.push('priority = ?');
                params.push(priority);
            }
            
            if (status !== undefined) {
                updates.push('status = ?');
                params.push(status);
                
                // Если задача помечается как выполненная, устанавливаем completed_at
                if (status === 3) {
                    updates.push('completed_at = CURRENT_TIMESTAMP');
                } else if (status !== 3) {
                    updates.push('completed_at = NULL');
                }
            }
            
            if (due_date !== undefined) {
                updates.push('due_date = ?');
                params.push(due_date || null);
            }
            
            if (updates.length === 0) {
                return res.status(400).json({ 
                    error: 'Нет данных для обновления' 
                });
            }
            
            // Добавляем ID задачи в параметры
            params.push(id);
            
            // Выполняем обновление
            db.run(
                `UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`,
                params,
                function(err) {
                    if (err) {
                        console.error('Ошибка обновления задачи:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при обновлении задачи' 
                        });
                    }
                    
                    // Получаем обновлённую задачу
                    db.get(
                        `SELECT t.*, 
                                p.name as project_name, 
                                p.color as project_color,
                                c.name as category_name,
                                c.color as category_color
                         FROM tasks t
                         LEFT JOIN projects p ON t.project_id = p.id
                         LEFT JOIN categories c ON t.category_id = c.id
                         WHERE t.id = ?`,
                        [id],
                        (err, updatedTask) => {
                            if (err) {
                                console.error('Ошибка получения обновленной задачи:', err);
                                return res.status(500).json({ 
                                    error: 'Ошибка при получении обновлённой задачи' 
                                });
                            }
                            
                            if (!updatedTask) {
                                return res.status(404).json({ 
                                    error: 'Задача не найдена после обновления' 
                                });
                            }
                            
                            res.json(updatedTask);
                        }
                    );
                }
            );
        }
    );
});

// Удалить задачу
router.delete('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    db.get(
        'SELECT id FROM tasks WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, task) => {
            if (err) {
                console.error('Ошибка проверки задачи:', err);
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!task) {
                return res.status(404).json({ 
                    error: 'Задача не найдена' 
                });
            }
            
            db.run(
                'DELETE FROM tasks WHERE id = ?',
                [id],
                function(err) {
                    if (err) {
                        console.error('Ошибка удаления задачи:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при удалении задачи' 
                        });
                    }
                    
                    res.json({ 
                        message: 'Задача успешно удалена',
                        deletedId: id
                    });
                }
            );
        }
    );
});

// Быстрое создание задачи (только название)
router.post('/quick', authenticate, (req, res) => {
    const userId = req.user.id;
    const { title } = req.body;

    if (!title || title.trim() === '') {
        return res.status(400).json({ 
            error: 'Название задачи обязательно' 
        });
    }

    db.run(
        'INSERT INTO tasks (user_id, title) VALUES (?, ?)',
        [userId, title.trim()],
        function(err) {
            if (err) {
                console.error('Ошибка быстрого создания задачи:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при создании задачи' 
                });
            }

            // Возвращаем созданную задачу
            db.get(
                'SELECT * FROM tasks WHERE id = ?',
                [this.lastID],
                (err, task) => {
                    if (err) {
                        console.error('Ошибка получения быстрой задачи:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при получении созданной задачи' 
                        });
                    }
                    
                    if (!task) {
                        return res.status(500).json({ 
                            error: 'Задача не найдена после создания' 
                        });
                    }

                    res.status(201).json(task);
                }
            );
        }
    );
});

// Получить статистику по задачам
router.get('/stats/overview', authenticate, (req, res) => {
    const userId = req.user.id;

    const queries = [
        // Всего задач
        `SELECT COUNT(*) as total FROM tasks WHERE user_id = ?`,
        // Выполненные задачи
        `SELECT COUNT(*) as completed FROM tasks WHERE user_id = ? AND status = 3`,
        // Задачи в процессе
        `SELECT COUNT(*) as in_progress FROM tasks WHERE user_id = ? AND status = 2`,
        // Просроченные задачи
        `SELECT COUNT(*) as overdue FROM tasks WHERE user_id = ? AND status IN (1, 2) AND due_date < datetime('now')`,
        // Задачи на сегодня
        `SELECT COUNT(*) as today FROM tasks WHERE user_id = ? AND date(due_date) = date('now') AND status IN (1, 2)`,
        // Задачи по приоритетам
        `SELECT 
            SUM(CASE WHEN priority = 3 THEN 1 ELSE 0 END) as high,
            SUM(CASE WHEN priority = 2 THEN 1 ELSE 0 END) as medium,
            SUM(CASE WHEN priority = 1 THEN 1 ELSE 0 END) as low
         FROM tasks WHERE user_id = ? AND status IN (1, 2)`
    ];

    const results = {};
    let completedQueries = 0;
    const totalQueries = queries.length;

    queries.forEach((query, index) => {
        db.get(query, [userId], (err, row) => {
            if (err) {
                console.error('Ошибка получения статистики:', err);
                // Продолжаем обработку даже при ошибке
            } else {
                Object.assign(results, row);
            }
            
            completedQueries++;
            
            if (completedQueries === totalQueries) {
                // Убедимся, что все значения определены
                results.total = results.total || 0;
                results.completed = results.completed || 0;
                results.in_progress = results.in_progress || 0;
                results.overdue = results.overdue || 0;
                results.today = results.today || 0;
                results.high = results.high || 0;
                results.medium = results.medium || 0;
                results.low = results.low || 0;
                
                // Рассчитываем проценты
                results.completionRate = results.total > 0 
                    ? Math.round((results.completed / results.total) * 100) 
                    : 0;
                    
                res.json(results);
            }
        });
    });
});

module.exports = router;