import express from 'express';
import cors from 'cors';
import uploadRoutes from './routes/upload.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';


const app = express();

app.use(cors());
app.use(express.json());

app.use('/upload', uploadRoutes);
app.use('/dashboard', dashboardRoutes);


app.get('/', (req, res) => {
  res.send('🚀 Backend Finanzas Dashboard activo');
});

export default app;