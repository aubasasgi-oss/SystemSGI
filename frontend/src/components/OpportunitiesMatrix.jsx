import React, { useState, useEffect } from 'react';
import {
  Search, Edit2, Lock, Plus, Download, Trash2, Lightbulb,
  TrendingUp, AlertTriangle, CheckCircle2, HelpCircle, Link2, Eye, Maximize2, Minimize2
} from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { guardarRiesgo, eliminarRiesgo } from '../lib/risksApi';
import { getConcesionForPeaje, PEAJES_AUBASA, matchesPeajeName } from '../lib/sectoresAubasa';
import OpportunitiesHeatmap from './OpportunitiesHeatmap';

const NIVEL_INVERSION_OPCIONES = [
  { value: 1, label: '1 - Muy Bajo (Sin costo / recursos mínimos)' },
  { value: 2, label: '2 - Bajo (Inversión menor / horas internas)' },
  { value: 3, label: '3 - Moderado (Presupuesto / dedicación media)' },
  { value: 4, label: '4 - Alto (Inversión significativa de recursos)' },
  { value: 5, label: '5 - Muy Alto (Proyecto mayor / alta inversión)' },
];

const IMPACTO_BENEFICIO_OPCIONES = [
  { value: 1, label: '1 - Insignificante (Mejora puntual mínima)' },
  { value: 2, label: '2 - Menor (Mejora acotada al proceso)' },
  { value: 3, label: '3 - Moderado (Mejora visible de desempeño)' },
  { value: 4, label: '4 - Mayor (Impacto alto en servicio / SGI)' },
  { value: 5, label: '5 - Extremo (Impacto estratégico transformador)' },
];

const DECISION_OPORTUNIDAD_PAU_OPCIONES = [
  'Evaluar',
  'Adoptar',
  'Explorar',
  'Implementar',
  'Postergar',
  'Descartar',
];

const ORIGEN_OPORTUNIDAD_OPCIONES = [
  'Análisis de Contexto (4.1)',
  'Partes Interesadas (4.2)',
  'Desempeño de Procesos / Indicadores',
  'Auditoría Interna / Externa',
  'Revisión por la Dirección',
  'Innovación / Digitalización',
  'Gestión del Cambio',
  'Otro',
];

const ESTADO_OPORTUNIDAD_OPCIONES = [
  'En Evaluación',
  'Planificada',
  'En Curso',
  'Implementada',
  'Descartada',
];

/**
 * Calcula la relación porcentual Beneficio / Inversión según PAU/04-A2.
 * Ej: Impacto/Beneficio = 4, Nivel de Inversión = 2 => (4 / 2) * 100 = 200%.
 */
function calcularRelacionBeneficioInversion(impactoBeneficio, nivelInversion) {
  const b = Number(impactoBeneficio) || 0;
  const inv = Number(nivelInversion) || 0;
  if (inv <= 0 || b <= 0) return 0;
  return Math.round((b / inv) * 100);
}

/**
 * Devuelve el texto normativo y estilo de análisis según la relación Beneficio / Inversión.
 */
function getAnalisisRelacion(ratio) {
  if (ratio >= 150) {
    return {
      texto: 'SE MULTIPLICA LA INVERSIÓN, SE DEBERÍA TRATAR LA OPORTUNIDAD',
      accion: 'SÍ · TOMAR ACCIÓN',
      accionBg: '#166534',
      accionColor: '#ffffff',
      bg: '#16a34a',
      color: '#ffffff',
      softBg: '#dcfce7',
      softColor: '#15803d',
      nivel: 'PRIORITARIA',
    };
  }
  if (ratio > 100) {
    return {
      texto: 'BENEFICIO SUPERIOR A LA INVERSIÓN, OPORTUNIDAD FAVORABLE',
      accion: 'SÍ · SEGÚN RECURSOS',
      accionBg: '#115e59',
      accionColor: '#ffffff',
      bg: '#0d9488',
      color: '#ffffff',
      softBg: '#ccfbf1',
      softColor: '#0f766e',
      nivel: 'FAVORABLE',
    };
  }
  if (ratio === 100) {
    return {
      texto: 'BENEFICIO EQUIVALENTE A LA INVERSIÓN, EVALUAR VIABILIDAD',
      accion: 'EVALUAR (OPCIONAL)',
      accionBg: '#fef08a',
      accionColor: '#854d0e',
      bg: '#ca8a04',
      color: '#ffffff',
      softBg: '#fef9c3',
      softColor: '#a16207',
      nivel: 'EQUILIBRADA',
    };
  }
  return {
    texto: 'LA INVERSIÓN SUPERA AL BENEFICIO, REVISAR CONVENIENCIA',
    accion: 'NO TOMAR ACCIÓN',
    accionBg: '#fee2e2',
    accionColor: '#b91c1c',
    bg: '#dc2626',
    color: '#ffffff',
    softBg: '#fee2e2',
    softColor: '#b91c1c',
    nivel: 'BAJA PRIORIDAD',
  };
}

const getDecisionBadgeStyle = (decision) => {
  switch (decision) {
    case 'Adoptar':
    case 'Implementar':
      return { backgroundColor: '#dcfce7', color: '#15803d' };
    case 'Explorar':
    case 'Evaluar':
      return { backgroundColor: '#dbeafe', color: '#1d4ed8' };
    case 'Postergar':
      return { backgroundColor: '#fef3c7', color: '#b45309' };
    case 'Descartar':
      return { backgroundColor: '#f1f5f9', color: '#64748b' };
    default:
      return { backgroundColor: '#eff6ff', color: '#1d4ed8' };
  }
};

