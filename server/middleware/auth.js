const { db } = require('../config/database');

// Middleware для проверки аутентификации
function authenticate(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ 
            error: 'Требуется авторизация' 
        });
    }
    
    // Получаем информацию о пользователе из БД
    db.get(
        'SELECT id, email, username FROM users WHERE id = ?',
        [req.session.userId],
        (err, user) => {
            if (err || !user) {
                return res.status(401).json({ 
                    error: 'Пользователь не найден' 
                });
            }
            
            req.user = user;
            next();
        }
    );
}

// Middleware для проверки ролей (если понадобится в будущем)
function requireRole(role) {
    return (req, res, next) => {
        // В текущей реализации все пользователи равны
        // Можно расширить в будущем для администраторов
        next();
    };
}

module.exports = {
    authenticate,
    requireRole
};