import seedData from './matrizLegalData.json';
import { supabase } from '../supabaseClient';
import * as XLSX from 'xlsx';

const LOCAL_STORAGE_KEY = 'aubasa_matriz_legal_pau02_v1';
const SUPABASE_DOC_ID = 'MATRIZ_LEGAL_PAU02_A3';

const MESES_LARGO = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const MESES_PATRONES = [
  { num: 1, re: /ene/i },
  { num: 2, re: /feb/i },
  { num: 3, re: /mar/i },
  { num: 4, re: /abr/i },
  { num: 5, re: /may/i },
  { num: 6, re: /jun/i },
  { num: 7, re: /jul/i },
  { num: 8, re: /ago/i },
  { num: 9, re: /sep/i },
  { num: 10, re: /oct/i },
  { num: 11, re: /nov/i },
  { num: 12, re: /dic/i },
];

/**
 * Extrae año, mes, clave de orden y etiqueta legible desde el nombre de una hoja de revisión
 * Ej: "Rev. Nov26" -> { year: 2026, month: 11, sortKey: 202611, label: "Noviembre 2026" }
 */
export function parseRevisionSheetMeta(sheetName) {
  const s = String(sheetName || '').trim();
  let month = 0;
  for (const m of MESES_PATRONES) {
    if (m.re.test(s)) {
      month = m.num;
      break;
    }
  }
  const yearMatch = s.match(/(20\d{2})|(\d{2})\s*$/);
  let year = 0;
  if (yearMatch) {
    year = yearMatch[1] ? Number(yearMatch[1]) : 2000 + Number(yearMatch[2]);
  }
  const sortKey = year * 100 + month;
  const label = month && year ? `${MESES_LARGO[month]} ${year}` : s;
  return { sheetName: s, year, month, sortKey, label };
}

/**
 * Devuelve las claves de revisiones ordenadas cronológicamente (más reciente primero)
 */
export function sortRevisionKeysDesc(revisiones = {}) {
  return Object.keys(revisiones || {}).sort((a, b) => {
    const ma = parseRevisionSheetMeta(a);
    const mb = parseRevisionSheetMeta(b);
    if (mb.sortKey !== ma.sortKey) return mb.sortKey - ma.sortKey;
    return b.localeCompare(a, 'es');
  });
}

/**
 * Obtiene la etiqueta de la última revisión vigente (ej. "Noviembre 2026")
 */
export function getLatestRevisionInfo(data) {
  const keys = sortRevisionKeysDesc(data?.revisiones);
  if (keys.length > 0) {
    const meta = parseRevisionSheetMeta(keys[0]);
    return {
      key: keys[0],
      label: meta.label,
      sortKey: meta.sortKey,
    };
  }
  return {
    key: '',
    label: data?.ultimaActualizacion || 'Sin revisiones',
    sortKey: 0,
  };
}

/**
 * Convierte cualquier formato de fecha de Excel (Date, serial numérico, ISO, DD/MM/YYYY, año, o Date stringificado)
 * en una fecha legible DD/MM/YYYY (o YYYY si solo se indicó el año).
 */
export function formatExcelDate(val) {
  if (val === null || val === undefined || val === '') return '';

  if (val instanceof Date && !isNaN(val.getTime())) {
    const isUtcMidnight = val.getUTCHours() === 0 && val.getUTCMinutes() === 0;
    const d = isUtcMidnight ? val.getUTCDate() : val.getDate();
    const m = (isUtcMidnight ? val.getUTCMonth() : val.getMonth()) + 1;
    const y = isUtcMidnight ? val.getUTCFullYear() : val.getFullYear();
    return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  }

  if (typeof val === 'number') {
    if (val >= 1900 && val <= 2100) return String(Math.trunc(val));
    if (val > 20000 && val < 80000 && XLSX?.SSF?.parse_date_code) {
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return `${String(parsed.d).padStart(2, '0')}/${String(parsed.m).padStart(2, '0')}/${parsed.y}`;
      }
    }
    return String(val).trim();
  }

  const s = String(val).trim();
  if (!s) return '';

  // Solo año (ej: "2025")
  if (/^(19|20)\d{2}$/.test(s)) return s;

  // ISO YYYY-MM-DD...
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;

  // DD/MM/YYYY o DD/MMYYYY (ej: "30/062026")
  const dmyMatch = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-]?(\d{4})$/);
  if (dmyMatch) return `${dmyMatch[1].padStart(2, '0')}/${dmyMatch[2].padStart(2, '0')}/${dmyMatch[3]}`;

  // Date convertido a string ("Fri Oct 30 2026 00:00:00 GMT-0300...")
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{4}/.test(s)) {
    const parsedDate = new Date(s);
    if (!isNaN(parsedDate.getTime())) {
      const d = parsedDate.getDate();
      const m = parsedDate.getMonth() + 1;
      const y = parsedDate.getFullYear();
      return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    }
  }

  // Si quedó truncado por el bug viejo ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/i.test(s)) return '';

  return s;
}

