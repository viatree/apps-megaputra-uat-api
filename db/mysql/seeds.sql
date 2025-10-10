USE wo_system;

INSERT IGNORE INTO roles (id, name) VALUES
(1,'admin'),
(2,'supervisor'),
(3,'technician'),
(4,'staff'),
(5,'qhse');

INSERT IGNORE INTO divisions (id, name) VALUES
(1,'Engineering'),
(2,'Operations'),
(3,'PMO'),
(4,'Design'),
(5,'QA/QC'),
(6,'Support'),
(7,'QHSE');

-- Admin user (password: admin123)
INSERT IGNORE INTO users (id, name, email, passwordHash, position, divisionId, isLocked)
VALUES (1, 'Administrator', 'admin@example.com',
'$2a$10$6yqAEBTh0y9gBO8hE.jEvOgmNRx18BnOtR7K6Ho9EaiGyhTx9L0sa', -- bcrypt for 'admin123'
'IT Admin', 1, 0);

-- Grant admin role to user 1
INSERT IGNORE INTO user_roles (userId, roleId) VALUES (1,1);
