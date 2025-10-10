require('dotenv').config();

const app = require('./app');
const db = require('./models');     
const { sequelize } = db;

(async () => {
  try {
    const JWT_SECRET = process.env.JWT_SECRET || process.env.JWT_SECRET_KEY || '';
    if (!JWT_SECRET) {
      console.warn('JWT_SECRET is not set. Use temporary default (dev only).');
      process.env.JWT_SECRET = 'dev-secret-change-me'; 
    }

    await sequelize.authenticate();
    console.log('DB connected');

    const PORT = process.env.PORT || 4000;
    app.listen(PORT, () => {
      console.log(`API :${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
})();