const ALCANCE_RE = /^(nacional|provincial|pba|internacional|municipal|caba|concesi[oó]n(\s+\w+)*)$/i;
const TIPO_NORMA_RE = /^(ley|decreto|resoluci[oó]n|disposici[oó]n|norma\s*iso|contrato|ordenanza|convenio|constituci[oó]n|c[oó]digo|acuerdo|decisi[oó]n|circular|reglamento|pliego)/i;

function esCeldaFecha(val) {
  if (val instanceof Date && !isNaN(val.getTime())) return true;
  if (typeof val === 'number' && ((val >= 1900 && val <= 2100) || (val > 20000 && val < 80000))) return true;
  const s = String(val || '').trim();
  if (!s) return false;
  if (/^(19|20)\d{2}$/.test(s)) return true;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return true;
  if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]?\d{4}$/.test(s)) return true;
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{4}/.test(s)) return true;
  return false;
}

function esCeldaAlcance(val) {
  const s = String(val || '').trim();
  return Boolean(s) && ALCANCE_RE.test(s);
}

function inferirAccion(obsStr) {
  const obsLower = String(obsStr || '').toLowerCase();
  if (obsLower.includes('sin modificaciones')) return 'Sin modificaciones';
  if (obsLower.includes('elimina') || obsLower.includes('deroga') || obsLower.includes('abroga') || obsLower.includes('baja') || obsLower.includes('pérdida de vigencia') || obsLower.includes('perdida de vigencia')) {
    return 'Eliminada / Baja';
  }
  if (obsLower.includes('agrega') || obsLower.includes('incorpora') || obsLower.includes('nueva norma')) {
    return 'Incorporada';
  }
  return 'Modificación';
}

/**
 * Repara registros históricos que hubieran quedado con columnas desplazadas o fechas truncadas ("Fri"/"Wed")
 */
function normalizarRevisionesCargadas(revisiones = {}) {
  const out = {};
  for (const [sheetName, items] of Object.entries(revisiones || {})) {
    out[sheetName] = (items || []).map(item => {
      if (!item) return item;
      const copy = { ...item };

      // Detectar caso desplazado como Rev. Nov26 (donde materia era "Provincial" y alcance era una fecha)
      if (esCeldaAlcance(copy.materia) && esCeldaFecha(copy.alcance)) {
        const realRef = copy.nro && !/^\d/.test(String(copy.nro).trim()) ? String(copy.nro).trim() : copy.referencia;
        const realNro = copy.fecha && /^\d/.test(String(copy.fecha).trim()) ? String(copy.fecha).trim() : '';
        const realFecha = formatExcelDate(copy.alcance);
        const realAlcance = String(copy.materia).trim();
        const realMateria = String(copy.partesInteresadas || '').trim();
        const realPartes = String(copy.observacion || '').trim();
        copy.referencia = realRef || copy.referencia || '';
        copy.nro = realNro;
        copy.fecha = realFecha;
        copy.alcance = realAlcance;
        copy.materia = realMateria;
        copy.partesInteresadas = realPartes;
        copy.observacion = '';
        copy.accion = 'Incorporada';
      } else {
        copy.fecha = formatExcelDate(copy.fecha);
      }
      return copy;
    });
  }
  return out;
}

/**
 * Obtener datos de Matriz Legal desde Supabase, con fallback a localStorage y al seed JSON
 */
