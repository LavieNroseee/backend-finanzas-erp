import { pool } from '../config/database.js';

export async function getResumen() {
  const query = `
    SELECT
      COALESCE((SELECT SUM(saldo) FROM cxc_raw), 0) AS total_cxc,
      COALESCE((SELECT SUM(saldo) FROM cxp_raw), 0) AS total_cxp,
      COALESCE((SELECT SUM(saldo) FROM cxc_raw), 0)
        - COALESCE((SELECT SUM(saldo) FROM cxp_raw), 0) AS saldo_neto,
      CASE
        WHEN COALESCE((SELECT SUM(saldo) FROM cxp_raw), 0) = 0 THEN 0
        ELSE
          COALESCE((SELECT SUM(saldo) FROM cxc_raw), 0)
          / COALESCE((SELECT SUM(saldo) FROM cxp_raw), 0)
      END AS ratio_liquidez
  `;

  const { rows } = await pool.query(query);
  return rows[0];
}


export async function getCxcAnalytics() {
  const query = `
    WITH base AS (
      SELECT
        entidad,
        saldo,
        CURRENT_DATE - fecha_vencimiento AS dias_vencidos
      FROM cxc_raw
      WHERE saldo IS NOT NULL
    ),
    buckets AS (
      SELECT
        CASE
          WHEN dias_vencidos <= 0 THEN 'Por Vencer'
          WHEN dias_vencidos BETWEEN 1 AND 30 THEN '1-30'
          WHEN dias_vencidos BETWEEN 31 AND 60 THEN '31-60'
          WHEN dias_vencidos BETWEEN 61 AND 90 THEN '61-90'
          ELSE '+90'
        END AS bucket,
        saldo,
        entidad,
        dias_vencidos
      FROM base
    )
    SELECT
      -- Totales
      SUM(saldo) AS total,
      SUM(CASE WHEN dias_vencidos > 0 THEN saldo ELSE 0 END) AS vencida,
      SUM(CASE WHEN dias_vencidos <= 0 THEN saldo ELSE 0 END) AS por_vencer,

      -- Aging buckets
      SUM(CASE WHEN bucket = 'Por Vencer' THEN saldo ELSE 0 END) AS bucket_por_vencer,
      SUM(CASE WHEN bucket = '1-30' THEN saldo ELSE 0 END) AS bucket_1_30,
      SUM(CASE WHEN bucket = '31-60' THEN saldo ELSE 0 END) AS bucket_31_60,
      SUM(CASE WHEN bucket = '61-90' THEN saldo ELSE 0 END) AS bucket_61_90,
      SUM(CASE WHEN bucket = '+90' THEN saldo ELSE 0 END) AS bucket_90_plus
    FROM buckets;
  `;

  const topQuery = `
    SELECT entidad, SUM(saldo) AS saldo
    FROM cxc_raw
    WHERE saldo IS NOT NULL
    GROUP BY entidad
    ORDER BY saldo DESC
    LIMIT 5;
  `;

  const { rows } = await pool.query(query);
  const { rows: top } = await pool.query(topQuery);

  const r = rows[0];

  return {
    totales: {
      total: Number(r.total || 0),
      vencida: Number(r.vencida || 0),
      por_vencer: Number(r.por_vencer || 0),
    },
    aging: {
      'Por Vencer': Number(r.bucket_por_vencer || 0),
      '1-30': Number(r.bucket_1_30 || 0),
      '31-60': Number(r.bucket_31_60 || 0),
      '61-90': Number(r.bucket_61_90 || 0),
      '+90': Number(r.bucket_90_plus || 0),
    },
    top_entidades: top.map(t => ({
      entidad: t.entidad,
      saldo: Number(t.saldo),
    })),
  };
}

