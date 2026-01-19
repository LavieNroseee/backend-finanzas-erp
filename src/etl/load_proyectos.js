import xlsx from 'xlsx';
import fs from 'fs';
import { pool } from '../config/database.js';

/**
 * Convierte fechas que pueden venir como:
 * - Date (Excel real)
 * - number (serial Excel)
 * - string (dd/mm/yy o dd/mm/yyyy)
 */
function parseDate(value) {
  if (!value) return null;

  // Fecha como Date real
  if (value instanceof Date && !isNaN(value)) {
    return value.toISOString().split('T')[0];
  }

  // Fecha como número (serial Excel)
  if (typeof value === 'number') {
    const excelEpoch = new Date(1899, 11, 30);
    const date = new Date(excelEpoch.getTime() + value * 86400000);
    return date.toISOString().split('T')[0];
  }

  // Fecha como texto
  if (typeof value === 'string') {
    const parts = value.split('/');
    if (parts.length !== 3) return null;

    const [day, month, year] = parts;
    const fullYear = year.length === 2 ? `20${year}` : year;

    return `${fullYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return null;
}

/**
 * Normaliza headers de Excel:
 * - minúsculas
 * - sin espacios
 * - sin guiones
 * - sin underscores
 */
function normalizeKey(key) {
  return key
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/_/g, '')
    .replace(/-/g, '');
}

export async function loadProyectos(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Archivo no enviado' });
  }

  const filePath = req.file.path;

  try {
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const rawRows = xlsx.utils.sheet_to_json(sheet, { defval: null });

    // 🔥 Normalizamos todas las filas
    const rows = rawRows.map(row => {
      const normalized = {};
      for (const key of Object.keys(row)) {
        normalized[normalizeKey(key)] = row[key];
      }
      return normalized;
    });

    let inserted = 0;

    for (const row of rows) {
      await pool.query(
        `
        INSERT INTO proyectos_raw (
          proyecto_id,
          entidad,
          proyecto,
          fecha,
          factura,
          sub_total,
          igv,
          total,
          detraccion,
          presupuesto_neto,
          garantias,
          gastado,
          avance,
          saldo,
          estado,
          etapa,
          source_file
        )
        VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17
        )
        `,
        [
          row.proyectoid ? String(row.proyectoid) : null,
          row.entidad ?? null,
          row.proyecto ?? null,
          parseDate(row.fecha),
          row.factura ?? null,
          row.subtotal ?? null,
          row.igv ?? null,
          row.total ?? null,
          row.detraccion ?? null,
          row.presupuestoneto ?? null,
          row.garantias ?? null,
          row.gastado ?? null,

          // avance es porcentaje 0–100
          row.avance !== null && row.avance !== undefined
            ? Number(row.avance)
            : null,

          row.saldo ?? null,
          row.estado ?? null,
          row.etapa !== null && row.etapa !== undefined
            ? Number(row.etapa)
            : null,

          req.file.originalname
        ]
      );

      inserted++;
    }

    res.json({
      message: 'Carga Proyectos completada',
      filas_insertadas: inserted
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error procesando archivo Proyectos' });
  } finally {
    fs.unlinkSync(filePath);
  }
}