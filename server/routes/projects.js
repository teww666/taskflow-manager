const express = require('express');
const { authenticate } = require('../middleware/auth');
const { db } = require('../config/database');
const router = express.Router();

// Получить все проекты пользователя
router.get('/', authenticate, (req, res) => {
    const userId = req.user.id;

    db.all(
        `SELECT p.*, 
                COUNT(t.id) as task_count,
                SUM(CASE WHEN t.status = 3 THEN 1 ELSE 0 END) as completed_count
         FROM projects p
         LEFT JOIN tasks t ON p.id = t.project_id AND t.user_id = p.user_id
         WHERE p.user_id = ?
         GROUP BY p.id
         ORDER BY p.created_at DESC`,
        [userId],
        (err, projects) => {
            if (err) {
                console.error('Ошибка получения проектов:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при получении проектов' 
                });
            }
            
            // Рассчитываем прогресс для каждого проекта
            const projectsWithProgress = projects.map(project => ({
                ...project,
                progress: project.task_count > 0 
                    ? Math.round((project.completed_count / project.task_count) * 100) 
                    : 0
            }));
            
            res.json(projectsWithProgress);
        }
    );
});

// Получить проект по ID
router.get('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    db.get(
        `SELECT p.*, 
                COUNT(t.id) as task_count,
                SUM(CASE WHEN t.status = 3 THEN 1 ELSE 0 END) as completed_count
         FROM projects p
         LEFT JOIN tasks t ON p.id = t.project_id AND t.user_id = p.user_id
         WHERE p.id = ? AND p.user_id = ?
         GROUP BY p.id`,
        [id, userId],
        (err, project) => {
            if (err) {
                console.error('Ошибка получения проекта:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при получении проекта' 
                });
            }
            
            if (!project) {
                return res.status(404).json({ 
                    error: 'Проект не найден' 
                });
            }
            
            // Рассчитываем прогресс
            project.progress = project.task_count > 0 
                ? Math.round((project.completed_count / project.task_count) * 100) 
                : 0;
            
            res.json(project);
        }
    );
});

// Создать новый проект
router.post('/', authenticate, (req, res) => {
    const userId = req.user.id;
    const { name, description, color } = req.body;

    if (!name || name.trim() === '') {
        return res.status(400).json({ 
            error: 'Название проекта обязательно' 
        });
    }

    db.run(
        'INSERT INTO projects (user_id, name, description, color) VALUES (?, ?, ?, ?)',
        [userId, name.trim(), description || null, color || '#3498db'],
        function(err) {
            if (err) {
                console.error('Ошибка создания проекта:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при создании проекта' 
                });
            }

            // Возвращаем созданный проект
            db.get(
                'SELECT * FROM projects WHERE id = ?',
                [this.lastID],
                (err, project) => {
                    if (err || !project) {
                        return res.status(500).json({ 
                            error: 'Ошибка при получении созданного проекта' 
                        });
                    }

                    res.status(201).json(project);
                }
            );
        }
    );
});

// Обновить проект
router.put('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const { name, description, color } = req.body;

    // Проверяем существование проекта
    db.get(
        'SELECT id FROM projects WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, project) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!project) {
                return res.status(404).json({ 
                    error: 'Проект не найден' 
                });
            }

            // Подготавливаем обновления
            const updates = [];
            const params = [];
            
            if (name !== undefined) {
                if (!name || name.trim() === '') {
                    return res.status(400).json({ 
                        error: 'Название проекта не может быть пустым' 
                    });
                }
                updates.push('name = ?');
                params.push(name.trim());
            }
            
            if (description !== undefined) {
                updates.push('description = ?');
                params.push(description || null);
            }
            
            if (color !== undefined) {
                updates.push('color = ?');
                params.push(color);
            }
            
            if (updates.length === 0) {
                return res.status(400).json({ 
                    error: 'Нет данных для обновления' 
                });
            }
            
            params.push(id);
            
            // Выполняем обновление
            db.run(
                `UPDATE projects SET ${updates.join(', ')} WHERE id = ?`,
                params,
                function(err) {
                    if (err) {
                        console.error('Ошибка обновления проекта:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при обновлении проекта' 
                        });
                    }
                    
                    // Получаем обновлённый проект
                    db.get(
                        'SELECT * FROM projects WHERE id = ?',
                        [id],
                        (err, updatedProject) => {
                            if (err || !updatedProject) {
                                return res.status(500).json({ 
                                    error: 'Ошибка при получении обновлённого проекта' 
                                });
                            }
                            
                            res.json(updatedProject);
                        }
                    );
                }
            );
        }
    );
});

// Удалить проект
router.delete('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    db.get(
        'SELECT id FROM projects WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, project) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!project) {
                return res.status(404).json({ 
                    error: 'Проект не найден' 
                });
            }
            
            // Удаляем проект (задачи удалятся каскадно из-за ON DELETE CASCADE)
            db.run(
                'DELETE FROM projects WHERE id = ?',
                [id],
                function(err) {
                    if (err) {
                        console.error('Ошибка удаления проекта:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при удалении проекта' 
                        });
                    }
                    
                    res.json({ 
                        message: 'Проект успешно удалён',
                        deletedId: id
                    });
                }
            );
        }
    );
});

// Получить задачи проекта
router.get('/:id/tasks', authenticate, (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    // Проверяем принадлежность проекта
    db.get(
        'SELECT id FROM projects WHERE id = ? AND user_id = ?',
        [id, userId],
        (err, project) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Ошибка базы данных' 
                });
            }
            
            if (!project) {
                return res.status(404).json({ 
                    error: 'Проект не найден' 
                });
            }
            
            // Получаем задачи проекта
            db.all(
                `SELECT t.*, 
                        c.name as category_name,
                        c.color as category_color
                 FROM tasks t
                 LEFT JOIN categories c ON t.category_id = c.id
                 WHERE t.project_id = ? AND t.user_id = ?
                 ORDER BY 
                     CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,
                     t.due_date ASC,
                     t.priority DESC`,
                [id, userId],
                (err, tasks) => {
                    if (err) {
                        console.error('Ошибка получения задач проекта:', err);
                        return res.status(500).json({ 
                            error: 'Ошибка при получении задач проекта' 
                        });
                    }
                    
                    res.json(tasks);
                }
            );
        }
    );
});

module.exports = router;