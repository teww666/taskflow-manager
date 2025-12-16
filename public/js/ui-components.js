// UI компоненты и утилиты

class NotificationManager {
    constructor() {
        this.container = document.getElementById('notifications');
        this.notifications = [];
    }

    show(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icon = this.getIcon(type);
        
        notification.innerHTML = `
            <div class="notification-icon">${icon}</div>
            <div class="notification-content">
                <p>${message}</p>
            </div>
            <button class="notification-close">&times;</button>
        `;
        
        this.container.appendChild(notification);
        
        // Автоматическое закрытие
        const timeout = setTimeout(() => {
            this.close(notification);
        }, duration);
        
        // Закрытие по клику
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => {
            clearTimeout(timeout);
            this.close(notification);
        });
        
        this.notifications.push({ element: notification, timeout });
        
        return notification;
    }

    getIcon(type) {
        const icons = {
            success: '✓',
            error: '✗',
            warning: '⚠',
            info: 'ℹ'
        };
        return icons[type] || 'ℹ';
    }

    close(notification) {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
            this.notifications = this.notifications.filter(n => n.element !== notification);
        }, 300);
    }

    clear() {
        this.notifications.forEach(n => {
            clearTimeout(n.timeout);
            if (n.element.parentNode) {
                n.element.parentNode.removeChild(n.element);
            }
        });
        this.notifications = [];
    }
}

class ModalManager {
    constructor() {
        this.modals = {};
        this.init();
    }

    init() {
        // Закрытие модальных окон
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal') || 
                e.target.classList.contains('modal-close')) {
                this.closeAll();
            }
        });

        // Закрытие по Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAll();
            }
        });
    }

    open(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            this.modals[modalId] = true;
        }
    }

    close(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            delete this.modals[modalId];
            
            if (Object.keys(this.modals).length === 0) {
                document.body.style.overflow = '';
            }
        }
    }

    closeAll() {
        Object.keys(this.modals).forEach(modalId => this.close(modalId));
    }
}

class DateUtils {
    static formatDate(date, format = 'full') {
        if (!date) return '';
        
        const d = new Date(date);
        
        const formats = {
            short: d.toLocaleDateString('ru-RU'),
            medium: d.toLocaleDateString('ru-RU', { 
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            }),
            full: d.toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }),
            time: d.toLocaleTimeString('ru-RU', {
                hour: '2-digit',
                minute: '2-digit'
            })
        };
        
        return formats[format] || formats.full;
    }

    static getDaysInMonth(year, month) {
        return new Date(year, month + 1, 0).getDate();
    }

    static getFirstDayOfMonth(year, month) {
        return new Date(year, month, 1).getDay();
    }

    static isToday(date) {
        const today = new Date();
        return date.getDate() === today.getDate() &&
               date.getMonth() === today.getMonth() &&
               date.getFullYear() === today.getFullYear();
    }

    static isSameDay(date1, date2) {
        return date1.getDate() === date2.getDate() &&
               date1.getMonth() === date2.getMonth() &&
               date1.getFullYear() === date2.getFullYear();
    }

    static addDays(date, days) {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    }

    static addMonths(date, months) {
        const result = new Date(date);
        result.setMonth(result.getMonth() + months);
        return result;
    }
}

class TaskRenderer {
    constructor() {
        this.priorityColors = {
            1: 'low',
            2: 'medium', 
            3: 'high'
        };
        
        this.priorityText = {
            1: 'Низкий',
            2: 'Средний',
            3: 'Высокий'
        };
        
        this.statusText = {
            1: 'К выполнению',
            2: 'В процессе',
            3: 'Выполнено',
            4: 'Отложено'
        };
    }

    renderTask(task, options = {}) {
        const {
            showProject = true,
            showCategory = true,
            showActions = true,
            compact = false
        } = options;

        const priorityClass = this.priorityColors[task.priority] || 'medium';
        const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 3;
        
        let html = `
            <div class="task-item ${isOverdue ? 'overdue' : ''}" data-task-id="${task.id}">
                <div class="task-header">
                    <div class="task-title">${this.escapeHtml(task.title)}</div>
                    <span class="task-priority priority-${priorityClass}">
                        ${this.priorityText[task.priority]}
                    </span>
                </div>
        `;

        if (!compact && task.description) {
            html += `<div class="task-description">${this.escapeHtml(task.description)}</div>`;
        }

        html += '<div class="task-meta">';

        if (showProject && task.project_name) {
            html += `<span><i class="fas fa-folder"></i> ${this.escapeHtml(task.project_name)}</span>`;
        }

        if (showCategory && task.category_name) {
            html += `<span><i class="fas fa-tag"></i> ${this.escapeHtml(task.category_name)}</span>`;
        }

        if (task.due_date) {
            const dueDate = DateUtils.formatDate(task.due_date, 'short');
            html += `<span><i class="fas fa-calendar"></i> ${dueDate}</span>`;
        }

        html += `</div>`;

        if (showActions && !compact) {
            html += `
                <div class="task-actions">
                    <button class="btn-edit-task" data-task-id="${task.id}">
                        <i class="fas fa-edit"></i> Редактировать
                    </button>
                    <button class="btn-complete-task" data-task-id="${task.id}">
                        <i class="fas fa-check"></i> Выполнить
                    </button>
                </div>
            `;
        }

        html += '</div>';

        return html;
    }