export async function obtenerMatrizLegal() {
  // 1. Intentar cargar desde Supabase
  try {
    const { data, error } = await supabase
      .from('sgi_management_reviews')
      .select('*')
      .eq('id', SUPABASE_DOC_ID)
      .maybeSingle();

    if (!error && data && data.data && data.data.normas) {
      const normalized = {
        ...data.data,
        revisiones: normalizarRevisionesCargadas(data.data.revisiones),
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalized));
      return normalized;
    }
  } catch (err) {
    console.warn('Error consultando Supabase para Matriz Legal, recurriendo a local:', err);
  }

  // 2. Fallback a LocalStorage
  const local = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (local) {
    try {
      const parsed = JSON.parse(local);
      if (parsed && parsed.normas && parsed.normas.length > 0) {
        return {
          ...parsed,
          revisiones: normalizarRevisionesCargadas(parsed.revisiones),
        };
      }
    } catch (e) {
      console.error('Error parseando localStorage:', e);
    }
  }

  // 3. Fallback al seed JSON original
  const normalizedSeed = {
    ...seedData,
    revisiones: normalizarRevisionesCargadas(seedData.revisiones),
  };
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalizedSeed));
  guardarMatrizLegal(normalizedSeed).catch(() => {});
  return normalizedSeed;
}

/**
 * Guardar datos de Matriz Legal en Supabase y localStorage
 */
export async function guardarMatrizLegal(data) {
  // 1. Guardar de inmediato en LocalStorage
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Error guardando en localStorage:', e);
  }

  // 2. Sincronizar en Supabase
  try {
    const latestInfo = getLatestRevisionInfo(data);
    const payload = {
      id: SUPABASE_DOC_ID,
      year: String(parseRevisionSheetMeta(latestInfo.key).year || new Date().getFullYear()),
      status: 'Vigente',
      date: data.ultimaActualizacion || new Date().toISOString().split('T')[0],
      participants: `Gerencia de Asuntos Legales / SGI (${latestInfo.label})`,
      data: data,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('sgi_management_reviews')
      .upsert(payload);

    if (error) {
      console.warn('Supabase upsert arrojó advertencia:', error);
    }
    return { success: true };
  } catch (err) {
    console.warn('Error sincronizando en Supabase (datos resguardados en local):', err);
    return { success: true, localOnly: true };
  }
}

/**
 * Parsea una fila de hoja de revisión (Rev. ...) tolerando columnas desplazadas, duplicadas o sin encabezado
 */