const DetailSeccion = ({ titulo, children, ultima }) => (
  <div style={{ marginBottom: ultima ? 0 : '28px', paddingBottom: ultima ? 0 : '28px', borderBottom: ultima ? 'none' : '1px solid var(--border-color)' }}>
    <h4 style={{ color: '#64748b', marginBottom: '16px', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{titulo}</h4>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px' }}>
      {children}
    </div>
  </div>
);

const DetailCampo = ({ label, valor, ancho }) => (
  <div style={{ gridColumn: ancho === 'full' ? '1 / -1' : 'auto' }}>
    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>{label}</div>
    <div style={{ fontSize: '14px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>{valor || <span style={{ color: '#cbd5e1' }}>-</span>}</div>
  </div>
);

/**
 * Módulo "Matriz de Oportunidades" adaptada al formulario PAU/04-A2 (Rev. 03 - 20.feb.2026)
 * y a la Cláusula 6.1.3 de la norma ISO 9001:2026.
 */
export default function OpportunitiesMatrix({
  opportunities,
  allRisks,
  loading,
  filterYear,
  setFilterYear,
  filterSector,
  setFilterSector,
  sectores,
  concesiones,
  isSGI,
  userSector,
  userPeaje,
  userSectorDisplay,
  userEmail,
  canEdit,
  onReload,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandText, setExpandText] = useState(false);
  const [filterPeaje, setFilterPeaje] = useState('Todos');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'form' | 'detail'

  useEffect(() => {
    setFilterPeaje('Todos');
  }, [isSGI, userSector, userPeaje]);
  const [selectedOpp, setSelectedOpp] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showCriteria, setShowCriteria] = useState(false);
  const [manualRiskMode, setManualRiskMode] = useState(false);

  const lockedConcesion = (() => {
    if (isSGI) return '';
    if (userPeaje) {
      const fromPeaje = getConcesionForPeaje(userPeaje);
      if (fromPeaje) return fromPeaje;
    }
    const u = (userSector || '').toLowerCase();
    if (u.includes('svia')) return 'SVIA';
    if (u.includes('balp') || u.includes('alp')) return 'BALP';
    return '';
  })();

  const hasValidSector = isSGI || (Boolean(userSector) && userSector !== 'Pendiente de Asignación');

  const availablePeajesForFilter = (() => {
    if (!isSGI && userPeaje) return PEAJES_AUBASA.filter((p) => matchesPeajeName(userPeaje, p.value));
    const uNorm = (isSGI ? filterSector : (userSector || '')).toLowerCase();
    if (uNorm.includes('svia')) return PEAJES_AUBASA.filter((p) => p.concesion === 'SVIA');
    if (uNorm.includes('balp') || uNorm.includes('alp')) return PEAJES_AUBASA.filter((p) => p.concesion === 'BALP');
    return PEAJES_AUBASA;
  })();

  const countWithoutPeaje = opportunities.filter((o) => !(o.peaje || o.sitio)).length;
  const countForPeaje = (peajeVal) =>
    opportunities.filter((o) => Boolean(o.peaje || o.sitio) && matchesPeajeName(peajeVal, o.peaje || o.sitio)).length;

  const filteredOpps = opportunities.filter((o) => {
    const text = `${o.oportunidad || o.riesgo || ''} ${o.impactoEsperado || o.consecuencias || ''} ${o.proceso || ''} ${o.sector || ''} ${o.peaje || o.sitio || ''} ${o.concesion || ''} ${o.creadoPor || ''}`.toLowerCase();
    const matchesSearch = text.includes(searchTerm.toLowerCase());
    const itemPeaje = o.peaje || o.sitio || '';
    const matchesPeajeFilter = filterPeaje === 'Todos'
      ? true
      : filterPeaje === '__SIN_PEAJE__'
        ? !itemPeaje
        : (Boolean(itemPeaje) && matchesPeajeName(filterPeaje, itemPeaje));
    return matchesSearch && matchesPeajeFilter;
  });

  const stats = {
    total: filteredOpps.length,
    prioritarias: filteredOpps.filter((o) => calcularRelacionBeneficioInversion(o.impactoBeneficio ?? o.impacto, o.nivelInversion ?? o.probabilidad) >= 150).length,
    conRiesgo: filteredOpps.filter((o) => (o.tieneRiesgoAsociado || 'No').toLowerCase() === 'sí' || (o.tieneRiesgoAsociado || '').toLowerCase() === 'si').length,
    adoptadas: filteredOpps.filter((o) => ['Adoptar', 'Implementar', 'ADOPTAR'].includes(o.decision)).length,
  };

  const abrirFormularioNuevo = () => {
    if (!hasValidSector) return;
    setManualRiskMode(false);
    const defaultPeaje = !isSGI && userPeaje
      ? userPeaje
      : (filterPeaje !== 'Todos' && filterPeaje !== '__SIN_PEAJE__' ? filterPeaje : '');
    const defaultConcesion = !isSGI ? lockedConcesion : (defaultPeaje ? getConcesionForPeaje(defaultPeaje) : '');
    setSelectedOpp({
      tipo: 'Oportunidad',
      año: filterYear,
      sector: !isSGI ? userSector : '',
      concesion: defaultConcesion,
      peaje: defaultPeaje,
      sitio: defaultPeaje,
      proceso: '',
      origen: 'Desempeño de Procesos / Indicadores',
      oportunidad: '',
      impactoEsperado: '',
      nivelInversion: 2,
      impactoBeneficio: 4,
      tieneRiesgoAsociado: 'No',
      riesgoAsociadoId: 'NO',
      decision: 'Evaluar',
      planAccion: '',
      responsable: '',
      fechaImplementacion: '',
      estado: 'En Evaluación',
      eficacia: '',
      observacionesEficacia: '',
    });
    setViewMode('form');
  };

  const abrirEdicion = (opp) => {
    const normalized = {
      ...opp,
      tipo: 'Oportunidad',
      oportunidad: opp.oportunidad || opp.riesgo || '',
      impactoEsperado: opp.impactoEsperado || opp.consecuencias || '',
      nivelInversion: Number(opp.nivelInversion ?? opp.probabilidad ?? 2),
      impactoBeneficio: Number(opp.impactoBeneficio ?? opp.impacto ?? 4),
      tieneRiesgoAsociado: opp.tieneRiesgoAsociado || 'No',
      riesgoAsociadoId: opp.riesgoAsociadoId || 'NO',
      decision: opp.decision || 'Evaluar',
      estado: opp.estado || 'En Evaluación',
    };
    const isKnownRisk = allRisks.some((r) => r.id === normalized.riesgoAsociadoId);
    setManualRiskMode(normalized.tieneRiesgoAsociado === 'Sí' && Boolean(normalized.riesgoAsociadoId) && !isKnownRisk);
    setSelectedOpp(normalized);
    setViewMode('form');
  };

  const handleSave = (e) => {
    e.preventDefault();
    const targetSector = !isSGI ? (selectedOpp.sector || userSector) : selectedOpp.sector;
    const targetConcesion = !isSGI && lockedConcesion ? lockedConcesion : selectedOpp.concesion;
    const targetPeaje = !isSGI && userPeaje ? (selectedOpp.peaje || userPeaje) : (selectedOpp.peaje || '');
    const targetSitio = !isSGI && userPeaje ? (selectedOpp.sitio || userPeaje) : (selectedOpp.sitio || '');

    if (!canEdit(targetSector, targetConcesion, targetPeaje || targetSitio)) {
      alert('No tienes permisos para guardar oportunidades fuera de tu sector asignado.');
      return;
    }

    setSaving(true);
    const ratio = calcularRelacionBeneficioInversion(selectedOpp.impactoBeneficio, selectedOpp.nivelInversion);
    const analisis = getAnalisisRelacion(ratio);
    const payload = {
      ...selectedOpp,
      sector: targetSector,
      concesion: targetConcesion,
      ...(targetPeaje ? { peaje: targetPeaje } : {}),
      ...(targetSitio ? { sitio: targetSitio } : {}),
      creadoPor: selectedOpp.creadoPor || userEmail || '',
      tipo: 'Oportunidad',
      // Mantiene compatibilidad de lectura con ChatbotWidget u otros consumidores de sgi_risks
      riesgo: selectedOpp.oportunidad,
      consecuencias: selectedOpp.impactoEsperado,
      relacionBeneficioInversion: ratio,
      analisisRelacion: analisis.texto,
      riesgoAsociadoId: selectedOpp.tieneRiesgoAsociado === 'Sí' ? (selectedOpp.riesgoAsociadoId || '').trim() : 'NO',
    };

    guardarRiesgo(payload)
      .then(() => {
        onReload();
        setViewMode('table');
      })
      .catch((err) => alert('Error al guardar la oportunidad: ' + err.message))
      .finally(() => setSaving(false));
  };

  const handleDelete = (opp) => {
    if (!window.confirm(`¿Eliminar la oportunidad ${opp.id}? Esta acción no se puede deshacer.`)) return;
    eliminarRiesgo(opp.id)
      .then(onReload)
      .catch((err) => alert('Error al eliminar: ' + err.message));
  };

  const exportPDF = () => {
    const doc = new jsPDF('landscape', 'mm', 'a3');
    doc.setFontSize(16);
    doc.setTextColor(0, 51, 160);
    doc.text('AUBASA - PAU/04-A2 Gestión de Riesgos y Oportunidades', 14, 18);

    doc.setFontSize(11);
    doc.setTextColor(51, 65, 85);
    doc.text('Matriz de Identificación, Análisis, Evaluación y Priorización de Oportunidades (ISO 9001:2026 - Cláusula 6.1.3)', 14, 25);

    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Código: PAU/04-A2 | Revisión: 03 | Fecha Doc.: 20.feb.2026 | Año Matriz: ${filterYear} | Sector: ${isSGI ? filterSector : (userSectorDisplay || userSector)} | Exportado: ${new Date().toLocaleDateString()}`, 14, 31);

    const tableColumn = [
      '#',
      'ID',
      'Área / Sector',
      'ID Oportunidad (¿Qué debería pasar?)',
      'Impacto + Esperado',
      'Nivel Inv.',
      'Impacto / Benef.',
      'Rel. Benef./Inv.',
      'Análisis Relación Beneficio / Inversión',
      '¿Riesgo Asoc.?',
      'N° Riesgo Asoc.',
      'Decisión',
      'Plan de Acción / Resp.',
    ];

    const tableRows = filteredOpps.map((item, idx) => {
      const inv = Number(item.nivelInversion ?? item.probabilidad ?? 1);
      const ben = Number(item.impactoBeneficio ?? item.impacto ?? 1);
      const ratio = calcularRelacionBeneficioInversion(ben, inv);
      const analisis = getAnalisisRelacion(ratio);
      const tieneRiesgo = item.tieneRiesgoAsociado || 'No';

      return [
        `${idx + 1}`,
        item.id,
        `${item.sector || '-'}${item.concesion ? ` (${item.concesion})` : ''}`,
        item.oportunidad || item.riesgo || '-',
        item.impactoEsperado || item.consecuencias || '-',
        `${inv}`,
        `${ben}`,
        `${ratio}%`,
        analisis.texto,
        tieneRiesgo,
        tieneRiesgo === 'Sí' ? (item.riesgoAsociadoId || '-') : 'NO',
        item.decision || 'Evaluar',
        `${item.planAccion || '-'}${item.responsable ? `\nResp: ${item.responsable}` : ''}`,
      ];
    });

    doc.autoTable({
      head: [tableColumn],
      body: tableRows,
      startY: 36,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.2, valign: 'middle' },
      headStyles: { fillColor: [0, 51, 160], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        5: { halign: 'center', fontStyle: 'bold', cellWidth: 16 },
        6: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
        7: { halign: 'center', fontStyle: 'bold', cellWidth: 20 },
        8: { fontStyle: 'bold', cellWidth: 58 },
        9: { halign: 'center', cellWidth: 18 },
        10: { halign: 'center', cellWidth: 24 },
        11: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 8) {
          const item = filteredOpps[data.row.index];
          if (item) {
            const ratio = calcularRelacionBeneficioInversion(
              item.impactoBeneficio ?? item.impacto ?? 1,
              item.nivelInversion ?? item.probabilidad ?? 1
            );
            const analisis = getAnalisisRelacion(ratio);
            data.cell.styles.fillColor = analisis.softBg;
            data.cell.styles.textColor = analisis.softColor;
          }
        }
      },
    });

    doc.save(`AUBASA_PAU04_A2_Matriz_Oportunidades_${filterYear}.pdf`);
  };

  const renderLinkedRiskInfo = (riesgoId) => {
    if (!riesgoId || riesgoId === 'NO') return null;
    const found = allRisks.find((r) => r.id === riesgoId);
    if (!found) return null;
    return (
      <div style={{ marginTop: '6px', padding: '8px 12px', backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '6px', fontSize: '12px', color: '#9a3412' }}>
        <strong>Riesgo vinculado ({found.id}):</strong> {found.riesgo} <em>({found.sector})</em>
      </div>
    );
  };

  if (viewMode === 'form' && selectedOpp) {
    const ratioPreview = calcularRelacionBeneficioInversion(selectedOpp.impactoBeneficio, selectedOpp.nivelInversion);
    const analisisPreview = getAnalisisRelacion(ratioPreview);

    return (
      <div className="glass animate-fade-in delay-1" style={{ padding: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ margin: 0, color: 'var(--accent-color)' }}>
              {selectedOpp.id ? `Editar Oportunidad: ${selectedOpp.id}` : 'Nueva Oportunidad (PAU/04-A2)'}
            </h3>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              ISO 9001:2026 · Cláusula 6.1.3 Gestión de Oportunidades · Rev. 03 (20.feb.2026)
            </span>
          </div>
          <div className="badge" style={{ backgroundColor: '#e2e8f0', color: '#475569', fontSize: '14px' }}>
            Año Matriz: <strong>{selectedOpp.año}</strong>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          {/* SECCIÓN 1: IDENTIFICACIÓN Y ANÁLISIS */}
          <div style={{ gridColumn: '1 / -1' }}>
            <h4 style={{ borderBottom: '2px solid #86efac', paddingBottom: '8px', marginBottom: '10px', color: '#15803d', fontSize: '14px', textTransform: 'uppercase' }}>
              1. Sector, Peaje e Identificación de la Oportunidad
            </h4>
            {!isSGI && userPeaje ? (
              <div style={{ padding: '10px 14px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', fontSize: '12.5px', color: '#166534' }}>
                <strong>Asignación automática por usuario:</strong> Se registrará en <strong>{userSector}</strong> · Concesión <strong>{lockedConcesion || getConcesionForPeaje(userPeaje)}</strong> · Peaje <strong>{userPeaje}</strong>.
              </div>
            ) : (
              <div style={{ padding: '10px 14px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '12px', color: '#475569' }}>
                Seleccioná primero el <strong>Sector</strong>, la <strong>Concesión</strong> y (si corresponde) el <strong>Peaje / Base Operativa</strong> antes de detallar la oportunidad.
              </div>
            )}
          </div>

          <div>
            <label className="form-label">Área / Sector (controla permisos de visualización y edición)</label>
            <select
              className="form-control"
              value={!isSGI ? (selectedOpp.sector || userSector || '') : (selectedOpp.sector || '')}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, sector: e.target.value })}
              disabled={!isSGI}
              required
            >
              {!isSGI ? (
                <option value={selectedOpp.sector || userSector || ''}>{userSectorDisplay || selectedOpp.sector || userSector || 'Sin sector asignado'}</option>
              ) : (
                <>
                  <option value="">Seleccionar...</option>
                  {Array.from(new Set([
                    ...sectores.filter((s) => s !== 'Todos'),
                    ...(selectedOpp.sector ? [selectedOpp.sector] : []),
                  ])).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </>
              )}
            </select>
          </div>

          <div>
            <label className="form-label">Concesión</label>
            <select
              className="form-control"
              value={!isSGI && lockedConcesion ? lockedConcesion : (selectedOpp.concesion || '')}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, concesion: e.target.value })}
              disabled={!isSGI && Boolean(lockedConcesion)}
            >
              {(!isSGI && lockedConcesion) ? (
                <option value={lockedConcesion}>{lockedConcesion}</option>
              ) : (
                <>
                  <option value="">Todas / No aplica</option>
                  {concesiones.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </>
              )}
            </select>
          </div>

          <div>
            <label className="form-label">Peaje / Base Operativa (Opcional)</label>
            <select
              className="form-control"
              value={(!isSGI && userPeaje) ? userPeaje : (selectedOpp.peaje || selectedOpp.sitio || '')}
              onChange={(e) => {
                const val = e.target.value;
                const autoConc = val ? getConcesionForPeaje(val) : '';
                setSelectedOpp({
                  ...selectedOpp,
                  peaje: val,
                  sitio: val,
                  ...(!lockedConcesion && autoConc ? { concesion: autoConc } : {}),
                });
              }}
              disabled={!isSGI && Boolean(userPeaje)}
            >
              {(!isSGI && userPeaje) ? (
                <option value={userPeaje}>{userPeaje}</option>
              ) : (
                <>
                  <option value="">General / Todos los peajes</option>
                  {PEAJES_AUBASA.filter((p) => {
                    const activeConc = (!isSGI && lockedConcesion) ? lockedConcesion : selectedOpp.concesion;
                    return !activeConc || activeConc === 'BALP-SVIA' || p.concesion === activeConc;
                  }).map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </>
              )}
            </select>
          </div>

          <div>
            <label className="form-label">Proceso Relacionado</label>
            <input
              type="text"
              className="form-control"
              placeholder="Ej: Compras y Proveedores, Peaje, SGI..."
              value={selectedOpp.proceso || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, proceso: e.target.value })}
            />
          </div>

          <div>
            <label className="form-label">Fuente / Origen (ISO 9001:2026 Cláusula 6.1.3)</label>
            <select
              className="form-control"
              value={selectedOpp.origen || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, origen: e.target.value })}
            >
              {ORIGEN_OPORTUNIDAD_OPCIONES.map((orig) => (
                <option key={orig} value={orig}>{orig}</option>
              ))}
            </select>
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">ID Oportunidad (¿Qué debería pasar?)</label>
            <textarea
              className="form-control"
              rows="2"
              placeholder="Ej: Implementar un sistema digital de evaluación automática de proveedor..."
              value={selectedOpp.oportunidad || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, oportunidad: e.target.value })}
              required
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Impacto + Esperado (¿Cuál es el Impacto positivo?)</label>
            <textarea
              className="form-control"
              rows="2"
              placeholder="Ej: Mejora desempeño de Compras, reducción de tiempos operativos, mayor seguridad vial..."
              value={selectedOpp.impactoEsperado || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, impactoEsperado: e.target.value })}
              required
            />
          </div>

          {/* SECCIÓN 2: EVALUACIÓN Y PRIORIZACIÓN */}
          <div style={{ gridColumn: '1 / -1', marginTop: '8px' }}>
            <h4 style={{ borderBottom: '2px solid #7dd3fc', paddingBottom: '8px', marginBottom: '8px', color: '#0369a1', fontSize: '14px', textTransform: 'uppercase' }}>
              2. Evaluación y Priorización (Relación Beneficio / Inversión)
            </h4>
          </div>

          <div>
            <label className="form-label">Nivel de Inversión (1 a 5)</label>
            <select
              className="form-control"
              value={selectedOpp.nivelInversion || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, nivelInversion: Number(e.target.value) })}
              required
            >
              {NIVEL_INVERSION_OPCIONES.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">Impacto o Beneficio (1 a 5)</label>
            <select
              className="form-control"
              value={selectedOpp.impactoBeneficio || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, impactoBeneficio: Number(e.target.value) })}
              required
            >
              {IMPACTO_BENEFICIO_OPCIONES.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '16px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Relación Beneficio / Inversión (Beneficio ÷ Inversión × 100)</div>
              <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a' }}>{ratioPreview}%</div>
            </div>
            <div style={{ flex: 1, minWidth: '260px', textAlign: 'right' }}>
              <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>Análisis y Regla de Acción (PAU/04-A2)</div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    backgroundColor: analisisPreview.accionBg,
                    color: analisisPreview.accionColor,
                    fontWeight: '800',
                    fontSize: '11px',
                    letterSpacing: '0.3px',
                  }}
                >
                  {analisisPreview.accion}
                </span>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    backgroundColor: analisisPreview.bg,
                    color: analisisPreview.color,
                    fontWeight: '700',
                    fontSize: '12px',
                    letterSpacing: '0.3px',
                  }}
                >
                  {analisisPreview.texto}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="form-label">¿Tiene un Riesgo Asociado?</label>
            <select
              className="form-control"
              value={selectedOpp.tieneRiesgoAsociado || 'No'}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedOpp({
                  ...selectedOpp,
                  tieneRiesgoAsociado: val,
                  riesgoAsociadoId: val === 'No' ? 'NO' : (selectedOpp.riesgoAsociadoId === 'NO' ? '' : selectedOpp.riesgoAsociadoId),
                });
              }}
              required
            >
              <option value="No">No</option>
              <option value="Sí">Sí</option>
            </select>
          </div>

          <div>
            <label className="form-label">N° de Riesgo Asociado</label>
            {selectedOpp.tieneRiesgoAsociado === 'Sí' ? (
              <div>
                {!manualRiskMode ? (
                  <select
                    className="form-control"
                    value={selectedOpp.riesgoAsociadoId || ''}
                    onChange={(e) => {
                      if (e.target.value === '__MANUAL__') {
                        setManualRiskMode(true);
                        setSelectedOpp({ ...selectedOpp, riesgoAsociadoId: '' });
                      } else {
                        setSelectedOpp({ ...selectedOpp, riesgoAsociadoId: e.target.value });
                      }
                    }}
                    required
                  >
                    <option value="">Seleccionar riesgo de la Matriz Operativa...</option>
                    {allRisks.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.id} — {(r.riesgo || '').slice(0, 70)}{(r.riesgo || '').length > 70 ? '...' : ''}
                      </option>
                    ))}
                    <option value="__MANUAL__">Otro (ingresar N° de riesgo manualmente)...</option>
                  </select>
                ) : (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ej: R-1787768813145"
                      value={selectedOpp.riesgoAsociadoId || ''}
                      onChange={(e) => setSelectedOpp({ ...selectedOpp, riesgoAsociadoId: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setManualRiskMode(false)}
                      title="Elegir de la lista de riesgos"
                    >
                      Lista
                    </button>
                  </div>
                )}
                {renderLinkedRiskInfo(selectedOpp.riesgoAsociadoId)}
              </div>
            ) : (
              <input type="text" className="form-control" value="NO" disabled />
            )}
          </div>

          <div>
            <label className="form-label">Decisión</label>
            <select
              className="form-control"
              value={selectedOpp.decision || 'Evaluar'}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, decision: e.target.value })}
              required
            >
              {DECISION_OPORTUNIDAD_PAU_OPCIONES.map((dec) => (
                <option key={dec} value={dec}>{dec}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">Estado de Implementación (ISO 9001:2026)</label>
            <select
              className="form-control"
              value={selectedOpp.estado || 'En Evaluación'}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, estado: e.target.value })}
            >
              {ESTADO_OPORTUNIDAD_OPCIONES.map((est) => (
                <option key={est} value={est}>{est}</option>
              ))}
            </select>
          </div>

          {/* SECCIÓN 3: PLANIFICACIÓN Y SEGUIMIENTO */}
          <div style={{ gridColumn: '1 / -1', marginTop: '8px' }}>
            <h4 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '8px', color: '#64748b', fontSize: '14px', textTransform: 'uppercase' }}>
              3. Planificación de Acciones y Eficacia (Cláusula 6.1.3 ISO 9001:2026)
            </h4>
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Plan de Acción para Abordar la Oportunidad</label>
            <textarea
              className="form-control"
              rows="2"
              placeholder="Pasos, recursos necesarios o proyecto para aprovechar la oportunidad..."
              value={selectedOpp.planAccion || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, planAccion: e.target.value })}
            />
          </div>

          <div>
            <label className="form-label">Responsable</label>
            <input
              type="text"
              className="form-control"
              placeholder="Responsable de la implementación..."
              value={selectedOpp.responsable || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, responsable: e.target.value })}
            />
          </div>

          <div>
            <label className="form-label">Fecha Prevista de Implementación</label>
            <input
              type="date"
              className="form-control"
              value={selectedOpp.fechaImplementacion || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, fechaImplementacion: e.target.value })}
            />
          </div>

          <div>
            <label className="form-label">Evaluación de Eficacia</label>
            <select
              className="form-control"
              value={selectedOpp.eficacia || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, eficacia: e.target.value })}
            >
              <option value="">Pendiente...</option>
              <option value="Eficaz">Eficaz (Beneficio logrado)</option>
              <option value="Parcialmente Eficaz">Parcialmente Eficaz</option>
              <option value="No Eficaz">No Eficaz</option>
            </select>
          </div>

          <div>
            <label className="form-label">Observaciones / Evidencia de Beneficio</label>
            <input
              type="text"
              className="form-control"
              placeholder="Evidencia o resultado obtenido..."
              value={selectedOpp.observacionesEficacia || ''}
              onChange={(e) => setSelectedOpp({ ...selectedOpp, observacionesEficacia: e.target.value })}
            />
          </div>

          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setViewMode('table')}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar Oportunidad'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (viewMode === 'detail' && selectedOpp) {
    const inv = Number(selectedOpp.nivelInversion ?? selectedOpp.probabilidad ?? 1);
    const ben = Number(selectedOpp.impactoBeneficio ?? selectedOpp.impacto ?? 1);
    const ratio = calcularRelacionBeneficioInversion(ben, inv);
    const analisis = getAnalisisRelacion(ratio);

    return (
      <div className="glass animate-fade-in delay-1" style={{ padding: '32px', maxWidth: '920px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, color: 'var(--accent-color)' }}>{selectedOpp.id}</h3>
              <span className="badge" style={{ backgroundColor: '#dcfce7', color: '#15803d' }}>Oportunidad · PAU/04-A2</span>
              <span className="badge" style={{ backgroundColor: '#e2e8f0', color: '#475569' }}>Año {selectedOpp.año}</span>
              <span className="badge" style={getDecisionBadgeStyle(selectedOpp.decision)}>{selectedOpp.decision || 'Evaluar'}</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {selectedOpp.sector && <span className="badge" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8' }}>Área: {selectedOpp.sector}</span>}
              {selectedOpp.concesion && <span className="badge" style={{ backgroundColor: '#f0fdf4', color: '#15803d' }}>Concesión: {selectedOpp.concesion}</span>}
              {(selectedOpp.peaje || selectedOpp.sitio) && <span className="badge" style={{ backgroundColor: '#e0f2fe', color: '#0369a1' }}>Peaje: {selectedOpp.peaje || selectedOpp.sitio}</span>}
              {selectedOpp.proceso && <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>Proceso: {selectedOpp.proceso}</span>}
              {selectedOpp.origen && <span className="badge" style={{ backgroundColor: '#f5f3ff', color: '#6d28d9' }}>{selectedOpp.origen}</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {canEdit(selectedOpp.sector, selectedOpp.concesion, selectedOpp.peaje || selectedOpp.sitio) && (
              <button className="btn btn-secondary" onClick={() => abrirEdicion(selectedOpp)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Edit2 size={16} /> Editar
              </button>
            )}
            <button className="btn btn-secondary" onClick={() => setViewMode('table')}>Cerrar</button>
          </div>
        </div>

        <DetailSeccion titulo="1. Identificación y Análisis de la Oportunidad">
          <DetailCampo label="ID Oportunidad (¿Qué debería pasar?)" valor={selectedOpp.oportunidad || selectedOpp.riesgo} ancho="full" />
          <DetailCampo label="Impacto + Esperado (¿Cuál es el Impacto?)" valor={selectedOpp.impactoEsperado || selectedOpp.consecuencias} ancho="full" />
          <DetailCampo label="Nivel de Inversión" valor={NIVEL_INVERSION_OPCIONES.find((o) => o.value === inv)?.label || inv} />
          <DetailCampo label="Impacto o Beneficio" valor={IMPACTO_BENEFICIO_OPCIONES.find((o) => o.value === ben)?.label || ben} />
        </DetailSeccion>

        <DetailSeccion titulo="2. Evaluación y Priorización (PAU/04-A2)">
          <DetailCampo label="Relación Beneficio / Inversión" valor={<strong style={{ fontSize: '18px' }}>{ratio}%</strong>} />
          <div>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Análisis y Regla de Acción</div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
              <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: '999px', backgroundColor: analisis.accionBg, color: analisis.accionColor, fontWeight: '800', fontSize: '10.5px', letterSpacing: '0.3px' }}>
                {analisis.accion}
              </span>
              <span style={{ display: 'inline-block', padding: '6px 12px', borderRadius: '6px', backgroundColor: analisis.bg, color: analisis.color, fontWeight: '700', fontSize: '12px' }}>
                {analisis.texto}
              </span>
            </div>
          </div>
          <DetailCampo label="¿Tiene un Riesgo Asociado?" valor={selectedOpp.tieneRiesgoAsociado || 'No'} />
          <DetailCampo label="N° de Riesgo Asociado" valor={selectedOpp.tieneRiesgoAsociado === 'Sí' ? selectedOpp.riesgoAsociadoId : 'NO'} />
          {selectedOpp.tieneRiesgoAsociado === 'Sí' && (
            <div style={{ gridColumn: '1 / -1' }}>{renderLinkedRiskInfo(selectedOpp.riesgoAsociadoId)}</div>
          )}
        </DetailSeccion>

        <DetailSeccion titulo="3. Planificación y Seguimiento (ISO 9001:2026 - Cláusula 6.1.3)" ultima>
          <DetailCampo label="Decisión" valor={selectedOpp.decision || 'Evaluar'} />
          <DetailCampo label="Estado" valor={selectedOpp.estado || 'En Evaluación'} />
          <DetailCampo label="Plan de Acción" valor={selectedOpp.planAccion} ancho="full" />
          <DetailCampo label="Responsable" valor={selectedOpp.responsable} />
          <DetailCampo label="Fecha Prevista" valor={selectedOpp.fechaImplementacion} />
          <DetailCampo label="Evaluación de Eficacia" valor={selectedOpp.eficacia} />
          <DetailCampo label="Observaciones / Evidencia" valor={selectedOpp.observacionesEficacia} />
        </DetailSeccion>
      </div>
    );
  }

  return (
    <>
      <div className="module-header animate-fade-in">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0 }}>Matriz de Oportunidades</h2>
            <span className="badge" style={{ backgroundColor: '#dcfce7', color: '#15803d', fontSize: '12px', fontWeight: '700' }}>
              PAU/04-A2 · Rev. 03 (20.feb.2026)
            </span>
            <span className="badge" style={{ backgroundColor: '#e0f2fe', color: '#0369a1', fontSize: '12px', fontWeight: '700' }}>
              ISO 9001:2026 · Cláusula 6.1.3
            </span>
          </div>
          <p>Identificación, Análisis, Evaluación y Priorización de Oportunidades — Relación Beneficio / Inversión</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary"
            onClick={() => setShowCriteria(!showCriteria)}
            style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', color: '#475569' }}
            title="Ver criterios de puntuación PAU/04-A2"
          >
            <HelpCircle size={18} /> Criterios
          </button>
          <button
            className="btn btn-secondary"
            onClick={exportPDF}
            style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', color: '#475569' }}
          >
            <Download size={18} /> Exportar Matriz PDF
          </button>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(Number(e.target.value))}
            className="form-control"
            style={{ width: '100px', fontWeight: 'bold' }}
          >
            <option value={2025}>2025</option>
            <option value={2026}>2026</option>
            <option value={2027}>2027</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={abrirFormularioNuevo}
            disabled={!hasValidSector}
            title={!hasValidSector ? 'Tu usuario todavía no tiene un sector asignado' : undefined}
          >
            <Plus size={18} /> Nueva Oportunidad
          </button>
        </div>
      </div>

      {/* KPI SUMMARY STRIP */}
      <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <div className="glass" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: '#e0f2fe', color: '#0284c7', padding: '10px', borderRadius: '10px' }}>
            <Lightbulb size={20} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Total Oportunidades</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>{stats.total}</div>
          </div>
        </div>
        <div className="glass" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: '#dcfce7', color: '#16a34a', padding: '10px', borderRadius: '10px' }}>
            <TrendingUp size={20} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Prioritarias (≥ 150%)</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: '#15803d' }}>{stats.prioritarias}</div>
          </div>
        </div>
        <div className="glass" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: '#fff7ed', color: '#ea580c', padding: '10px', borderRadius: '10px' }}>
            <AlertTriangle size={20} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Con Riesgo Asociado</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: '#c2410c' }}>{stats.conRiesgo}</div>
          </div>
        </div>
        <div className="glass" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: '#f0fdf4', color: '#15803d', padding: '10px', borderRadius: '10px' }}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Adoptadas / Impl.</div>
            <div style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>{stats.adoptadas}</div>
          </div>
        </div>
      </div>

      {/* CRITERIOS PAU/04-A2 DESPLEGABLE */}
      {showCriteria && (
        <div className="glass animate-fade-in" style={{ padding: '20px', marginBottom: '20px', backgroundColor: '#f8fafc' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
            <div>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#15803d' }}>Nivel de Inversión (1 a 5)</h4>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#475569', lineHeight: '1.7' }}>
                {NIVEL_INVERSION_OPCIONES.map((o) => <li key={o.value}>{o.label}</li>)}
              </ul>
            </div>
            <div>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#0369a1' }}>Impacto o Beneficio (1 a 5)</h4>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#475569', lineHeight: '1.7' }}>
                {IMPACTO_BENEFICIO_OPCIONES.map((o) => <li key={o.value}>{o.label}</li>)}
              </ul>
            </div>
            <div>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#0f172a' }}>Relación Beneficio / Inversión</h4>
              <p style={{ fontSize: '12px', color: '#475569', margin: '0 0 8px 0' }}>
                Fórmula: <code>(Impacto o Beneficio ÷ Nivel de Inversión) × 100</code>
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px' }}>
                <span style={{ padding: '4px 8px', borderRadius: '4px', backgroundColor: '#16a34a', color: '#fff', fontWeight: '700' }}>≥ 150% [SÍ · ACCIÓN PRIORITARIA]: Se multiplica la inversión, se debería tratar</span>
                <span style={{ padding: '4px 8px', borderRadius: '4px', backgroundColor: '#0d9488', color: '#fff', fontWeight: '700' }}>101% - 149% [SÍ · SEGÚN RECURSOS]: Beneficio superior, planificar según presupuesto</span>
                <span style={{ padding: '4px 8px', borderRadius: '4px', backgroundColor: '#ca8a04', color: '#fff', fontWeight: '700' }}>100% [EVALUAR · OPCIONAL]: Beneficio equivalente, evaluar viabilidad estratégica</span>
                <span style={{ padding: '4px 8px', borderRadius: '4px', backgroundColor: '#dc2626', color: '#fff', fontWeight: '700' }}>&lt; 100% [NO TOMAR ACCIÓN]: Inversión supera al beneficio, postergar o descartar</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TABLA PAU/04-A2 */}
      <div className="glass table-container animate-fade-in delay-1">
        <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: '260px' }}>
              <Search size={18} style={{ position: 'absolute', top: '10px', left: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                placeholder="Buscar oportunidad, área o impacto..."
                className="form-control"
                style={{ paddingLeft: '36px' }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select className="form-control" value={filterYear} onChange={(e) => setFilterYear(Number(e.target.value))} style={{ width: '120px' }}>
                <option value={2025}>Año 2025</option>
                <option value={2026}>Año 2026</option>
                <option value={2027}>Año 2027</option>
              </select>
              <select
                className="form-control"
                value={isSGI ? filterSector : (userSector || '')}
                onChange={(e) => setFilterSector(e.target.value)}
                disabled={!isSGI}
              >
                {isSGI && <option value="Todos">Todos los Sectores</option>}
                {!isSGI && <option value={userSector}>{userSectorDisplay || userSector}</option>}
                {isSGI && sectores.filter((s) => s !== 'Todos').map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select
                className="form-control"
                value={filterPeaje}
                onChange={(e) => setFilterPeaje(e.target.value)}
                title="Filtrar por Peaje / Base Operativa"
              >
                {(!isSGI && userPeaje) ? (
                  <>
                    <option value="Todos">{userPeaje} + Generales ({opportunities.length})</option>
                    <option value={userPeaje}>Solo Peaje: {userPeaje} ({countForPeaje(userPeaje)})</option>
                  </>
                ) : (
                  <>
                    <option value="Todos">Todos los Peajes / Bases ({opportunities.length})</option>
                    <option value="__SIN_PEAJE__">Sin peaje asignado / Generales ({countWithoutPeaje})</option>
                    {availablePeajesForFilter.map((p) => (
                      <option key={p.value} value={p.value}>{p.label} ({countForPeaje(p.value)})</option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              Tocá una fila o <strong>👁️</strong> para ver la ficha completa
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setExpandText(!expandText)}
              style={{ fontSize: '12px', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: expandText ? '#dcfce7' : '#fff', border: '1px solid #cbd5e1', color: expandText ? '#15803d' : '#334155' }}
            >
              {expandText ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              {expandText ? 'Vista compacta' : 'Ver textos completos'}
            </button>
          </div>
        </div>

        <div style={{ overflow: 'auto', maxHeight: '65vh' }}>
        <table className="data-table" style={{ minWidth: '1550px' }}>
          <thead>
            <tr>
              <th colSpan="5" style={{ backgroundColor: '#dcfce7', color: '#14532d', textAlign: 'center', fontSize: '12px', letterSpacing: '0.5px', borderBottom: '2px solid #86efac' }}>
                IDENTIFICACIÓN Y ANÁLISIS DE LAS OPORTUNIDADES
              </th>
              <th colSpan="6" style={{ backgroundColor: '#e0f2fe', color: '#0c4a6e', textAlign: 'center', fontSize: '12px', letterSpacing: '0.5px', borderBottom: '2px solid #7dd3fc' }}>
                EVALUACIÓN Y PRIORIZACIÓN DE OPORTUNIDADES
              </th>
              <th style={{ backgroundColor: '#f8fafc', position: 'sticky', right: 0 }}></th>
            </tr>
            <tr>
              <th style={{ width: '90px' }}># / ID</th>
              <th style={{ width: '160px' }}>Área / Sector</th>
              <th style={{ width: '240px' }}>ID Oportunidad (¿Qué debería pasar?)</th>
              <th style={{ width: '190px' }}>Impacto + Esperado (¿Cuál es el Impacto?)</th>
              <th style={{ textAlign: 'center', width: '95px' }}>Nivel de Inversión</th>
              <th style={{ textAlign: 'center', width: '95px' }}>Impacto o Beneficio</th>
              <th style={{ textAlign: 'center', width: '110px' }}>Relación Benef. / Inv.</th>
              <th style={{ width: '230px' }}>Análisis de la Relación Beneficio / Inversión</th>
              <th style={{ textAlign: 'center', width: '95px' }}>¿Tiene Riesgo Asoc.?</th>
              <th style={{ textAlign: 'center', width: '120px' }}>N° de Riesgo Asociado</th>
              <th style={{ textAlign: 'center', width: '110px' }}>Decisión</th>
              <th style={{ textAlign: 'right', width: '85px', position: 'sticky', right: 0, backgroundColor: 'white' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredOpps.map((o, idx) => {
              const inv = Number(o.nivelInversion ?? o.probabilidad ?? 1);
              const ben = Number(o.impactoBeneficio ?? o.impacto ?? 1);
              const ratio = calcularRelacionBeneficioInversion(ben, inv);
              const analisis = getAnalisisRelacion(ratio);
              const tieneRiesgo = o.tieneRiesgoAsociado || 'No';

              return (
                <tr key={o.id} onClick={() => { setSelectedOpp(o); setViewMode('detail'); }} style={{ cursor: 'pointer' }}>
                  <td>
                    <div style={{ fontWeight: '700', color: '#0f172a', fontSize: '12px' }}>#{idx + 1}</div>
                    <div style={{ fontWeight: '600', color: 'var(--accent-color)', fontSize: '11px' }}>{o.id}</div>
                  </td>
                  <td>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b' }}>{o.sector || '-'}</div>
                    {o.proceso && <div style={{ fontSize: '11px', color: '#64748b' }}>{o.proceso}</div>}
                    {o.concesion && <div style={{ fontSize: '11px', color: '#0369a1' }}>{o.concesion}</div>}
                    {(o.peaje || o.sitio) && (
                      <div style={{ marginTop: '3px' }}>
                        <span style={{ display: 'inline-block', padding: '1px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, backgroundColor: '#e0f2fe', color: '#0369a1' }}>
                          Peaje: {o.peaje || o.sitio}
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    <div
                      style={expandText
                        ? { maxWidth: '300px', whiteSpace: 'normal', lineHeight: '1.45' }
                        : { maxWidth: '240px', WebkitLineClamp: 3, display: '-webkit-box', WebkitBoxOrient: 'vertical', whiteSpace: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }
                      }
                      title={o.oportunidad || o.riesgo}
                    >
                      {o.oportunidad || o.riesgo}
                    </div>
                  </td>
                  <td>
                    <div
                      style={expandText
                        ? { maxWidth: '260px', fontSize: '12px', color: '#475569', whiteSpace: 'normal', lineHeight: '1.45' }
                        : { maxWidth: '190px', fontSize: '12px', color: '#475569', WebkitLineClamp: 3, display: '-webkit-box', WebkitBoxOrient: 'vertical', whiteSpace: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }
                      }
                      title={o.impactoEsperado || o.consecuencias}
                    >
                      {o.impactoEsperado || o.consecuencias}
                    </div>
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: '700', fontSize: '15px' }}>{inv}</td>
                  <td style={{ textAlign: 'center', fontWeight: '700', fontSize: '15px' }}>{ben}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{ fontWeight: '800', fontSize: '14px', color: '#0f172a' }}>{ratio}%</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: analisis.accionBg,
                          color: analisis.accionColor,
                          fontWeight: '800',
                          fontSize: '9.5px',
                          letterSpacing: '0.3px',
                        }}
                      >
                        {analisis.accion}
                      </span>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          backgroundColor: analisis.bg,
                          color: analisis.color,
                          fontWeight: '700',
                          fontSize: '11px',
                          lineHeight: '1.3',
                          whiteSpace: 'normal',
                        }}
                      >
                        {analisis.texto}
                      </span>
                    </div>
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: '600' }}>
                    {tieneRiesgo === 'Sí' ? (
                      <span style={{ color: '#ea580c' }}>Sí</span>
                    ) : (
                      <span style={{ color: '#64748b' }}>No</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center', fontSize: '12px' }}>
                    {tieneRiesgo === 'Sí' && o.riesgoAsociadoId && o.riesgoAsociadoId !== 'NO' ? (
                      <span className="badge" style={{ backgroundColor: '#fff7ed', color: '#c2410c', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Link2 size={12} /> {o.riesgoAsociadoId}
                      </span>
                    ) : (
                      <span style={{ color: '#94a3b8', fontWeight: '600' }}>NO</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="badge" style={getDecisionBadgeStyle(o.decision)}>
                      {o.decision || 'Evaluar'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', position: 'sticky', right: 0, backgroundColor: 'white', boxShadow: '-4px 0 6px -4px rgba(15,23,42,0.12)', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      className="btn btn-icon"
                      onClick={() => { setSelectedOpp(o); setViewMode('detail'); }}
                      title="Ver ficha completa de la oportunidad"
                      style={{ color: '#0284c7' }}
                    >
                      <Eye size={16} />
                    </button>
                    {canEdit(o.sector, o.concesion, o.peaje || o.sitio) ? (
                      <>
                        <button className="btn btn-icon" onClick={() => abrirEdicion(o)} title="Editar oportunidad">
                          <Edit2 size={16} />
                        </button>
                        {isSGI && (
                          <button className="btn btn-icon" onClick={() => handleDelete(o)} title="Eliminar definitivamente">
                            <Trash2 size={16} color="#dc2626" />
                          </button>
                        )}
                      </>
                    ) : (
                      <button className="btn btn-icon" disabled title="No tienes permisos para editar este sector">
                        <Lock size={16} color="#94a3b8" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!loading && filteredOpps.length === 0 && (
              <tr>
                <td colSpan="12" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-secondary)' }}>
                  {filterPeaje !== 'Todos' && filterPeaje !== '__SIN_PEAJE__' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                      <span>
                        Todavía no hay oportunidades asignadas al peaje <strong>{filterPeaje}</strong>. Las oportunidades sin peaje aparecen en <strong>Todos los Peajes / Bases</strong>.
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setFilterPeaje('Todos')}
                        style={{ fontSize: '12px', padding: '6px 14px' }}
                      >
                        Ver todos los peajes ({opportunities.length})
                      </button>
                    </div>
                  ) : (
                    <>No hay oportunidades registradas para los filtros seleccionados. Haz clic en <strong>+ Nueva Oportunidad</strong> para cargar la primera (PAU/04-A2).</>
                  )}
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan="12" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-secondary)' }}>
                  Cargando oportunidades...
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      <OpportunitiesHeatmap opportunities={filteredOpps} />
    </>
  );
}
