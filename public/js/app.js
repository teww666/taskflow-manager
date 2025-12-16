// Основной файл приложения
document.addEventListener('DOMContentLoaded', function() {
    // Инициализация менеджеров
    const notificationManager = new NotificationManager();
    const modalManager = new ModalManager();
    const taskRenderer = new TaskRenderer();
    const calendarRenderer = new CalendarRenderer();
    
    // Текущее состояние приложения
    let currentUser = null;
    let currentView = 'dashboard';
    let currentFilter = 'all';
    let tasks = [];
    let projects = [];
    let reminders = [];
    let categories = [];
    
    // Элементы DOM
    const authContainer = document.getElementById('auth-container');
    const appContainer = document.getElementById('app-container');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const logoutLink = document.getElementById('logout-link');
    const userName = document.getElementById('user-name');
    const userEmail = document.getElementById('user-email');
    const quickTaskInput = document.getElementById('quick-task-input');
    const quickAddBtn = document.getElementById('quick-add-btn');
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const sidebar = document.getElementById('sidebar');
    const navItems = document.querySelectorAll('.nav-item');
    const filterItems = document.querySelectorAll('.filter-item');
    const filterBtns = document.querySelectorAll('.filter-btn');
    
    // Инициализация
    init();
    
    async function init() {
        checkSession();
        setupEventListeners();
        setupModals();
        loadInitialData();
    }
    
    // Проверка сессии
    async function checkSession() {
        try {
            const response = await fetch('/api/auth/session');
            const data = await response.json();
            
            if (data.authenticated) {
                currentUser = data.user;
                showApp();
                updateUserInfo();
                loadDashboardData();
            } else {
                showAuth();
            }
        } catch (error) {
            console.error('Ошибка проверки сессии:', error);
            showAuth();
        }
    }
    
    // Показать экран авторизации
    function showAuth() {
        authContainer.style.display = 'flex';
        appContainer.style.display = 'none';
    }
    
    // Показать основное приложение
    function showApp() {
        authContainer.style.display = 'none';
        appContainer.style.display = 'block';
    }
    
    // Обновить информацию о пользователе
    function updateUserInfo() {
        if (currentUser) {
            userName.textContent = currentUser.username;
            userEmail.textContent = currentUser.email;
        }
    }
    
    // Настройка обработчиков событий
    // Настройка обработчиков событий
function setupEventListeners() {
    // Переключение форм авторизации
    document.getElementById('show-register').addEventListener('click', function(e) {
        e.preventDefault();
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    });
    
    document.getElementById('show-login').addEventListener('click', function(e) {
        e.preventDefault();
        registerForm.style.display = 'none';
        loginForm.style.display = 'block';
    });
    
    // Вход
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                currentUser = data.user;
                showApp();
                updateUserInfo();
                loadDashboardData();
                notificationManager.show('Вход выполнен успешно', 'success');
            } else {
                notificationManager.show(data.error || 'Ошибка входа', 'error');
            }
        } catch (error) {
            notificationManager.show('Ошибка подключения к серверу', 'error');
        }
    });
    
    // Регистрация
    registerForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const username = document.getElementById('register-username').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        const confirm = document.getElementById('register-confirm').value;
        
        if (password !== confirm) {
            notificationManager.show('Пароли не совпадают', 'error');
            return;
        }
        
        if (password.length < 6) {
            notificationManager.show('Пароль должен содержать минимум 6 символов', 'error');
            return;
        }
        
        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                currentUser = data.user;
                showApp();
                updateUserInfo();
                loadDashboardData();
                notificationManager.show('Регистрация выполнена успешно', 'success');
            } else {
                notificationManager.show(data.error || 'Ошибка регистрации', 'error');
            }
        } catch (error) {
            notificationManager.show('Ошибка подключения к серверу', 'error');
        }
    });
    
    // Выход
    document.getElementById('logout-link').addEventListener('click', async function(e) {
        e.preventDefault();
        
        try {
            const response = await fetch('/api/auth/logout', {
                method: 'POST'
            });
            
            if (response.ok) {
                currentUser = null;
                showAuth();
                notificationManager.show('Выход выполнен успешно', 'info');
            }
        } catch (error) {
            notificationManager.show('Ошибка выхода', 'error');
        }
    });
    
    // Переключение боковой панели
    sidebarToggle.addEventListener('click', function() {
        sidebar.classList.toggle('collapsed');
    });
    
    // Навигация
    navItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Обновляем активный элемент
            navItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            
            // Переключаем вид
            const view = this.dataset.view;
            switchView(view);
        });
    });
    
    // Фильтры
    filterItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            filterItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            
            currentFilter = this.dataset.filter;
            filterTasks();
        });
    });
    
    filterBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            filterBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            currentFilter = this.dataset.filter;
            filterTasks();
        });
    });
    
    // Быстрое добавление задачи
    quickTaskInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            addQuickTask();
        }
    });
    
    quickAddBtn.addEventListener('click', addQuickTask);
    
    // Поиск
    const searchInput = document.getElementById('search-input');
    let searchTimeout;
    searchInput.addEventListener('input', function() {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            filterTasks();
        }, 300);
    });
    
    setupDropdownMenu();
}