function parseRevisionRow(row, curRef) {
  const nonEmptyTexts = row.map(c => String(c || '').trim()).filter(Boolean);
  if (nonEmptyTexts.length === 0) return null;

  // Fila "Sin modificaciones" en cualquier celda
  if (nonEmptyTexts.some(t => t.toLowerCase().includes('sin modificaciones'))) {
    return {
      isSinModificaciones: true,
      item: {
        referencia: '',
        tipo: '',
        nro: '',
        fecha: '',
        alcance: '',
        materia: '',
        partesInteresadas: '',
        accion: 'Sin modificaciones',
        observacion: 'Sin modificaciones en este período',
      }
    };
  }

  // Detectar fila de encabezados
  const joinedLower = nonEmptyTexts.join(' ').toLowerCase();
  if (
    (joinedLower.includes('referencia') && joinedLower.includes('tipo')) ||
    (joinedLower.includes('alcance') && joinedLower.includes('materia'))
  ) {
    return null;
  }

  // Buscar el índice ancla de la columna "Alcance" (Nacional / Provincial / PBA / Internacional / Concesión...)
  let alcanceIdx = -1;
  for (let i = 1; i < Math.min(row.length, 10); i++) {
    if (esCeldaAlcance(row[i])) {
      alcanceIdx = i;
      break;
    }
  }

  let referencia = '';
  let tipo = '';
  let nro = '';
  let fecha = '';
  let alcance = '';
  let materia = '';
  let partesInteresadas = '';
  let observacion = '';

  if (alcanceIdx >= 2) {
    alcance = String(row[alcanceIdx] || '').trim();

    // Fecha y Nro inmediatamente antes de Alcance
    const prev1 = row[alcanceIdx - 1];
    const prev2 = row[alcanceIdx - 2];

    if (esCeldaFecha(prev1) || String(prev1 || '').trim() === '') {
      fecha = formatExcelDate(prev1);
      nro = String(prev2 || '').trim();
    } else {
      // Si prev1 no es fecha, podría estar omitida la fecha y prev1 ser el Nro
      fecha = '';
      nro = String(prev1 || '').trim();
    }

    // Buscar Tipo y Referencia en las columnas anteriores al Nro
    const prefixEnd = (esCeldaFecha(prev1) || String(prev1 || '').trim() === '') ? alcanceIdx - 2 : alcanceIdx - 1;
    const prefixCells = [];
    for (let i = 0; i < prefixEnd; i++) {
      const val = String(row[i] || '').trim();
      if (val && val !== '"') prefixCells.push({ idx: i, val });
    }

    // Buscar la última celda que parezca un Tipo de norma (Resolución, Ley, Decreto, etc.)
    const tipoMatches = prefixCells.filter(c => TIPO_NORMA_RE.test(c.val));
    if (tipoMatches.length > 0) {
      const chosenTipo = tipoMatches[tipoMatches.length - 1];
      tipo = chosenTipo.val;
      const otherCells = prefixCells.filter(c => c.val !== chosenTipo.val && !TIPO_NORMA_RE.test(c.val));
      if (otherCells.length > 0) {
        referencia = otherCells[otherCells.length - 1].val;
      }
    } else if (prefixCells.length >= 2) {
      referencia = prefixCells[0].val;
      tipo = prefixCells[prefixCells.length - 1].val;
    } else if (prefixCells.length === 1) {
      // Una sola celda antes del Nro: si es muy corta como "a" o si viene en col 1, es tipo; si viene en col 0 y no parece tipo, puede ser referencia
      if (prefixCells[0].idx === 0 && !curRef) {
        tipo = prefixCells[0].val;
      } else {
        tipo = prefixCells[0].val;
      }
    }

    // Columnas posteriores a Alcance: Materia, Partes Interesadas, Observación
    materia = String(row[alcanceIdx + 1] || '').trim();
    partesInteresadas = String(row[alcanceIdx + 2] || '').trim();
    observacion = String(row[alcanceIdx + 3] || '').trim();
    if (!observacion && row[alcanceIdx + 4]) {
      observacion = String(row[alcanceIdx + 4] || '').trim();
    }
  } else {
    // Fallback posicional estándar si la fila no especifica Alcance
    const col0 = String(row[0] || '').trim();
    if (col0 && col0 !== '"') referencia = col0;
    tipo = String(row[1] || '').trim();
    nro = String(row[2] || '').trim();
    fecha = formatExcelDate(row[3]);
    alcance = String(row[4] || '').trim();
    materia = String(row[5] || '').trim();
    partesInteresadas = String(row[6] || '').trim();
    observacion = String(row[7] || '').trim();
  }

  if (!tipo && !nro && !materia && !observacion) return null;

  const finalRef = referencia || curRef || '';
  const accion = inferirAccion(observacion);

  return {
    newRef: referencia || curRef,
    item: {
      referencia: finalRef,
      tipo,
      nro,
      fecha,
      alcance,
      materia,
      partesInteresadas: partesInteresadas === '"' ? '' : partesInteresadas,
      accion,
      observacion: observacion === '"' ? '' : observacion,
    }
  };
}

/**
 * Sincroniza los cambios de las hojas de revisión posteriores al último control de la hoja principal
 * dentro del listado de normas vigentes, evitando duplicados.
 */