    renderTaskCard(task) {
        const priorityClass = this.priorityColors[task.priority] || 'medium';
        const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 3;
        const statusClass = task.status === 3 ? 'completed' : '';
        
        return `
            <div class="task-card ${statusClass} ${isOverdue ? 'overdue' : ''}" data-task-id="${task.id}">
                <div class="task-card-header">
                    <div>
                        <h3 class="task-card-title">${this.escapeHtml(task.title)}</h3>
                        <div class="task-card-meta">
                            <span class="task-priority-badge priority-${priorityClass}">
                                <i class="fas fa-flag"></i> ${this.priorityText[task.priority]}
                            </span>
                            <span class="task-status">
                                <i class="fas fa-circle"></i> ${this.statusText[task.status]}
                            </span>
                            ${task.project_name ? `
                                <span class="task-project">
                                    <i class="fas fa-folder"></i> ${this.escapeHtml(task.project_name)}
                                </span>
                            ` : ''}
                            ${task.due_date ? `
                                <span class="task-due-date">
                                    <i class="fas fa-calendar"></i> ${DateUtils.formatDate(task.due_date, 'short')}
                                </span>
                            ` : ''}
                        </div>
                    </div>
                    <div class="task-card-actions">
                        <button class="btn-icon btn-edit-task" data-task-id="${task.id}" title="Редактировать">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon btn-complete-task" data-task-id="${task.id}" title="${task.status === 3 ? 'Вернуть' : 'Выполнить'}">
                            <i class="fas fa-check"></i>
                        </button>
                        <button class="btn-icon btn-delete-task" data-task-id="${task.id}" title="Удалить">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                ${task.description ? `
                    <div class="task-card-description">
                        ${this.escapeHtml(task.description)}
                    </div>
                ` : ''}
            </div>
        `;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

class CalendarRenderer {
    constructor() {
        this.months = [
            'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
            'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
        ];
        
        this.days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    }

    renderMonth(year, month, tasks = []) {
        const firstDay = DateUtils.getFirstDayOfMonth(year, month);
        const daysInMonth = DateUtils.getDaysInMonth(year, month);
        
        // Корректируем первый день недели (0 = воскресенье -> 1 = понедельник)
        const firstDayIndex = firstDay === 0 ? 6 : firstDay - 1;
        
        let html = '<div class="calendar-header">';
        
        // Заголовки дней недели
        for (let i = 1; i <= 7; i++) {
            const dayIndex = i % 7; // 0 = воскресенье, 1 = понедельник
            html += `<div class="day-header">${this.days[dayIndex]}</div>`;
        }
        
        html += '</div><div class="calendar-body">';
        
        // Пустые ячейки перед первым днем
        for (let i = 0; i < firstDayIndex; i++) {
            html += '<div class="calendar-day empty"></div>';
        }
        
        // Дни месяца
        const today = new Date();
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dayTasks = tasks.filter(task => {
                if (!task.due_date) return false;
                const taskDate = new Date(task.due_date);
                return DateUtils.isSameDay(taskDate, date);
            });
            
            const classes = ['calendar-day'];
            if (DateUtils.isToday(date)) classes.push('today');
            if (dayTasks.length > 0) classes.push('has-tasks');
            
            html += `
                <div class="${classes.join(' ')}" data-date="${date.toISOString()}">
                    <div class="day-number">${day}</div>
                    ${dayTasks.length > 0 ? `
                        <div class="day-tasks">
                            <span class="task-count">${dayTasks.length}</span>
                        </div>
                    ` : ''}
                </div>
            `;
        }
        
        html += '</div>';
        
        return {
            html,
            monthName: this.months[month],
            year
        };
    }

    renderMiniCalendar(year, month, tasks = []) {
        const firstDay = DateUtils.getFirstDayOfMonth(year, month);
        const daysInMonth = DateUtils.getDaysInMonth(year, month);
        const firstDayIndex = firstDay === 0 ? 6 : firstDay - 1;
        
        let html = '<div class="mini-calendar-header">';
        html += `<div class="mini-month">${this.months[month]} ${year}</div>`;
        html += '</div>';
        
        html += '<div class="mini-calendar-grid">';
        
        // Заголовки дней недели (сокращенные)
        for (let i = 1; i <= 7; i++) {
            const dayIndex = i % 7;
            html += `<div class="mini-day-header">${this.days[dayIndex].charAt(0)}</div>`;
        }
        
        // Пустые ячейки
        for (let i = 0; i < firstDayIndex; i++) {
            html += '<div class="mini-calendar-day empty"></div>';
        }
        
        // Дни месяца
        const today = new Date();
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dayTasks = tasks.filter(task => {
                if (!task.due_date) return false;
                const taskDate = new Date(task.due_date);
                return DateUtils.isSameDay(taskDate, date);
            });
            
            const classes = ['mini-calendar-day'];
            if (DateUtils.isToday(date)) classes.push('today');
            if (dayTasks.length > 0) classes.push('has-tasks');
            
            html += `
                <div class="${classes.join(' ')}" data-date="${date.toISOString()}">
                    ${day}
                </div>
            `;
        }
        
        html += '</div>';
        
        return html;
    }
}

// Экспорт классов для использования в основном файле
window.NotificationManager = NotificationManager;
window.ModalManager = ModalManager;
window.DateUtils = DateUtils;
window.TaskRenderer = TaskRenderer;
window.CalendarRenderer = CalendarRenderer;