export async function getCxpAnalytics() {
  const query = `
    WITH base AS (
      SELECT
        entidad,
        saldo,
        CURRENT_DATE - fecha_vencimiento AS dias_vencidos
      FROM cxp_raw
      WHERE saldo IS NOT NULL
    ),
    buckets AS (
      SELECT
        CASE
          WHEN dias_vencidos <= 0 THEN 'Por Vencer'
          WHEN dias_vencidos BETWEEN 1 AND 30 THEN '1-30'
          WHEN dias_vencidos BETWEEN 31 AND 60 THEN '31-60'
          WHEN dias_vencidos BETWEEN 61 AND 90 THEN '61-90'
          ELSE '+90'
        END AS bucket,
        saldo,
        entidad,
        dias_vencidos
      FROM base
    )
    SELECT
      -- Totales
      SUM(saldo) AS total,
      SUM(CASE WHEN dias_vencidos > 0 THEN saldo ELSE 0 END) AS vencida,
      SUM(CASE WHEN dias_vencidos <= 0 THEN saldo ELSE 0 END) AS por_vencer,

      -- Aging buckets
      SUM(CASE WHEN bucket = 'Por Vencer' THEN saldo ELSE 0 END) AS bucket_por_vencer,
      SUM(CASE WHEN bucket = '1-30' THEN saldo ELSE 0 END) AS bucket_1_30,
      SUM(CASE WHEN bucket = '31-60' THEN saldo ELSE 0 END) AS bucket_31_60,
      SUM(CASE WHEN bucket = '61-90' THEN saldo ELSE 0 END) AS bucket_61_90,
      SUM(CASE WHEN bucket = '+90' THEN saldo ELSE 0 END) AS bucket_90_plus
    FROM buckets;
  `;

  const topQuery = `
    SELECT entidad, SUM(saldo) AS saldo
    FROM cxp_raw
    WHERE saldo IS NOT NULL
    GROUP BY entidad
    ORDER BY saldo DESC
    LIMIT 5;
  `;

  const { rows } = await pool.query(query);
  const { rows: top } = await pool.query(topQuery);

  const r = rows[0];

  return {
    totales: {
      total: Number(r.total || 0),
      vencida: Number(r.vencida || 0),
      por_vencer: Number(r.por_vencer || 0),
    },
    aging: {
      'Por Vencer': Number(r.bucket_por_vencer || 0),
      '1-30': Number(r.bucket_1_30 || 0),
      '31-60': Number(r.bucket_31_60 || 0),
      '61-90': Number(r.bucket_61_90 || 0),
      '+90': Number(r.bucket_90_plus || 0),
    },
    top_entidades: top.map(t => ({
      entidad: t.entidad,
      saldo: Number(t.saldo),
    })),
  };
}

export async function getProyectosResumen() {
  const kpiQuery = `
    SELECT
      COALESCE(SUM(presupuesto_neto), 0) AS presupuesto_total,
      COALESCE(SUM(gastado), 0) AS gastado_total,
      COALESCE(SUM(saldo), 0) AS saldo_total,
      COALESCE(AVG(avance), 0) AS avance_promedio,
      COUNT(*) FILTER (WHERE LOWER(estado) = 'en ejecución') AS proyectos_activos
    FROM proyectos_raw;
  `;

  const etapasQuery = `
    SELECT
      etapa,
      COUNT(*) AS cantidad
    FROM proyectos_raw
    WHERE etapa IS NOT NULL
    GROUP BY etapa
    ORDER BY etapa;
  `;

  const { rows: kpiRows } = await pool.query(kpiQuery);
  const { rows: etapasRows } = await pool.query(etapasQuery);

  const k = kpiRows[0];

  return {
    kpis: {
      presupuesto_total: Number(k.presupuesto_total),
      gastado_total: Number(k.gastado_total),
      saldo_total: Number(k.saldo_total),
      avance_promedio: Number(Number(k.avance_promedio).toFixed(2)),
      proyectos_activos: Number(k.proyectos_activos),
    },
    por_etapa: etapasRows.map(e => ({
      etapa: e.etapa,
      cantidad: Number(e.cantidad),
    })),
    ejecucion: {
      ejecutado: Number(k.gastado_total),
      pendiente: Number(k.saldo_total),
    },
  };
}