function setupDropdownMenu() {
    const userMenu = document.getElementById('user-menu');
    const dropdownToggle = document.getElementById('dropdown-toggle');
    const dropdownMenu = document.getElementById('dropdown-menu');
    const logoutLink = document.getElementById('logout-link');
    
    let isDropdownOpen = false;
    let closeTimeout;
    
    // Открытие/закрытие по клику на кнопку или аватар
    function toggleDropdown() {
        isDropdownOpen = !isDropdownOpen;
        if (isDropdownOpen) {
            dropdownMenu.classList.add('show');
        } else {
            dropdownMenu.classList.remove('show');
        }
    }
    
    // Открытие меню
    function openDropdown() {
        clearTimeout(closeTimeout);
        isDropdownOpen = true;
        dropdownMenu.classList.add('show');
    }
    
    // Закрытие меню с задержкой
    function closeDropdown() {
        closeTimeout = setTimeout(() => {
            isDropdownOpen = false;
            dropdownMenu.classList.remove('show');
        }, 200);
    }
    
    // События для открытия
    userMenu.addEventListener('click', function(e) {
        if (e.target.closest('#user-avatar') || e.target.closest('#dropdown-toggle')) {
            toggleDropdown();
            e.stopPropagation();
        }
    });
    
    // Обработчик для ссылок в меню
    dropdownMenu.addEventListener('click', function(e) {
        if (e.target.tagName === 'A') {
            // Закрываем меню при клике на любую ссылку
            closeDropdown();
        }
    });
    
    // События для меню (чтобы не закрывалось при наведении на него)
    dropdownMenu.addEventListener('mouseenter', function() {
        clearTimeout(closeTimeout);
    });
    
    dropdownMenu.addEventListener('mouseleave', function() {
        closeDropdown();
    });
    
    // Закрытие при клике вне меню
    document.addEventListener('click', function(e) {
        if (!userMenu.contains(e.target) && isDropdownOpen) {
            closeDropdown();
        }
    });
    
    // Закрытие по Escape
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && isDropdownOpen) {
            closeDropdown();
        }
    });
    
    // Выход из системы
    logoutLink.addEventListener('click', async function(e) {
        e.preventDefault();
        
        try {
            const response = await fetch('/api/auth/logout', {
                method: 'POST'
            });
            
            if (response.ok) {
                currentUser = null;
                showAuth();
                notificationManager.show('Выход выполнен успешно', 'info');
            }
        } catch (error) {
            notificationManager.show('Ошибка выхода', 'error');
        }
    });
}
    
    // Настройка модальных окон
    function setupModals() {
        // Модальное окно задачи
        const taskModal = document.getElementById('task-modal');
        const taskForm = document.getElementById('task-form');
        const deleteTaskBtn = document.getElementById('delete-task-btn');
        const addReminderCheckbox = document.getElementById('task-add-reminder');
        const reminderFields = document.getElementById('reminder-fields');
        
        // Открытие модального окна для новой задачи
        document.getElementById('add-task-btn')?.addEventListener('click', () => {
            openTaskModal();
        });
        
        document.getElementById('new-task-btn')?.addEventListener('click', () => {
            openTaskModal();
        });
        
        // Открытие модального окна для редактирования задачи
        document.addEventListener('click', function(e) {
            if (e.target.closest('.btn-edit-task')) {
                const taskId = e.target.closest('.btn-edit-task').dataset.taskId;
                openTaskModal(taskId);
            }
            
            if (e.target.closest('.btn-complete-task')) {
                const taskId = e.target.closest('.btn-complete-task').dataset.taskId;
                toggleTaskComplete(taskId);
            }
            
            if (e.target.closest('.btn-delete-task')) {
                const taskId = e.target.closest('.btn-delete-task').dataset.taskId;
                deleteTask(taskId);
            }
        });
        
        // Переключение полей напоминания
        addReminderCheckbox.addEventListener('change', function() {
            reminderFields.style.display = this.checked ? 'block' : 'none';
        });
        
        // Сохранение задачи
        taskForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const taskId = document.getElementById('task-id').value;
            const taskData = {
                title: document.getElementById('task-title').value,
                description: document.getElementById('task-description').value,
                project_id: document.getElementById('task-project').value || null,
                category_id: document.getElementById('task-category').value || null,
                priority: parseInt(document.getElementById('task-priority').value),
                status: parseInt(document.getElementById('task-status').value),
                due_date: document.getElementById('task-due-date').value || null
            };
            
            try {
                let response;
                
                if (taskId) {
                    // Обновление существующей задачи
                    response = await fetch(`/api/tasks/${taskId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(taskData)
                    });
                } else {
                    // Создание новой задачи
                    response = await fetch('/api/tasks', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(taskData)
                    });
                }
                
                const data = await response.json();
                
                if (response.ok) {
                    modalManager.close('task-modal');
                    notificationManager.show(
                        taskId ? 'Задача обновлена' : 'Задача создана',
                        'success'
                    );
                    
                    // Обновляем данные
                    await loadTasks();
                    await loadDashboardData();
                    
                    // Создаем напоминание, если нужно
                    if (addReminderCheckbox.checked && !taskId) {
                        const reminderData = {
                            task_id: data.id,
                            reminder_time: document.getElementById('reminder-time').value,
                            type: document.getElementById('reminder-type').value
                        };
                        
                        await createReminder(reminderData);
                    }
                } else {
                    notificationManager.show(data.error || 'Ошибка сохранения задачи', 'error');
                }
            } catch (error) {
                notificationManager.show('Ошибка подключения к серверу', 'error');
            }
        });
        
        // Удаление задачи
        deleteTaskBtn.addEventListener('click', async function() {
            const taskId = document.getElementById('task-id').value;
            
            if (confirm('Вы уверены, что хотите удалить эту задачу?')) {
                try {
                    const response = await fetch(`/api/tasks/${taskId}`, {
                        method: 'DELETE'
                    });
                    
                    if (response.ok) {
                        modalManager.close('task-modal');
                        notificationManager.show('Задача удалена', 'success');
                        await loadTasks();
                        await loadDashboardData();
                    }
                } catch (error) {
                    notificationManager.show('Ошибка удаления задачи', 'error');
                }
            }
        });
        
        // Модальное окно проекта
        const projectModal = document.getElementById('project-modal');
        const projectForm = document.getElementById('project-form');
        const deleteProjectBtn = document.getElementById('delete-project-btn');
        
        // Открытие модального окна проекта
        document.getElementById('add-project-btn')?.addEventListener('click', () => {
            openProjectModal();
        });
        
        document.getElementById('new-project-btn')?.addEventListener('click', () => {
            openProjectModal();
        });
        
        // Сохранение проекта
        projectForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const projectId = document.getElementById('project-id').value;
            const projectData = {
                name: document.getElementById('project-name').value,
                description: document.getElementById('project-description').value,
                color: document.getElementById('project-color').value
            };
            
            try {
                let response;
                
                if (projectId) {
                    response = await fetch(`/api/projects/${projectId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(projectData)
                    });
                } else {
                    response = await fetch('/api/projects', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(projectData)
                    });
                }
                
                if (response.ok) {
                    modalManager.close('project-modal');
                    notificationManager.show(
                        projectId ? 'Проект обновлен' : 'Проект создан',
                        'success'
                    );
                    await loadProjects();
                    await loadDashboardData();
                } else {
                    const data = await response.json();
                    notificationManager.show(data.error || 'Ошибка сохранения проекта', 'error');
                }
            } catch (error) {
                notificationManager.show('Ошибка подключения к серверу', 'error');
            }
        });
        
        // Удаление проекта
        deleteProjectBtn.addEventListener('click', async function() {
            const projectId = document.getElementById('project-id').value;
            
            if (confirm('Вы уверены, что хотите удалить этот проект? Все задачи в нем также будут удалены.')) {
                try {
                    const response = await fetch(`/api/projects/${projectId}`, {
                        method: 'DELETE'
                    });
                    
                    if (response.ok) {
                        modalManager.close('project-modal');
                        notificationManager.show('Проект удален', 'success');
                        await loadProjects();
                        await loadTasks();
                        await loadDashboardData();
                    }
                } catch (error) {
                    notificationManager.show('Ошибка удаления проекта', 'error');
                }
            }
        });
        
        // Выбор цвета проекта
        document.querySelectorAll('.color-option').forEach(option => {
            option.addEventListener('click', function() {
                const color = this.dataset.color;
                document.getElementById('project-color').value = color;
                
                document.querySelectorAll('.color-option').forEach(opt => {
                    opt.classList.remove('active');
                });
                this.classList.add('active');
            });
        });
        
        // Модальное окно экспорта
        const exportModal = document.getElementById('export-modal');
        
        document.getElementById('export-link')?.addEventListener('click', function(e) {
            e.preventDefault();
            modalManager.open('export-modal');
        });
        
        document.querySelectorAll('.export-option').forEach(option => {
            option.addEventListener('click', function() {
                const format = this.dataset.format;
                exportData(format);
            });
        });
        
        // Импорт данных
        document.getElementById('import-btn')?.addEventListener('click', async function() {
            const fileInput = document.getElementById('import-file');
            const file = fileInput.files[0];
            
            if (!file) {
                notificationManager.show('Выберите файл для импорта', 'warning');
                return;
            }
            
            try {
                const text = await file.text();
                const data = JSON.parse(text);
                
                if (!data.tasks || !Array.isArray(data.tasks)) {
                    notificationManager.show('Неверный формат файла', 'error');
                    return;
                }
                
                const response = await fetch('/api/export/import/json', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ tasks: data.tasks })
                });
                
                const result = await response.json();
                
                if (response.ok) {
                    notificationManager.show(
                        `Импорт завершен. Успешно: ${result.imported}, Ошибок: ${result.failed}`,
                        'success'
                    );
                    await loadTasks();
                    await loadDashboardData();
                } else {
                    notificationManager.show(result.error || 'Ошибка импорта', 'error');
                }
            } catch (error) {
                notificationManager.show('Ошибка чтения файла', 'error');
            }
        });
    }
    
    // Переключение между видами
    function switchView(view) {
        // Скрыть все виды
        document.querySelectorAll('.view-content').forEach(v => {
            v.classList.remove('active');
        });
        
        // Показать выбранный вид
        document.getElementById(`${view}-view`).classList.add('active');
        currentView = view;
        
        // Загрузить данные для вида
        switch (view) {
            case 'dashboard':
                loadDashboardData();
                break;
            case 'tasks':
                loadTasks();
                break;
            case 'projects':
                loadProjects();
                break;
            case 'calendar':
                renderCalendar();
                break;
            case 'reminders':
                loadReminders();
                break;
        }
    }
    
    // Загрузка начальных данных
    async function loadInitialData() {
        if (!currentUser) return;
        
        await Promise.all([
            loadTasks(),
            loadProjects(),
            loadCategories(),
            loadReminders()
        ]);
    }
    
    // Загрузка задач
    async function loadTasks() {
        try {
            const response = await fetch('/api/tasks');
            tasks = await response.json();
            
            if (currentView === 'tasks') {
                renderTasks();
            }
        } catch (error) {
            console.error('Ошибка загрузки задач:', error);
        }
    }
    
    // Отображение задач
    function renderTasks() {
        const container = document.getElementById('tasks-container');
        
        if (tasks.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-tasks"></i>
                    <h3>Нет задач</h3>
                    <p>Создайте свою первую задачу</p>
                    <button class="btn btn-primary" id="add-task-btn-empty">Добавить задачу</button>
                </div>
            `;
            
            document.getElementById('add-task-btn-empty')?.addEventListener('click', () => {
                openTaskModal();
            });
            return;
        }
        
        let filteredTasks = [...tasks];
        
        // Применяем фильтры
        if (currentFilter === 'today') {
            const today = new Date().toDateString();
            filteredTasks = filteredTasks.filter(task => {
                if (!task.due_date) return false;
                return new Date(task.due_date).toDateString() === today;
            });
        } else if (currentFilter === 'important') {
            filteredTasks = filteredTasks.filter(task => task.priority === 3);
        } else if (currentFilter === 'overdue') {
            const now = new Date();
            filteredTasks = filteredTasks.filter(task => {
                if (!task.due_date || task.status === 3) return false;
                return new Date(task.due_date) < now;
            });
        } else if (currentFilter === 'completed') {
            filteredTasks = filteredTasks.filter(task => task.status === 3);
        }
        
        // Применяем поиск
        const searchTerm = document.getElementById('search-input')?.value.toLowerCase();
        if (searchTerm) {
            filteredTasks = filteredTasks.filter(task => 
                task.title.toLowerCase().includes(searchTerm) ||
                (task.description && task.description.toLowerCase().includes(searchTerm))
            );
        }
        
        // Рендерим задачи
        container.innerHTML = filteredTasks.map(task => 
            taskRenderer.renderTaskCard(task)
        ).join('');
    }
    
    // Фильтрация задач
    function filterTasks() {
        if (currentView === 'tasks') {
            renderTasks();
        }
    }
    
    // Загрузка проектов
    async function loadProjects() {
        try {
            const response = await fetch('/api/projects');
            projects = await response.json();
            
            if (currentView === 'projects') {
                renderProjects();
            }
        } catch (error) {
            console.error('Ошибка загрузки проектов:', error);
        }
    }
    
    // Отображение проектов
    function renderProjects() {
        const container = document.getElementById('projects-container');
        
        if (projects.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-folder"></i>
                    <h3>Нет проектов</h3>
                    <p>Создайте свой первый проект</p>
                    <button class="btn btn-primary" id="add-project-btn-empty">Создать проект</button>
                </div>
            `;
            
            document.getElementById('add-project-btn-empty')?.addEventListener('click', () => {
                openProjectModal();
            });
            return;
        }
        
        container.innerHTML = projects.map(project => `
            <div class="project-card" style="--project-color: ${project.color}" data-project-id="${project.id}">
                <div class="project-card-header">
                    <h3 class="project-card-name">${project.name}</h3>
                    ${project.description ? `
                        <p class="project-card-description">${project.description}</p>
                    ` : ''}
                </div>
                
                <div class="project-card-stats">
                    <div class="project-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${project.progress}%"></div>
                        </div>
                        <span class="progress-text">${project.progress}%</span>
                    </div>
                    <div class="project-stats">
                        <span class="stat">
                            <i class="fas fa-tasks"></i> ${project.task_count || 0}
                        </span>
                    </div>
                </div>
                
                <div class="project-card-actions">
                    <button class="btn btn-secondary btn-view-project" data-project-id="${project.id}">
                        <i class="fas fa-eye"></i> Просмотр
                    </button>
                    <button class="btn btn-primary btn-edit-project" data-project-id="${project.id}">
                        <i class="fas fa-edit"></i> Редактировать
                    </button>
                </div>
            </div>
        `).join('');
        
        // Обработчики для кнопок проектов
        container.addEventListener('click', function(e) {
            const viewBtn = e.target.closest('.btn-view-project');
            const editBtn = e.target.closest('.btn-edit-project');
            
            if (viewBtn) {
                const projectId = viewBtn.dataset.projectId;
                viewProjectTasks(projectId);
            } else if (editBtn) {
                const projectId = editBtn.dataset.projectId;
                openProjectModal(projectId);
            }
        });
    }
    
    // Просмотр задач проекта
    function viewProjectTasks(projectId) {
        const project = projects.find(p => p.id == projectId);
        if (!project) return;
        
        // Переключаемся на вид задач
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        document.querySelector('.nav-item[data-view="tasks"]').classList.add('active');
        switchView('tasks');
        
        // Устанавливаем фильтр по проекту
        currentFilter = 'all';
        filterBtns.forEach(btn => btn.classList.remove('active'));
        
        // Фильтруем задачи по проекту
        const filteredTasks = tasks.filter(task => task.project_id == projectId);
        renderFilteredTasks(filteredTasks, `Задачи проекта: ${project.name}`);
    }
    
    // Отображение отфильтрованных задач
    function renderFilteredTasks(filteredTasks, title = '') {
        const container = document.getElementById('tasks-container');
        
        if (filteredTasks.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-tasks"></i>
                    <h3>${title}</h3>
                    <p>В этом проекте пока нет задач</p>
                    <button class="btn btn-primary" onclick="openTaskModal()">Добавить задачу</button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = `
            <div class="filter-header">
                <h3>${title}</h3>
                <button class="btn btn-secondary" onclick="loadTasks()">Показать все задачи</button>
            </div>
            ${filteredTasks.map(task => taskRenderer.renderTaskCard(task)).join('')}
        `;
    }
    
    // Загрузка категорий
    async function loadCategories() {
        // В этой версии категории загружаются вместе с задачами
        // Можно расширить в будущем для отдельного управления категориями
    }
    
    // Загрузка напоминаний
    async function loadReminders() {
        try {
            const response = await fetch('/api/reminders/upcoming?period=week');
            reminders = await response.json();
            
            if (currentView === 'reminders') {
                renderReminders();
            }
        } catch (error) {
            console.error('Ошибка загрузки напоминаний:', error);
        }
    }
    
    // Отображение напоминаний
    function renderReminders() {
        const container = document.getElementById('reminders-container');
        
        if (reminders.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-bell"></i>
                    <h3>Нет напоминаний</h3>
                    <p>Добавьте напоминания к своим задачам</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = reminders.map(reminder => `
            <div class="reminder-card" data-reminder-id="${reminder.id}">
                <div class="reminder-header">
                    <h4 class="reminder-title">${reminder.task_title}</h4>
                    <span class="reminder-time">
                        <i class="fas fa-clock"></i>
                        ${DateUtils.formatDate(reminder.reminder_time, 'full')}
                    </span>
                </div>
                ${reminder.task_description ? `
                    <p class="reminder-task">${reminder.task_description}</p>
                ` : ''}
                <div class="reminder-footer">
                    <span class="reminder-type">
                        <i class="fas fa-${reminder.type === 'email' ? 'envelope' : 'bell'}"></i>
                        ${reminder.type === 'email' ? 'Email' : 'In-app'}
                    </span>
                    <div class="reminder-actions">
                        <button class="btn btn-secondary btn-snooze-reminder" data-reminder-id="${reminder.id}">
                            <i class="fas fa-clock"></i> Отложить
                        </button>
                        <button class="btn btn-danger btn-dismiss-reminder" data-reminder-id="${reminder.id}">
                            <i class="fas fa-times"></i> Отклонить
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
    }
    
    // Загрузка данных для дашборда
    async function loadDashboardData() {
        try {
            const [tasksResponse, projectsResponse, statsResponse, remindersResponse] = await Promise.all([
                fetch('/api/tasks'),
                fetch('/api/projects'),
                fetch('/api/tasks/stats/overview'),
                fetch('/api/reminders/upcoming?period=today')
            ]);
            
            tasks = await tasksResponse.json();
            projects = await projectsResponse.json();
            const stats = await statsResponse.json();
            const todayReminders = await remindersResponse.json();
            
            // Обновляем статистику
            updateStats(stats);
            
            // Обновляем предстоящие задачи
            updateUpcomingTasks();
            
            // Обновляем активные проекты
            updateActiveProjects();
            
            // Обновляем ближайшие напоминания
            updateUpcomingReminders(todayReminders);
            
            // Обновляем мини-календарь
            updateMiniCalendar();
        } catch (error) {
            console.error('Ошибка загрузки данных дашборда:', error);
        }
    }
    
    // Обновление статистики
    function updateStats(stats) {
        document.getElementById('total-tasks').textContent = stats.total || 0;
        document.getElementById('completed-tasks').textContent = stats.completed || 0;
        document.getElementById('completion-rate').textContent = `${stats.completionRate || 0}%`;
        document.getElementById('high-priority-count').textContent = stats.high || 0;
        document.getElementById('today-tasks-count').textContent = stats.today || 0;
        document.getElementById('overdue-tasks-count').textContent = stats.overdue || 0;
        document.getElementById('in-progress-count').textContent = stats.in_progress || 0;
    }
    
    // Обновление предстоящих задач
    function updateUpcomingTasks() {
        const container = document.getElementById('upcoming-tasks');
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        
        const upcomingTasks = tasks
            .filter(task => task.status !== 3) // Не выполненные
            .filter(task => {
                if (!task.due_date) return false;
                const dueDate = new Date(task.due_date);
                return dueDate >= today && dueDate <= tomorrow;
            })
            .slice(0, 5); // Ограничиваем 5 задачами
        
        if (upcomingTasks.length === 0) {
            container.innerHTML = '<p class="empty-text">Нет предстоящих задач</p>';
            return;
        }
        
        container.innerHTML = upcomingTasks.map(task => 
            taskRenderer.renderTask(task, { compact: true })
        ).join('');
    }
    
    // Обновление активных проектов
    function updateActiveProjects() {
        const container = document.getElementById('active-projects');
        const activeProjects = projects
            .filter(project => project.task_count > 0)
            .slice(0, 3); // Ограничиваем 3 проектами
        
        if (activeProjects.length === 0) {
            container.innerHTML = '<p class="empty-text">Нет активных проектов</p>';
            return;
        }
        
        container.innerHTML = activeProjects.map(project => `
            <div class="project-item" style="--project-color: ${project.color}" data-project-id="${project.id}">
                <div class="project-name">${project.name}</div>
                ${project.description ? `
                    <div class="project-description">${project.description}</div>
                ` : ''}
                <div class="project-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${project.progress}%"></div>
                    </div>
                    <span class="progress-text">${project.task_count} задач</span>
                </div>
            </div>
        `).join('');
        
        // Клик по проекту
        container.addEventListener('click', function(e) {
            const projectItem = e.target.closest('.project-item');
            if (projectItem) {
                const projectId = projectItem.dataset.projectId;
                viewProjectTasks(projectId);
            }
        });
    }
    
    // Обновление ближайших напоминаний
    function updateUpcomingReminders(reminders) {
        const container = document.getElementById('upcoming-reminders');
        
        if (reminders.length === 0) {
            container.innerHTML = '<p class="empty-text">Нет напоминаний на сегодня</p>';
            return;
        }
        
        container.innerHTML = reminders.slice(0, 3).map(reminder => `
            <div class="reminder-item" data-reminder-id="${reminder.id}">
                <div class="reminder-info">
                    <h4>${reminder.task_title}</h4>
                    <p>${DateUtils.formatDate(reminder.reminder_time, 'time')}</p>
                </div>
                <span class="reminder-type">
                    <i class="fas fa-${reminder.type === 'email' ? 'envelope' : 'bell'}"></i>
                </span>
            </div>
        `).join('');
    }
    
    // Обновление мини-календаря
    function updateMiniCalendar() {
        const container = document.getElementById('mini-calendar');
        const now = new Date();
        
        const tasksWithDates = tasks.filter(task => task.due_date);
        
        const calendarHtml = calendarRenderer.renderMiniCalendar(
            now.getFullYear(),
            now.getMonth(),
            tasksWithDates
        );
        
        container.innerHTML = calendarHtml;
    }
    
    // Рендеринг полного календаря
    function renderCalendar() {
        const now = new Date();
        let currentMonth = now.getMonth();
        let currentYear = now.getFullYear();
        
        const calendarBody = document.getElementById('calendar-body');
        const currentMonthElement = document.getElementById('current-month');
        
        // Обновление календаря
        function updateCalendar() {
            const tasksWithDates = tasks.filter(task => task.due_date);
            
            const result = calendarRenderer.renderMonth(
                currentYear,
                currentMonth,
                tasksWithDates
            );
            
            currentMonthElement.textContent = `${result.monthName} ${result.year}`;
            calendarBody.innerHTML = result.html;
            
            // Добавляем обработчики для дней
            calendarBody.addEventListener('click', function(e) {
                const dayElement = e.target.closest('.calendar-day');
                if (dayElement && !dayElement.classList.contains('empty')) {
                    const date = dayElement.dataset.date;
                    viewTasksForDate(date);
                }
            });
        }
        
        // Инициализация
        updateCalendar();
        
        // Навигация по месяцам
        document.getElementById('prev-month').addEventListener('click', function() {
            currentMonth--;
            if (currentMonth < 0) {
                currentMonth = 11;
                currentYear--;
            }
            updateCalendar();
        });
        
        document.getElementById('next-month').addEventListener('click', function() {
            currentMonth++;
            if (currentMonth > 11) {
                currentMonth = 0;
                currentYear++;
            }
            updateCalendar();
        });
        
        document.getElementById('today-btn').addEventListener('click', function() {
            const now = new Date();
            currentMonth = now.getMonth();
            currentYear = now.getFullYear();
            updateCalendar();
        });
    }
    
    // Просмотр задач на определенную дату
    function viewTasksForDate(dateString) {
        const date = new Date(dateString);
        const dateTasks = tasks.filter(task => {
            if (!task.due_date) return false;
            const taskDate = new Date(task.due_date);
            return DateUtils.isSameDay(taskDate, date);
        });
        
        // Переключаемся на вид задач
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        document.querySelector('.nav-item[data-view="tasks"]').classList.add('active');
        switchView('tasks');
        
        // Отображаем задачи на эту дату
        const formattedDate = DateUtils.formatDate(date, 'medium');
        renderFilteredTasks(dateTasks, `Задачи на ${formattedDate}`);
    }
    
    // Быстрое добавление задачи
    async function addQuickTask() {
        const title = quickTaskInput.value.trim();
        if (!title) return;
        
        try {
            const response = await fetch('/api/tasks/quick', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title })
            });
            
            if (response.ok) {
                quickTaskInput.value = '';
                notificationManager.show('Задача добавлена', 'success');
                await loadTasks();
                await loadDashboardData();
            }
        } catch (error) {
            notificationManager.show('Ошибка добавления задачи', 'error');
        }
    }
    
    // Открытие модального окна задачи
    async function openTaskModal(taskId = null) {
        const modal = document.getElementById('task-modal');
        const title = document.getElementById('task-modal-title');
        const taskIdInput = document.getElementById('task-id');
        const deleteBtn = document.getElementById('delete-task-btn');
        
        // Сброс формы
        const form = document.getElementById('task-form');
        form.reset();
        
        // Скрываем поля напоминания
        document.getElementById('task-add-reminder').checked = false;
        document.getElementById('reminder-fields').style.display = 'none';
        
        if (taskId) {
            // Режим редактирования
            title.textContent = 'Редактировать задачу';
            deleteBtn.style.display = 'inline-block';
            taskIdInput.value = taskId;
            
            try {
                const response = await fetch(`/api/tasks/${taskId}`);
                const task = await response.json();
                
                if (response.ok) {
                    // Заполняем форму
                    document.getElementById('task-title').value = task.title;
                    document.getElementById('task-description').value = task.description || '';
                    document.getElementById('task-project').value = task.project_id || '';
                    document.getElementById('task-category').value = task.category_id || '';
                    document.getElementById('task-priority').value = task.priority;
                    document.getElementById('task-status').value = task.status;
                    
                    if (task.due_date) {
                        const dueDate = new Date(task.due_date);
                        const formattedDate = dueDate.toISOString().slice(0, 16);
                        document.getElementById('task-due-date').value = formattedDate;
                    }
                }
            } catch (error) {
                notificationManager.show('Ошибка загрузки задачи', 'error');
            }
        } else {
            // Режим создания
            title.textContent = 'Новая задача';
            deleteBtn.style.display = 'none';
            taskIdInput.value = '';
            
            // Устанавливаем дату выполнения на завтра по умолчанию
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            document.getElementById('task-due-date').value = tomorrow.toISOString().slice(0, 16);
            
            // Устанавливаем время напоминания на час раньше срока
            const reminderTime = new Date(tomorrow);
            reminderTime.setHours(reminderTime.getHours() - 1);
            document.getElementById('reminder-time').value = reminderTime.toISOString().slice(0, 16);
        }
        
        // Загружаем проекты и категории для выпадающих списков
        await loadProjectsForSelect();
        await loadCategoriesForSelect();
        
        modalManager.open('task-modal');
    }
    
    // Загрузка проектов для выпадающего списка
    async function loadProjectsForSelect() {
        const select = document.getElementById('task-project');
        
        try {
            const response = await fetch('/api/projects');
            const projects = await response.json();
            
            // Сохраняем текущее значение
            const currentValue = select.value;
            
            // Очищаем и заполняем список
            select.innerHTML = '<option value="">Без проекта</option>';
            projects.forEach(project => {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                select.appendChild(option);
            });
            
            // Восстанавливаем значение
            select.value = currentValue;
        } catch (error) {
            console.error('Ошибка загрузки проектов:', error);
        }
    }
    
    // Загрузка категорий для выпадающего списка
    async function loadCategoriesForSelect() {
        // В этой версии используем статические категории
        // Можно расширить для загрузки из API
        const select = document.getElementById('task-category');
        const currentValue = select.value;
        
        select.innerHTML = `
            <option value="">Без категории</option>
            <option value="1">Срочно</option>
            <option value="2">Важно</option>
            <option value="3">Запланировано</option>
            <option value="4">Идеи</option>
        `;
        
        select.value = currentValue;
    }
    
    // Открытие модального окна проекта
    async function openProjectModal(projectId = null) {
        const modal = document.getElementById('project-modal');
        const title = document.getElementById('project-modal-title');
        const projectIdInput = document.getElementById('project-id');
        const deleteBtn = document.getElementById('delete-project-btn');
        
        // Сброс формы
        const form = document.getElementById('project-form');
        form.reset();
        
        if (projectId) {
            // Режим редактирования
            title.textContent = 'Редактировать проект';
            deleteBtn.style.display = 'inline-block';
            projectIdInput.value = projectId;
            
            try {
                const response = await fetch(`/api/projects/${projectId}`);
                const project = await response.json();
                
                if (response.ok) {
                    document.getElementById('project-name').value = project.name;
                    document.getElementById('project-description').value = project.description || '';
                    document.getElementById('project-color').value = project.color;
                    
                    // Активируем соответствующий цвет в палитре
                    document.querySelectorAll('.color-option').forEach(option => {
                        option.classList.remove('active');
                        if (option.dataset.color === project.color) {
                            option.classList.add('active');
                        }
                    });
                }
            } catch (error) {
                notificationManager.show('Ошибка загрузки проекта', 'error');
            }
        } else {
            // Режим создания
            title.textContent = 'Новый проект';
            deleteBtn.style.display = 'none';
            projectIdInput.value = '';
            
            // Активируем первый цвет в палитре
            document.querySelectorAll('.color-option').forEach((option, index) => {
                option.classList.remove('active');
                if (index === 0) option.classList.add('active');
            });
        }
        
        modalManager.open('project-modal');
    }
    
    // Переключение статуса выполнения задачи
    async function toggleTaskComplete(taskId) {
        const task = tasks.find(t => t.id == taskId);
        if (!task) return;
        
        const newStatus = task.status === 3 ? 1 : 3;
        
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });
            
            if (response.ok) {
                notificationManager.show(
                    newStatus === 3 ? 'Задача выполнена' : 'Задача возвращена в работу',
                    'success'
                );
                await loadTasks();
                await loadDashboardData();
            }
        } catch (error) {
            notificationManager.show('Ошибка обновления задачи', 'error');
        }
    }
    
    // Удаление задачи
    async function deleteTask(taskId) {
        if (!confirm('Вы уверены, что хотите удалить эту задачу?')) return;
        
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                notificationManager.show('Задача удалена', 'success');
                await loadTasks();
                await loadDashboardData();
            }
        } catch (error) {
            notificationManager.show('Ошибка удаления задачи', 'error');
        }
    }
    
    // Создание напоминания
    async function createReminder(reminderData) {
        try {
            const response = await fetch('/api/reminders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reminderData)
            });
            
            if (response.ok) {
                notificationManager.show('Напоминание создано', 'success');
                await loadReminders();
            }
        } catch (error) {
            notificationManager.show('Ошибка создания напоминания', 'error');
        }
    }
    
    // Экспорт данных
    async function exportData(format) {
        try {
            const response = await fetch(`/api/export/${format}`);
            
            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `tasks_export_${new Date().toISOString().slice(0, 10)}.${format}`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
                
                notificationManager.show('Экспорт завершен', 'success');
                modalManager.close('export-modal');
            }
        } catch (error) {
            notificationManager.show('Ошибка экспорта данных', 'error');
        }
    }
    
    // Глобальные функции для использования в HTML
    window.openTaskModal = openTaskModal;
    window.openProjectModal = openProjectModal;
    window.loadTasks = loadTasks;
});