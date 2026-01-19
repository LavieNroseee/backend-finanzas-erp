import express from 'express';
import multer from 'multer';
import { loadCxc } from '../etl/load_cxc.js';
import { loadCxp } from '../etl/load_cxp.js';
import { loadProyectos } from '../etl/load_proyectos.js';

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

router.post('/cxc', upload.single('file'), loadCxc);
router.post('/cxp', upload.single('file'), loadCxp);
router.post('/proyectos', upload.single('file'), loadProyectos);

export default router;