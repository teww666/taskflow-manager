const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'taskmanager.db');

// Создаём подключение к базе данных
const db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
    if (err) {
        console.error('❌ Ошибка подключения к базе данных:', err.message);
    } else {
        console.log('✅ Подключение к SQLite базе данных установлено');
        // Включаем поддержку внешних ключей
        db.run('PRAGMA foreign_keys = ON');
    }
});

// Функция для инициализации базы данных
async function initDatabase() {
    return new Promise((resolve, reject) => {
        console.log('🔄 Начало инициализации базы данных...');

        // Создаём папку для данных, если её нет
        const dataDir = path.join(__dirname, '..', 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        // Создаём таблицы последовательно
        createTables()
            .then(() => createDemoUser())
            .then(() => {
                console.log('✅ База данных инициализирована успешно');
                resolve();
            })
            .catch(err => {
                console.error('❌ Ошибка инициализации базы данных:', err);
                reject(err);
            });
    });
}

// Создание всех таблиц
function createTables() {
    return new Promise((resolve, reject) => {
        const tables = [
            // Таблица пользователей
            `CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                username TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,

            // Таблица проектов
            `CREATE TABLE IF NOT EXISTS projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                color TEXT DEFAULT '#3498db',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )`,

            // Таблица категорий/меток
            `CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                color TEXT DEFAULT '#95a5a6',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )`,

            // Таблица задач
            `CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                project_id INTEGER,
                category_id INTEGER,
                title TEXT NOT NULL,
                description TEXT,
                priority INTEGER DEFAULT 1, -- 1: низкий, 2: средний, 3: высокий
                status INTEGER DEFAULT 1, -- 1: к выполнению, 2: в процессе, 3: выполнено, 4: отложено
                due_date DATETIME,
                completed_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
                FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE SET NULL,
                FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
            )`,

            // Таблица напоминаний
            `CREATE TABLE IF NOT EXISTS reminders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                reminder_time DATETIME NOT NULL,
                type TEXT DEFAULT 'in_app', -- 'in_app', 'email'
                repeat_type TEXT DEFAULT 'none', -- 'none', 'daily', 'weekly', 'monthly'
                is_sent BOOLEAN DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )`
        ];

        let tablesCreated = 0;

        tables.forEach((sql, index) => {
            db.run(sql, (err) => {
                if (err) {
                    console.error(`❌ Ошибка создания таблицы ${index + 1}:`, err.message);
                    reject(err);
                } else {
                    tablesCreated++;
                    console.log(`✅ Таблица ${index + 1} создана/проверена`);
                    
                    if (tablesCreated === tables.length) {
                        resolve();
                    }
                }
            });
        });
    });
}

// Создание демо-пользователя
async function createDemoUser() {
    return new Promise((resolve, reject) => {
        const demoEmail = 'demo@example.com';
        const demoPassword = 'demo123';
        const demoUsername = 'Демо Пользователь';

        // Проверяем, существует ли уже демо-пользователь
        db.get('SELECT id FROM users WHERE email = ?', [demoEmail], async (err, row) => {
            if (err) {
                console.error('❌ Ошибка проверки демо-пользователя:', err);
                reject(err);
                return;
            }

            if (!row) {
                try {
                    // Хешируем пароль
                    const saltRounds = 10;
                    const passwordHash = await bcrypt.hash(demoPassword, saltRounds);

                    // Создаём демо-пользователя
                    db.run(
                        'INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)',
                        [demoEmail, demoUsername, passwordHash],
                        function(err) {
                            if (err) {
                                console.error('❌ Ошибка создания демо-пользователя:', err);
                                reject(err);
                                return;
                            }
                            
                            const userId = this.lastID;
                            console.log(`✅ Демо-пользователь создан (ID: ${userId})`);
                            
                            // Создаём демо-данные
                            createDemoData(userId)
                                .then(() => resolve())
                                .catch(err => {
                                    console.error('❌ Ошибка создания демо-данных:', err);
                                    // Не отклоняем промис, так как пользователь создан успешно
                                    resolve();
                                });
                        }
                    );
                } catch (hashError) {
                    console.error('❌ Ошибка хеширования пароля:', hashError);
                    reject(hashError);
                }
            } else {
                console.log('✅ Демо-пользователь уже существует');
                resolve();
            }
        });
    });
}

// Создание демо-данных
function createDemoData(userId) {
    return new Promise((resolve, reject) => {
        // Сначала создаём проекты
        const demoProjects = [
            ['Работа', 'Рабочие задачи и проекты', '#e74c3c'],
            ['Учеба', 'Учебные задания и курсы', '#3498db'],
            ['Личное', 'Личные дела и хобби', '#2ecc71'],
            ['Здоровье', 'Спорт и здоровый образ жизни', '#9b59b6']
        ];

        const projectIds = {};
        let projectsCreated = 0;

        demoProjects.forEach(([name, description, color]) => {
            db.run(
                'INSERT INTO projects (user_id, name, description, color) VALUES (?, ?, ?, ?)',
                [userId, name, description, color],
                function(err) {
                    if (err) {
                        console.error(`❌ Ошибка создания проекта "${name}":`, err);
                    } else {
                        projectIds[name] = this.lastID;
                        console.log(`✅ Проект "${name}" создан (ID: ${this.lastID})`);
                    }
                    
                    projectsCreated++;
                    
                    if (projectsCreated === demoProjects.length) {
                        // После создания проектов создаём категории
                        createDemoCategories(userId, projectIds)
                            .then(categoryIds => createDemoTasks(userId, projectIds, categoryIds))
                            .then(() => {
                                console.log('✅ Все демо-данные созданы');
                                resolve();
                            })
                            .catch(err => {
                                console.error('❌ Ошибка создания демо-данных:', err);
                                reject(err);
                            });
                    }
                }
            );
        });
    });
}

// Создание демо-категорий
function createDemoCategories(userId, projectIds) {
    return new Promise((resolve, reject) => {
        const demoCategories = [
            ['Срочно', '#e74c3c'],
            ['Важно', '#f39c12'],
            ['Запланировано', '#3498db'],
            ['Идеи', '#9b59b6']
        ];

        const categoryIds = {};
        let categoriesCreated = 0;

        demoCategories.forEach(([name, color]) => {
            db.run(
                'INSERT INTO categories (user_id, name, color) VALUES (?, ?, ?)',
                [userId, name, color],
                function(err) {
                    if (err) {
                        console.error(`❌ Ошибка создания категории "${name}":`, err);
                    } else {
                        categoryIds[name] = this.lastID;
                        console.log(`✅ Категория "${name}" создана (ID: ${this.lastID})`);
                    }
                    
                    categoriesCreated++;
                    
                    if (categoriesCreated === demoCategories.length) {
                        resolve(categoryIds);
                    }
                }
            );
        });
    });
}

// Создание демо-задач
function createDemoTasks(userId, projectIds, categoryIds) {
    return new Promise((resolve, reject) => {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        
        const nextWeek = new Date(now);
        nextWeek.setDate(nextWeek.getDate() + 7);

        const demoTasks = [
            {
                title: 'Подготовить отчет по проекту',
                description: 'Собрать все данные и подготовить итоговый отчет',
                project_id: projectIds['Работа'],
                category_id: categoryIds['Срочно'],
                priority: 3,
                status: 2,
                due_date: tomorrow.toISOString()
            },
            {
                title: 'Купить продукты',
                description: 'Молоко, хлеб, яйца, фрукты',
                project_id: projectIds['Личное'],
                category_id: categoryIds['Важно'],
                priority: 2,
                status: 1,
                due_date: now.toISOString()
            },
            {
                title: 'Сделать упражнения по программированию',
                description: 'Задания 5-10 из учебника',
                project_id: projectIds['Учеба'],
                category_id: categoryIds['Запланировано'],
                priority: 2,
                status: 1,
                due_date: nextWeek.toISOString()
            },
            {
                title: 'Записаться на прием к врачу',
                description: 'Позвонить в поликлинику и записаться',
                project_id: projectIds['Здоровье'],
                category_id: categoryIds['Срочно'],
                priority: 3,
                status: 1,
                due_date: tomorrow.toISOString()
            },
            {
                title: 'Прочитать новую книгу',
                description: 'Глава 1-3',
                project_id: projectIds['Личное'],
                category_id: null,
                priority: 1,
                status: 1,
                due_date: nextWeek.toISOString()
            }
        ];

        let tasksCreated = 0;
        
        demoTasks.forEach((task, index) => {
            db.run(
                `INSERT INTO tasks (
                    user_id, project_id, category_id, title, description, 
                    priority, status, due_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    userId, 
                    task.project_id || null, 
                    task.category_id || null, 
                    task.title, 
                    task.description,
                    task.priority, 
                    task.status, 
                    task.due_date
                ],
                function(err) {
                    if (err) {
                        console.error(`❌ Ошибка создания задачи "${task.title}":`, err);
                    } else {
                        console.log(`✅ Задача "${task.title}" создана (ID: ${this.lastID})`);
                    }
                    
                    tasksCreated++;
                    
                    if (tasksCreated === demoTasks.length) {
                        console.log('✅ Все демо-задачи созданы');
                        resolve();
                    }
                }
            );
        });
    });
}

// Проверка существования таблицы
function tableExists(tableName) {
    return new Promise((resolve, reject) => {
        db.get(
            "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
            [tableName],
            (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(!!row);
                }
            }
        );
    });
}

// Получение всех таблиц
function getAllTables() {
    return new Promise((resolve, reject) => {
        db.all(
            "SELECT name FROM sqlite_master WHERE type='table'",
            (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows.map(row => row.name));
                }
            }
        );
    });
}

// Экспортируем функции и подключение к БД
module.exports = {
    db,
    initDatabase,
    getDatabase: () => db,
    tableExists,
    getAllTables
};