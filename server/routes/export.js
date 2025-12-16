const express = require('express');
const { authenticate } = require('../middleware/auth');
const { db } = require('../config/database');
const { createObjectCsvWriter } = require('csv-writer');
const fs = require('fs');
const path = require('path');
const router = express.Router();

// Экспорт задач в CSV
router.get('/csv', authenticate, (req, res) => {
    const userId = req.user.id;

    // Получаем все задачи пользователя
    db.all(
        `SELECT 
            t.id,
            t.title,
            t.description,
            t.priority,
            t.status,
            t.due_date,
            t.created_at,
            t.completed_at,
            p.name as project_name,
            c.name as category_name
         FROM tasks t
         LEFT JOIN projects p ON t.project_id = p.id
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.user_id = ?
         ORDER BY t.created_at DESC`,
        [userId],
        async (err, tasks) => {
            if (err) {
                console.error('Ошибка получения задач для экспорта:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при экспорте данных' 
                });
            }

            // Создаём папку exports, если её нет
            const exportsDir = path.join(__dirname, '..', '..', 'exports');
            if (!fs.existsSync(exportsDir)) {
                fs.mkdirSync(exportsDir, { recursive: true });
            }

            // Генерируем имя файла с timestamp
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `tasks_export_${timestamp}.csv`;
            const filepath = path.join(exportsDir, filename);

            // Настраиваем CSV writer
            const csvWriter = createObjectCsvWriter({
                path: filepath,
                header: [
                    { id: 'id', title: 'ID' },
                    { id: 'title', title: 'Название' },
                    { id: 'description', title: 'Описание' },
                    { id: 'priority', title: 'Приоритет' },
                    { id: 'status', title: 'Статус' },
                    { id: 'due_date', title: 'Срок выполнения' },
                    { id: 'created_at', title: 'Дата создания' },
                    { id: 'completed_at', title: 'Дата завершения' },
                    { id: 'project_name', title: 'Проект' },
                    { id: 'category_name', title: 'Категория' }
                ],
                encoding: 'utf8',
                fieldDelimiter: ','
            });

            try {
                // Преобразуем данные для CSV
                const csvData = tasks.map(task => ({
                    ...task,
                    priority: getPriorityText(task.priority),
                    status: getStatusText(task.status),
                    due_date: task.due_date ? formatDate(task.due_date) : '',
                    created_at: formatDate(task.created_at),
                    completed_at: task.completed_at ? formatDate(task.completed_at) : '',
                    project_name: task.project_name || '',
                    category_name: task.category_name || ''
                }));

                // Записываем в CSV
                await csvWriter.writeRecords(csvData);

                // Отправляем файл
                res.download(filepath, filename, (err) => {
                    if (err) {
                        console.error('Ошибка отправки файла:', err);
                    }
                    
                    // Удаляем файл после отправки (опционально)
                    // fs.unlinkSync(filepath);
                });
            } catch (error) {
                console.error('Ошибка создания CSV:', error);
                res.status(500).json({ 
                    error: 'Ошибка при создании CSV файла' 
                });
            }
        }
    );
});

// Экспорт задач в JSON
router.get('/json', authenticate, (req, res) => {
    const userId = req.user.id;

    db.all(
        `SELECT 
            t.*,
            p.name as project_name,
            p.color as project_color,
            c.name as category_name,
            c.color as category_color
         FROM tasks t
         LEFT JOIN projects p ON t.project_id = p.id
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.user_id = ?
         ORDER BY t.created_at DESC`,
        [userId],
        (err, tasks) => {
            if (err) {
                console.error('Ошибка получения задач для экспорта:', err);
                return res.status(500).json({ 
                    error: 'Ошибка при экспорте данных' 
                });
            }

            // Форматируем данные
            const exportData = {
                export_date: new Date().toISOString(),
                task_count: tasks.length,
                tasks: tasks.map(task => ({
                    ...task,
                    priority_text: getPriorityText(task.priority),
                    status_text: getStatusText(task.status)
                }))
            };

            // Устанавливаем заголовки для скачивания
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            res.setHeader('Content-Disposition', `attachment; filename=tasks_export_${timestamp}.json`);
            res.setHeader('Content-Type', 'application/json');
            
            res.json(exportData);
        }
    );
});

// Импорт задач из JSON
router.post('/import/json', authenticate, (req, res) => {
    const userId = req.user.id;
    const { tasks } = req.body;

    if (!tasks || !Array.isArray(tasks)) {
        return res.status(400).json({ 
            error: 'Неверный формат данных. Ожидается массив задач.' 
        });
    }

    let importedCount = 0;
    let errorCount = 0;
    const errors = [];

    // Импортируем задачи по одной
    const importNext = (index) => {
        if (index >= tasks.length) {
            // Все задачи обработаны
            res.json({
                message: 'Импорт завершён',
                imported: importedCount,
                failed: errorCount,
                errors: errors.length > 0 ? errors : undefined
            });
            return;
        }

        const taskData = tasks[index];
        
        // Валидация
        if (!taskData.title || taskData.title.trim() === '') {
            errors.push(`Задача ${index + 1}: отсутствует название`);
            errorCount++;
            importNext(index + 1);
            return;
        }

        // Подготавливаем данные для вставки
        const task = {
            user_id: userId,
            title: taskData.title.trim(),
            description: taskData.description || null,
            priority: taskData.priority || 1,
            status: taskData.status || 1,
            due_date: taskData.due_date || null
        };

        // Ищем или создаём проект
        if (taskData.project_name) {
            db.get(
                'SELECT id FROM projects WHERE name = ? AND user_id = ?',
                [taskData.project_name, userId],
                (err, project) => {
                    if (err) {
                        errors.push(`Задача "${taskData.title}": ошибка поиска проекта`);
                        errorCount++;
                        importNext(index + 1);
                        return;
                    }

                    if (project) {
                        task.project_id = project.id;
                        insertTask(task, index);
                    } else {
                        // Создаём новый проект
                        db.run(
                            'INSERT INTO projects (user_id, name, color) VALUES (?, ?, ?)',
                            [userId, taskData.project_name, taskData.project_color || '#3498db'],
                            function(err) {
                                if (err) {
                                    errors.push(`Задача "${taskData.title}": ошибка создания проекта`);
                                    errorCount++;
                                    importNext(index + 1);
                                    return;
                                }

                                task.project_id = this.lastID;
                                insertTask(task, index);
                            }
                        );
                    }
                }
            );
        } else {
            insertTask(task, index);
        }
    };

    // Функция для вставки задачи
    const insertTask = (task, index) => {
        db.run(
            `INSERT INTO tasks (
                user_id, project_id, title, description, 
                priority, status, due_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                task.user_id, task.project_id || null, 
                task.title, task.description,
                task.priority, task.status, task.due_date
            ],
            function(err) {
                if (err) {
                    errors.push(`Задача "${taskData.title}": ошибка сохранения`);
                    errorCount++;
                } else {
                    importedCount++;
                }
                
                importNext(index + 1);
            }
        );
    };

    // Начинаем импорт
    importNext(0);
});

// Вспомогательные функции
function getPriorityText(priority) {
    const priorities = {
        1: 'Низкий',
        2: 'Средний',
        3: 'Высокий'
    };
    return priorities[priority] || 'Неизвестно';
}

function getStatusText(status) {
    const statuses = {
        1: 'К выполнению',
        2: 'В процессе',
        3: 'Выполнено',
        4: 'Отложено'
    };
    return statuses[status] || 'Неизвестно';
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU');
}

module.exports = router;