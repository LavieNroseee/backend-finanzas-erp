import express from 'express';
import { getResumen } from '../services/dashboard.service.js';
import { getCxcAnalytics } from '../services/dashboard.service.js';
import { getCxpAnalytics } from '../services/dashboard.service.js';
import { getProyectosResumen } from '../services/dashboard.service.js';




const router = express.Router();

router.get('/resumen', async (req, res) => {
  try {
    const data = await getResumen();
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error obteniendo resumen' });
  }
});

router.get('/cxc-analytics', async (req, res) => {
  try {
    const data = await getCxcAnalytics();
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error obteniendo analytics CxC' });
  }
});

router.get('/cxp-analytics', async (req, res) => {
  try {
    const data = await getCxpAnalytics();
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error obteniendo analytics CxP' });
  }
});


router.get('/proyectos-resumen', async (req, res) => {
  try {
    const data = await getProyectosResumen();
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error obteniendo resumen de proyectos' });
  }
});



export default router;