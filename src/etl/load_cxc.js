import xlsx from 'xlsx';
import fs from 'fs';
import { pool } from '../config/database.js';

function parseDate(value) {
  if (!value) return null;

  // Caso 1: fecha como número (serial de Excel)
  if (typeof value === 'number') {
    const excelEpoch = new Date(1899, 11, 30);
    const date = new Date(excelEpoch.getTime() + value * 86400000);
    return date.toISOString().split('T')[0];
  }

  // Caso 2: fecha como texto dd/mm/yy o dd/mm/yyyy
  if (typeof value === 'string') {
    const parts = value.split('/');
    if (parts.length !== 3) return null;

    const [day, month, year] = parts;
    const fullYear = year.length === 2 ? `20${year}` : year;

    return `${fullYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return null;
}

export async function loadCxc(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Archivo no enviado' });
  }

  const filePath = req.file.path;

  try {
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const rows = xlsx.utils.sheet_to_json(sheet, { defval: null });

    let inserted = 0;

    for (const row of rows) {
      await pool.query(
        `
        INSERT INTO cxc_raw (
          ruc,
          entidad,
          documento,
          fecha_emision,
          fecha_vencimiento,
          monto,
          tipo_moneda,
          cuenta_contable,
          saldo,
          categoria,
          proyecto_id,
          source_file
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        `,
        [
          String(row.ruc ?? ''),
          row.entidad ?? null,
          row.documento ?? null,
          parseDate(row.fecha_emision),
          parseDate(row.fecha_vencimiento),
          row.monto ?? null,
          row.tipo_moneda ?? null,
          row.cuenta_contable ?? null,
          row.saldo ?? null,
          row.categoria ?? null,
          row.proyecto_id ?? null,
          req.file.originalname
        ]
      );

      inserted++;
    }

    res.json({
      message: 'Carga CxC completada',
      filas_insertadas: inserted
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error procesando archivo CxC' });
  } finally {
    fs.unlinkSync(filePath);
  }
}