function aplicarRevisionesRecientesANormas(normas, revisiones, lastMainControlSortKey) {
  const result = normas.map(n => ({ ...n }));
  const sortedAsc = sortRevisionKeysDesc(revisiones).reverse();

  const normKey = (tipo, nro) => {
    const t = String(tipo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 12).trim();
    const n = String(nro || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${t}::${n}`;
  };

  for (const sheetName of sortedAsc) {
    const meta = parseRevisionSheetMeta(sheetName);
    if (!meta.sortKey || (lastMainControlSortKey && meta.sortKey <= lastMainControlSortKey)) {
      continue;
    }
    const items = revisiones[sheetName] || [];
    for (const item of items) {
      if (!item || (!item.nro && !item.materia) || item.accion === 'Sin modificaciones') continue;

      const key = normKey(item.tipo, item.nro);
      const existingIdx = item.nro
        ? result.findIndex(r => normKey(r.tipo, r.nro) === key)
        : -1;

      if (item.accion === 'Eliminada / Baja') {
        if (existingIdx >= 0) {
          result[existingIdx].estadoActual = 'Eliminada';
          result[existingIdx].ultimaRevision = meta.label;
        }
      } else if (item.accion === 'Incorporada' || (item.accion === 'Modificación' && item.nro)) {
        if (existingIdx >= 0) {
          result[existingIdx].estadoActual = 'Vigente';
          if (item.fecha && !result[existingIdx].fecha) result[existingIdx].fecha = item.fecha;
          result[existingIdx].ultimaRevision = meta.label;
        } else {
          result.unshift({
            id: `NORM_REV_${meta.sortKey}_${result.length + 1}`,
            referencia: item.referencia || 'Actualización Mensual',
            tipo: item.tipo || 'Norma',
            nro: item.nro || '',
            fecha: item.fecha || '',
            alcance: item.alcance || 'Provincial',
            materia: item.materia || '',
            partesInteresadas: item.partesInteresadas || '',
            vigencia: '',
            ambito: item.alcance || '',
            sitioWeb: '',
            boletin: '',
            estadoActual: 'Incorporada',
            ultimaRevision: meta.label,
          });
        }
      }
    }
  }

  return result;
}

/**
 * Parsea un archivo Excel (.xlsx / .xls / .csv) subido por el usuario
 * Extrae la Matriz, Partes Interesadas, y las Hojas de Revisiones Mensuales
 */
export async function procesarExcelMatriz(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });

        let parsedNormas = [];
        let parsedPI = [];
        let parsedRevisiones = {};
        let lastMainControlSortKey = 0;

        // 1. Buscar hoja de Matriz
        const sheetMatrizName = workbook.SheetNames.find(n =>
          n.toLowerCase().includes('matriz') || n.toLowerCase().includes('legal')
        );

        if (sheetMatrizName) {
          const ws = workbook.Sheets[sheetMatrizName];
          const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

          // Buscar fila de encabezados
          let headerRowIdx = 1;
          for (let i = 0; i < Math.min(6, rawRows.length); i++) {
            const rowStr = rawRows[i].map(c => String(c).toLowerCase()).join(' ');
            if (rowStr.includes('referencia') && rowStr.includes('tipo')) {
              headerRowIdx = i;
              break;
            }
          }

          // Detectar columnas de control periódico (Vigencia / Control 1..N) en la fila siguiente al encabezado
          const dateSubRow = rawRows[headerRowIdx + 1] || [];
          const controlCols = [];
          for (let c = 7; c < Math.min(dateSubRow.length, 18); c++) {
            if (esCeldaFecha(dateSubRow[c])) {
              const formatted = formatExcelDate(dateSubRow[c]);
              const dmy = formatted.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
              const sortKey = dmy ? Number(dmy[3]) * 100 + Number(dmy[2]) : 0;
              if (sortKey > lastMainControlSortKey) lastMainControlSortKey = sortKey;
              controlCols.push({ colIdx: c, label: formatted, sortKey });
            }
          }

          let curRef = '';
          let curPI = '';
          for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
            const row = rawRows[r];
            if (!row || row.length === 0) continue;

            if (row[0] && String(row[0]).trim()) {
              curRef = String(row[0]).trim();
            }

            const tipo = String(row[1] || '').trim();
            const nro = String(row[2] || '').trim();
            const materia = String(row[5] || '').trim();

            if (!tipo && !nro && !materia) continue;

            const fecha = formatExcelDate(row[3]);
            const alcance = String(row[4] || '').trim();
            const rawPI = String(row[6] || '').trim();
            if (rawPI && rawPI !== '"') curPI = rawPI;
            const pi = rawPI === '"' ? curPI : rawPI;

            const vigencia = formatExcelDate(row[7]);

            // Determinar estado actual real según la última columna de control con valor
            let estadoActual = 'Vigente';
            const controles = {};
            for (const cc of controlCols) {
              const v = String(row[cc.colIdx] || '').trim();
              if (v) {
                controles[cc.label] = v;
                if (v.toLowerCase().includes('eliminad') || v.toLowerCase().includes('derogad') || v.toLowerCase().includes('baja')) {
                  estadoActual = 'Eliminada';
                } else if (v.toLowerCase().includes('incorporad')) {
                  estadoActual = 'Incorporada';
                } else if (v.toLowerCase().includes('validad')) {
                  estadoActual = 'Vigente';
                }
              }
            }

            const ambito = String(row[18] || row[17] || '').trim();
            const sitioWeb = String(row[19] || '').trim();
            const boletin = String(row[20] || '').trim();

            parsedNormas.push({
              id: `NORM_${parsedNormas.length + 1}`,
              referencia: curRef,
              tipo,
              nro,
              fecha,
              alcance,
              materia,
              partesInteresadas: pi,
              vigencia,
              controles,
              ambito,
              sitioWeb,
              boletin,
              estadoActual,
            });
          }
        }

        // 2. Buscar hoja de Partes Interesadas
        const sheetPIName = workbook.SheetNames.find(n =>
          n.toLowerCase().includes('interesada') || n.toLowerCase().includes('partes')
        );

        if (sheetPIName) {
          const wsPI = workbook.Sheets[sheetPIName];
          const rawRowsPI = XLSX.utils.sheet_to_json(wsPI, { header: 1, defval: '' });

          for (let r = 0; r < rawRowsPI.length; r++) {
            const row = rawRowsPI[r];
            if (!row || row.length < 3) continue;

            const strRow = row.map(c => String(c).toLowerCase()).join(' ');
            if (strRow.includes('parte interesada') && strRow.includes('necesidad')) continue;

            const parte = String(row[1] || '').trim();
            const tipo = String(row[2] || '').trim();
            if (parte && (tipo.toLowerCase().includes('externa') || tipo.toLowerCase().includes('interna') || row[3])) {
              parsedPI.push({
                id: `PI_${parsedPI.length + 1}`,
                parteInteresada: parte,
                tipo: tipo,
                necesidadExpectativa: String(row[3] || '').trim(),
                requisitoPertinente: String(row[4] || '').trim(),
                aplicaISO: String(row[5] || '').trim(),
                procesoImpactado: String(row[6] || '').trim(),
                requisitosSGI: String(row[7] || '').trim(),
              });
            }
          }
        }

        // 3. Buscar todas las hojas de Revisiones (SIN saltar la fila 0 y tolerando columnas desplazadas)
        for (const sheetName of workbook.SheetNames) {
          if (!sheetName.toLowerCase().trim().startsWith('rev')) continue;

          const wsRev = workbook.Sheets[sheetName];
          const rawRowsRev = XLSX.utils.sheet_to_json(wsRev, { header: 1, defval: '' });

          let revItems = [];
          let curRef = '';

          for (let r = 0; r < rawRowsRev.length; r++) {
            const row = rawRowsRev[r];
            if (!row || row.length === 0) continue;

            const parsed = parseRevisionRow(row, curRef);
            if (!parsed) continue;
            if (parsed.isSinModificaciones) {
              revItems.push(parsed.item);
              break;
            }
            if (parsed.newRef) curRef = parsed.newRef;
            revItems.push(parsed.item);
          }

          parsedRevisiones[sheetName] = revItems;
        }

        // 4. Aplicar incorporaciones/bajas de revisiones más recientes que el último control cuatrimestral
        const normasActualizadas = aplicarRevisionesRecientesANormas(
          parsedNormas,
          parsedRevisiones,
          lastMainControlSortKey
        );

        const revisionesOrdenadas = sortRevisionKeysDesc(parsedRevisiones);
        const ultimaRev = revisionesOrdenadas.length > 0 ? parseRevisionSheetMeta(revisionesOrdenadas[0]) : null;

        resolve({
          normas: normasActualizadas,
          partesInteresadas: parsedPI,
          revisiones: parsedRevisiones,
          revisionesOrdenadas,
          ultimaRevisionKey: ultimaRev?.sheetName || '',
          ultimaRevisionLabel: ultimaRev?.label || '',
          sheetNames: workbook.SheetNames,
        });

      } catch (err) {
        console.error('Error procesando Excel:', err);
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}
