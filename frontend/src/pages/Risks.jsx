import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Search, Edit2, Lock, Plus, CheckCircle, AlertTriangle, AlertOctagon, Download, CheckSquare, Printer, Trash2, Eye, Maximize2, Minimize2 } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { listarRiesgos, guardarRiesgo, eliminarRiesgo } from '../lib/risksApi';
import { matchesUserSector, PEAJES_AUBASA, matchesPeajeName, getConcesionForPeaje } from '../lib/sectoresAubasa';
import RiskHeatmap from '../components/RiskHeatmap';

const SECTORES = [
  "Todos", "Gerencia de Operaciones", "Gerencia Comercial", "Asistencia Vial",
  "Mantenimiento", "SGI", "Recursos Humanos", "Sistemas", "Asuntos Legales", "Gerencia de Compras",
  "Centro de Control y Monitoreo"
];

const CONCESIONES = ["BALP", "SVIA", "BALP-SVIA"];

const PROBABILIDAD_OPCIONES = [
  { value: 1, label: 'Improbable' },
  { value: 2, label: 'Muy Poco Probable' },
  { value: 3, label: 'Poco Probable' },
  { value: 4, label: 'Probable' },
  { value: 5, label: 'Muy Probable' },
];

const IMPACTO_OPCIONES = [
  { value: 1, label: 'Insignificante' },
  { value: 2, label: 'Menor' },
  { value: 3, label: 'Moderado' },
  { value: 4, label: 'Mayor' },
  { value: 5, label: 'Extremo' },
];

const DECISION_RIESGO_OPCIONES = ["MITIGAR", "ACEPTAR", "EVITAR", "TRANSFERIR"];

// Bloque de lectura para la vista de detalle (clic en una fila): agrupa
// campos relacionados en secciones con títulos, en vez del formulario de
// edición con inputs, para que se lea como una ficha y no como un form vacío.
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


export default function Risks() {
  const { user, userRole, userSector, userPeaje, userSectorDisplay } = useAuth();
  const isSGI = userRole === 'SGI';
  const [activeTab, setActiveTab] = useState('matriz'); // 'matriz' or 'validacion'
  const [risks, setRisks] = useState([]);
  const [loadingRisks, setLoadingRisks] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandText, setExpandText] = useState(false);
  const [viewMode, setViewMode] = useState('table');
  const [selectedRisk, setSelectedRisk] = useState(null);
  const [filterYear, setFilterYear] = useState(2026);
  // Si no es SGI, forzar el filtro a su propio sector
  const [filterSector, setFilterSector] = useState(isSGI ? "Todos" : userSector);
  const [filterPeaje, setFilterPeaje] = useState("Todos");
  const [closureAlert, setClosureAlert] = useState(false);

  useEffect(() => {
    setFilterSector(isSGI ? "Todos" : userSector);
    setFilterPeaje("Todos");
  }, [isSGI, userSector, userPeaje]);

  const availablePeajesForFilter = (() => {
    if (!isSGI && userPeaje) return PEAJES_AUBASA.filter(p => matchesPeajeName(userPeaje, p.value));
    const uNorm = (isSGI ? filterSector : (userSector || '')).toLowerCase();
    if (uNorm.includes('svia')) return PEAJES_AUBASA.filter(p => p.concesion === 'SVIA');
    if (uNorm.includes('balp') || uNorm.includes('alp')) return PEAJES_AUBASA.filter(p => p.concesion === 'BALP');
    return PEAJES_AUBASA;
  })();

  // Validation Checklist State
  const [validationData, setValidationData] = useState({
    year: 2026,
    sindicato: false,
    usuarios: false,
    proveedores: false,
    emergencias: false,
    firmaJSGI: ''
  });
  const [validationError, setValidationError] = useState('');

  const cargarRiesgos = () => {
    setLoadingRisks(true);
    listarRiesgos()
      .then(setRisks)
      .catch(err => { console.error(err); setRisks([]); })
      .finally(() => setLoadingRisks(false));
  };

  useEffect(() => {
    cargarRiesgos();
  }, []);

  // Check closure alert
  useEffect(() => {
    const today = new Date();
    const isDecember = today.getMonth() === 11;
    if (isDecember && !isSGI) {
      const pendingClosure = risks.filter(r => r.tipo !== 'Oportunidad' && r.año === filterYear && matchesUserSector(userSector, userPeaje, r.sector, r.concesion, r.peaje || r.sitio) && !r.eficacia);
      if (pendingClosure.length > 0) {
        setClosureAlert(true);
      } else {
        setClosureAlert(false);
      }
    }
  }, [risks, filterYear, userSector, userPeaje, isSGI]);

  const matchesScopeWithoutPeaje = (r) => {
    const matchesYear = r.año === filterYear;
    const matchesSector = !isSGI
      ? matchesUserSector(userSector, userPeaje, r.sector, r.concesion, r.peaje || r.sitio)
      : (filterSector === "Todos"
          ? true
          : filterSector === "SGI"
            ? r.sector === "SGI"
            : (r.sector === filterSector || matchesUserSector(filterSector, '', r.sector, r.concesion, r.peaje || r.sitio)));
    return matchesYear && matchesSector;
  };

  const matchesScope = (r) => {
    if (!matchesScopeWithoutPeaje(r)) return false;
    const itemPeaje = r.peaje || r.sitio || '';
    if (filterPeaje === "Todos") return true;
    if (filterPeaje === "__SIN_PEAJE__") return !itemPeaje;
    return Boolean(itemPeaje) && matchesPeajeName(filterPeaje, itemPeaje);
  };

  const allRisksOnly = risks.filter(r => r.tipo !== 'Oportunidad');

  const risksInCurrentScope = allRisksOnly.filter(matchesScopeWithoutPeaje);
  const countWithoutPeaje = risksInCurrentScope.filter(r => !(r.peaje || r.sitio)).length;
  const countForPeaje = (peajeVal) =>
    risksInCurrentScope.filter(r => Boolean(r.peaje || r.sitio) && matchesPeajeName(peajeVal, r.peaje || r.sitio)).length;

  const filteredRisks = allRisksOnly.filter(r => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      (r.riesgo || '').toLowerCase().includes(q) ||
      (r.proceso || '').toLowerCase().includes(q) ||
      (r.peaje || r.sitio || '').toLowerCase().includes(q) ||
      (r.concesion || '').toLowerCase().includes(q) ||
      (r.creadoPor || '').toLowerCase().includes(q);
    return matchesSearch && matchesScope(r);
  });

  const canEdit = (sector, concesion, sitio) => {
    if (userRole === 'SGI') return true;
    return matchesUserSector(userSector, userPeaje, sector, concesion, sitio);
  };

  const [saving, setSaving] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaving(true);
    const lockedPeaje = !isSGI && userPeaje ? userPeaje : (selectedRisk?.peaje || selectedRisk?.sitio || '');
    const autoConcesion = lockedPeaje ? getConcesionForPeaje(lockedPeaje) : '';
    const payload = {
      ...selectedRisk,
      sector: !isSGI ? (selectedRisk?.sector || userSector) : selectedRisk?.sector,
      concesion: (!isSGI && autoConcesion) ? autoConcesion : (selectedRisk?.concesion || autoConcesion),
      peaje: lockedPeaje,
      sitio: lockedPeaje,
      creadoPor: selectedRisk?.creadoPor || user?.email || '',
    };
    guardarRiesgo(payload)
      .then(() => {
        cargarRiesgos();
        setViewMode('table');
      })
      .catch(err => alert('Error al guardar el riesgo: ' + err.message))
      .finally(() => setSaving(false));
  };

  const handleDelete = (risk) => {
    if (!window.confirm(`¿Eliminar el riesgo ${risk.id}? Esta acción no se puede deshacer.`)) return;
    eliminarRiesgo(risk.id)
      .then(cargarRiesgos)
      .catch(err => alert('Error al eliminar: ' + err.message));
  };

  const handleImageUpload = (e, callback) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        callback(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const validateAndPrintChecklist = () => {
    if (!validationData.sindicato || !validationData.usuarios || !validationData.proveedores || !validationData.emergencias) {
      setValidationError('Debe tildar todas las verificaciones para certificar que la matriz operativa cruzó variables estratégicas.');
      return;
    }
    if (!validationData.firmaJSGI) {
      setValidationError('Debe adjuntar la firma del JSGI para validar el checklist oficial.');
      return;
    }
    setValidationError('');
    window.print();
  };

  const getNivelBadge = (p, i) => {
    const n = p * i;
    let label = 'BAJA';
    let color = '#8dc63f';
    let bg = '#f0fdf4';
    if (n >= 15) { label = 'MUY ALTA'; color = '#ef4444'; bg = '#fef2f2'; }
    else if (n >= 10) { label = 'ALTA'; color = '#f97316'; bg = '#fff7ed'; }
    else if (n >= 6) { label = 'MEDIA'; color = '#eab308'; bg = '#fefce8'; }
    return <span className="badge" style={{backgroundColor: bg, color: color, fontSize: '11px'}}>{n} ({label})</span>;
  };
  
  const getReevaluarText = (p, i) => {
    const n = p * i;
    if (n > 9) return <span style={{color: '#dc2626', fontWeight: 'bold'}}>⚠️ REEVALUAR</span>;
    return <span style={{color: '#16a34a', fontWeight: '500'}}>NO REEVALUAR</span>;
  };

  // Regla de corte PAU/04 (Cláusula 6.1.2): PxI >= 10 obliga Plan de Acción
  const getAccionRequeridaBadge = (p, i) => {
    const n = (Number(p) || 0) * (Number(i) || 0);
    if (!n) return null;
    if (n >= 10) {
      return (
        <span style={{ display: 'inline-block', marginTop: '4px', padding: '2px 7px', borderRadius: '999px', fontSize: '9.5px', fontWeight: 800, backgroundColor: '#dc2626', color: '#ffffff', letterSpacing: '0.2px' }}>
          TOMAR ACCIÓN
        </span>
      );
    }
    if (n >= 6) {
      return (
        <span style={{ display: 'inline-block', marginTop: '4px', padding: '2px 7px', borderRadius: '999px', fontSize: '9.5px', fontWeight: 700, backgroundColor: '#fef9c3', color: '#854d0e', border: '1px solid #fde047' }}>
          CONTROLAR
        </span>
      );
    }
    return (
      <span style={{ display: 'inline-block', marginTop: '4px', padding: '2px 7px', borderRadius: '999px', fontSize: '9.5px', fontWeight: 700, backgroundColor: '#dcfce7', color: '#166534' }}>
        NO REQUIERE ACCIÓN
      </span>
    );
  };

  const exportPDF = () => {
    const doc = new jsPDF('landscape', 'mm', 'a3'); // A3 for massive columns
    doc.setFontSize(18);
    doc.setTextColor(0, 51, 160); // Azul AUBASA
    doc.text(`AUBASA - Matriz de Riesgos Operativos (${filterYear})`, 14, 22);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Fecha de exportación: ${new Date().toLocaleDateString()} | Sector: ${filterSector}`, 14, 30);

    const tableColumn = [
      "ID", "Tipo", "Riesgo", "Causas", "Consecuencias", "Inherente (PxI)",
      "Decisión", "Plan de Acción", "Resp.", "Residual (PxI)", "Reevaluar", "¿Ocurrió?", "Eficacia"
    ];
    const tableRows = [];

    filteredRisks.forEach(item => {
      const inh = item.probabilidad * item.impacto;
      const res = item.probabilidadResidual * item.impactoResidual;

      const itemData = [
        item.id,
        item.tipo || 'Riesgo',
        item.riesgo,
        item.causas,
        item.consecuencias,
        `${inh}`,
        item.decision,
        item.planAccion,
        item.responsable,
        `${res}`,
        res > 9 ? 'REEVALUAR' : 'NO REEVALUAR',
        item.ocurrio,
        item.eficacia
      ];
      tableRows.push(itemData);
    });

    doc.autoTable({
      head: [tableColumn],
      body: tableRows,
      startY: 40,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [0, 51, 160], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [241, 245, 249] },
      columnStyles: {
        5: { fontStyle: 'bold', halign: 'center' }, // Inherente
        9: { fontStyle: 'bold', halign: 'center' }, // Residual
        10: { fontStyle: 'bold', halign: 'center' }, // Reevaluar
      },
      didParseCell: function (data) {
        if (data.section === 'body' && data.column.index === 10) {
          if (data.cell.raw === 'REEVALUAR') { data.cell.styles.textColor = [239, 68, 68]; }
          else { data.cell.styles.textColor = [34, 197, 94]; }
        }
      }
    });

    doc.save('AUBASA_Matriz_Riesgos.pdf');
  };

  const renderTabs = () => (
    <div className="no-print" style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
      <button 
        onClick={() => { setActiveTab('matriz'); setViewMode('table'); }}
        style={{
          padding: '12px 24px',
          backgroundColor: activeTab === 'matriz' ? 'white' : 'transparent',
          border: activeTab === 'matriz' ? '1px solid #e2e8f0' : 'none',
          borderBottom: activeTab === 'matriz' ? '1px solid white' : 'none',
          marginBottom: '-1px',
          borderRadius: '8px 8px 0 0',
          fontWeight: activeTab === 'matriz' ? 'bold' : 'normal',
          color: activeTab === 'matriz' ? '#0f172a' : '#64748b',
          cursor: 'pointer'
        }}
      >
        Matriz Operativa
      </button>
      <button 
        onClick={() => { setActiveTab('validacion'); }}
        style={{
          padding: '12px 24px',
          backgroundColor: activeTab === 'validacion' ? 'white' : 'transparent',
          border: activeTab === 'validacion' ? '1px solid #e2e8f0' : 'none',
          borderBottom: activeTab === 'validacion' ? '1px solid white' : 'none',
          marginBottom: '-1px',
          borderRadius: '8px 8px 0 0',
          fontWeight: activeTab === 'validacion' ? 'bold' : 'normal',
          color: activeTab === 'validacion' ? '#0f172a' : '#64748b',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <CheckSquare size={18} /> Validación Cruzada IRAM
      </button>
    </div>
  );

  const renderValidationTab = () => (
    <div className="animate-fade-in printable-doc">
      <div className="no-print module-header">
        <div>
          <h2>Protocolo de Revisión Cruzada Obligatoria</h2>
          <p>Checklist de validación de integridad para la Matriz de Riesgos Operativos (Obs. IRAM 85).</p>
        </div>
        <button className="btn btn-primary" onClick={validateAndPrintChecklist}>
          <Printer size={18}/> Imprimir Anexo
        </button>
      </div>

      <div className="glass" style={{ padding: '40px', maxWidth: '800px', margin: '0 auto', backgroundColor: 'white' }}>
        <div style={{ textAlign: 'center', marginBottom: '40px', borderBottom: '2px solid #0369a1', paddingBottom: '24px' }}>
          <h2 style={{ color: '#0369a1', margin: '0 0 8px 0' }}>PROTOCOLO DE REVISIÓN CRUZADA DE RIESGOS</h2>
          <h4 style={{ color: '#64748b', margin: 0 }}>Anexo Complementario a la Matriz Operativa Anual</h4>
        </div>
        
        <div className="no-print form-group" style={{ marginBottom: '32px' }}>
          <label className="form-label">Período de la Matriz Validada:</label>
          <input type="number" className="form-control" style={{maxWidth: '200px'}} value={validationData.year} onChange={(e) => setValidationData({...validationData, year: Number(e.target.value)})} />
        </div>

        <p className="only-print" style={{ display: 'none', marginBottom: '24px', fontSize: '14px', lineHeight: '1.6'}}>
          <strong>Matriz Analizada Correspondiente al Año: {validationData.year}</strong>
        </p>

        <p style={{marginBottom: '24px', fontSize: '14px', lineHeight: '1.6'}}>
          Con el fin de asegurar la integridad, coherencia y el análisis técnico completo en la matriz de gestión de riesgos operativos de los sectores (cláusula 6.1), se certifica por medio del presente documento que la Matriz Operativa ha contemplado debidamente lo siguiente:
        </p>
        
        <div className="no-print" style={{backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '24px', marginBottom: '32px'}}>
          <label style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', cursor: 'pointer'}}>
            <input type="checkbox" style={{width: '20px', height: '20px'}} checked={validationData.sindicato} onChange={(e) => setValidationData({...validationData, sindicato: e.target.checked})} />
            <span style={{fontSize: '16px'}}>Riesgos operativos con impacto o relación al <strong>Sindicato</strong> evaluados.</span>
          </label>
          <label style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', cursor: 'pointer'}}>
            <input type="checkbox" style={{width: '20px', height: '20px'}} checked={validationData.usuarios} onChange={(e) => setValidationData({...validationData, usuarios: e.target.checked})} />
            <span style={{fontSize: '16px'}}>Riesgos operativos con impacto o relación a los <strong>Usuarios</strong> evaluados.</span>
          </label>
          <label style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', cursor: 'pointer'}}>
            <input type="checkbox" style={{width: '20px', height: '20px'}} checked={validationData.proveedores} onChange={(e) => setValidationData({...validationData, proveedores: e.target.checked})} />
            <span style={{fontSize: '16px'}}>Riesgos operativos con impacto o relación a los <strong>Proveedores</strong> evaluados.</span>
          </label>
          <label style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', cursor: 'pointer'}}>
            <input type="checkbox" style={{width: '20px', height: '20px'}} checked={validationData.emergencias} onChange={(e) => setValidationData({...validationData, emergencias: e.target.checked})} />
            <span style={{fontSize: '16px'}}>Riesgos operativos críticos: <strong>Contingencia de derrame de sustancias peligrosas</strong> (Asistencia Vial) evaluado.</span>
          </label>
        </div>

        <table className="only-print print-table" style={{width: '100%', marginBottom: '40px', display: 'none'}}>
          <tbody>
            <tr>
              <td style={{width: '50px', textAlign: 'center', fontWeight: 'bold', fontSize: '16px'}}>{validationData.sindicato ? 'X' : ''}</td>
              <td style={{fontSize: '14px'}}>Riesgos operativos con impacto o relación al Sindicato evaluados.</td>
            </tr>
            <tr>
              <td style={{width: '50px', textAlign: 'center', fontWeight: 'bold', fontSize: '16px'}}>{validationData.usuarios ? 'X' : ''}</td>
              <td style={{fontSize: '14px'}}>Riesgos operativos con impacto o relación a los Usuarios evaluados.</td>
            </tr>
            <tr>
              <td style={{width: '50px', textAlign: 'center', fontWeight: 'bold', fontSize: '16px'}}>{validationData.proveedores ? 'X' : ''}</td>
              <td style={{fontSize: '14px'}}>Riesgos operativos con impacto o relación a los Proveedores evaluados.</td>
            </tr>
            <tr>
              <td style={{width: '50px', textAlign: 'center', fontWeight: 'bold', fontSize: '16px'}}>{validationData.emergencias ? 'X' : ''}</td>
              <td style={{fontSize: '14px'}}>Riesgos operativos críticos: Contingencia de derrame de sustancias peligrosas (Asistencia Vial) evaluado.</td>
            </tr>
          </tbody>
        </table>

        <div style={{marginTop: '32px', paddingTop: '24px'}}>
          <h4 className="no-print" style={{margin: '0 0 16px 0'}}>Firma del Responsable (JSGI)</h4>
          {validationData.firmaJSGI ? (
            <div style={{width: '300px'}}>
              <img src={validationData.firmaJSGI} alt="Firma JSGI" style={{maxHeight: '100px', display: 'block', marginBottom: '8px'}} />
              <div style={{borderTop: '1px solid black', paddingTop: '8px', fontWeight: 'bold', fontSize: '14px'}}>Firma Responsable SGI</div>
              <button className="no-print btn btn-secondary" style={{marginTop: '12px'}} onClick={() => setValidationData({...validationData, firmaJSGI: ''})}>Eliminar Firma</button>
            </div>
          ) : (
            <label className="no-print btn btn-secondary" style={{cursor: 'pointer', display: 'inline-block'}}>
              Subir Firma Escaneada
              <input type="file" accept="image/*" style={{display: 'none'}} onChange={(e) => handleImageUpload(e, (res) => setValidationData({...validationData, firmaJSGI: res}))} />
            </label>
          )}
        </div>
        {validationError && <div className="no-print" style={{color: '#dc2626', backgroundColor: '#fef2f2', padding: '12px', borderRadius: '8px', marginTop: '16px', border: '1px solid #fecaca'}}>{validationError}</div>}
      </div>
    </div>
  );

  return (
    <div className="module-container">
      {renderTabs()}

      {activeTab === 'matriz' && (
        <>
          {viewMode === 'table' && (
            <>
              <div className="module-header animate-fade-in">
                <div>
                  <h2>Matriz de Riesgos Operativos</h2>
                  <p>Gestión de riesgos por procesos (Cláusula 6) - Criterio Riesgo Inherente y Residual</p>
                </div>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <button className="btn btn-secondary" onClick={exportPDF} style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', color: '#475569' }}>
                    <Download size={18} /> Exportar Matriz Completa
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
                    onClick={() => {
                      const defaultPeaje = !isSGI && userPeaje
                        ? userPeaje
                        : (filterPeaje !== 'Todos' && filterPeaje !== '__SIN_PEAJE__' ? filterPeaje : '');
                      const defaultConcesion = defaultPeaje
                        ? getConcesionForPeaje(defaultPeaje)
                        : (!isSGI && (userSector || '').toLowerCase().includes('svia')
                            ? 'SVIA'
                            : !isSGI && ((userSector || '').toLowerCase().includes('balp') || (userSector || '').toLowerCase().includes('alp'))
                              ? 'BALP'
                              : '');
                      setSelectedRisk({
                        tipo: 'Riesgo',
                        riesgo: '', causas: '', consecuencias: '', proceso: '',
                        sector: userRole !== 'SGI' ? userSector : (filterSector !== 'Todos' ? filterSector : ''),
                        concesion: defaultConcesion, peaje: defaultPeaje, sitio: defaultPeaje,
                        creadoPor: user?.email || '',
                        probabilidad: 1, impacto: 1, decision: 'MITIGAR', accionDecision: '', planAccion: '', fechaImplementacion: '', responsable: '',
                        probabilidadResidual: 1, impactoResidual: 1, ocurrio: '', eficacia: '', motivoEficaz: '', fechaEficacia: '', responsableEficacia: '', año: filterYear
                      });
                      setViewMode('form');
                    }}
                  >
                    <Plus size={18} /> Nuevo Riesgo
                  </button>
                </div>
              </div>

              {closureAlert && (
                <div className="animate-fade-in" style={{ backgroundColor: '#fef2f2', border: '1px solid #f87171', color: '#991b1b', padding: '16px', borderRadius: '8px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <AlertOctagon size={24} color="#dc2626" />
                  <div>
                    <strong>¡Cierre de Año Obligatorio!</strong>
                    <p style={{ margin: 0, fontSize: '14px' }}>Tienes riesgos pendientes de evaluación de eficacia para el año {filterYear}. Por favor, ingresa a editarlos y completa la sección de medición antes del 31/12.</p>
                  </div>
                </div>
              )}
            
              <div className="glass table-container animate-fade-in delay-1">
                <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', width: '250px' }}>
                      <Search size={18} style={{ position: 'absolute', top: '10px', left: '12px', color: 'var(--text-secondary)' }} />
                      <input 
                        type="text" 
                        placeholder="Buscar riesgo, proceso o peaje..." 
                        className="form-control" 
                        style={{ paddingLeft: '36px' }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <select className="form-control" value={filterYear} onChange={e => setFilterYear(Number(e.target.value))} style={{ width: '120px' }}>
                        <option value={2025}>Año 2025</option>
                        <option value={2026}>Año 2026</option>
                        <option value={2027}>Año 2027</option>
                      </select>
                      <select 
                        className="form-control" 
                        value={filterSector} 
                        onChange={e => setFilterSector(e.target.value)}
                        disabled={!isSGI}
                      >
                        {isSGI && <option value="Todos">Todos los Sectores</option>}
                        {!isSGI && <option value={userSector}>{userSectorDisplay || userSector}</option>}
                        {isSGI && SECTORES.filter(s => s !== "Todos").map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <select
                        className="form-control"
                        value={filterPeaje}
                        onChange={e => setFilterPeaje(e.target.value)}
                        title="Filtrar por Peaje / Base Operativa"
                      >
                        {(!isSGI && userPeaje) ? (
                          <>
                            <option value="Todos">{userPeaje} + Generales ({risksInCurrentScope.length})</option>
                            <option value={userPeaje}>Solo Peaje: {userPeaje} ({countForPeaje(userPeaje)})</option>
                          </>
                        ) : (
                          <>
                            <option value="Todos">Todos los Peajes / Bases ({risksInCurrentScope.length})</option>
                            <option value="__SIN_PEAJE__">Sin peaje asignado / Generales ({countWithoutPeaje})</option>
                            {availablePeajesForFilter.map(p => (
                              <option key={p.value} value={p.value}>{p.label} ({countForPeaje(p.value)})</option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      Tocá una fila o el ícono <strong>👁️</strong> para ver la ficha completa
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setExpandText(!expandText)}
                      style={{ fontSize: '12px', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: expandText ? '#e0f2fe' : '#fff', border: '1px solid #cbd5e1', color: expandText ? '#0369a1' : '#334155' }}
                    >
                      {expandText ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                      {expandText ? 'Vista compacta' : 'Ver textos completos'}
                    </button>
                  </div>
                </div>
                
                <div style={{ overflow: 'auto', maxHeight: '65vh' }}>
                <table className="data-table" style={{minWidth: '1500px'}}>
                  <thead style={{ position: 'sticky', top: 0, zIndex: 2, backgroundColor: '#f8fafc' }}>
                    <tr>
                      <th style={{width: '60px', backgroundColor: '#f8fafc'}}>ID</th>
                      <th style={{textAlign:'center', width: '90px', backgroundColor: '#f8fafc'}}>Tipo</th>
                      <th style={{width: expandText ? '260px' : '180px', backgroundColor: '#f8fafc'}}>Riesgo</th>
                      <th style={{width: expandText ? '300px' : '180px', backgroundColor: '#f8fafc'}}>Causas / Consecuencias</th>
                      <th style={{width: '160px', backgroundColor: '#f8fafc'}}>Proceso / Sector / Peaje</th>
                      <th style={{textAlign:'center', width: '110px', backgroundColor: '#f8fafc'}}>Inherente</th>
                      <th style={{width: expandText ? '260px' : '160px', backgroundColor: '#f8fafc'}}>Decisión / Plan de Acción</th>
                      <th style={{textAlign:'center', width: '90px', backgroundColor: '#f8fafc'}}>Residual</th>
                      <th style={{textAlign:'center', width: '100px', backgroundColor: '#f8fafc'}}>Reevaluar?</th>
                      <th style={{textAlign:'center', width: '80px', backgroundColor: '#f8fafc'}}>¿Ocurrió?</th>
                      <th style={{width: '100px', backgroundColor: '#f8fafc'}}>Eficacia</th>
                      <th style={{textAlign:'right', width: '115px', position: 'sticky', right: 0, zIndex: 3, backgroundColor: '#f8fafc', boxShadow: '-4px 0 6px -4px rgba(15,23,42,0.12)'}}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRisks.map(r => (
                      <tr key={r.id} onClick={() => { setSelectedRisk(r); setViewMode('detail'); }} style={{cursor: 'pointer'}}>
                        <td style={{fontWeight: 'bold', color: 'var(--accent-color)'}}>{r.id}</td>
                        <td style={{textAlign:'center'}}>
                          {r.tipo === 'Oportunidad' ? <span className="badge" style={{backgroundColor: '#f0fdf4', color: '#16a34a'}}>Oportunidad</span> : <span className="badge" style={{backgroundColor: '#eff6ff', color: '#1d4ed8'}}>Riesgo</span>}
                        </td>
                        <td>
                          <span
                            style={expandText
                              ? { display: 'block', whiteSpace: 'normal', lineHeight: '1.45', maxWidth: '260px' }
                              : { maxWidth: '180px', WebkitLineClamp: 3, display: '-webkit-box', WebkitBoxOrient: 'vertical', whiteSpace: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }
                            }
                            title={r.riesgo}
                          >
                            {r.riesgo}
                          </span>
                        </td>
                        <td>
                          <div
                            style={expandText
                              ? { fontSize: '12px', color: '#475569', marginBottom: '6px', whiteSpace: 'normal', lineHeight: '1.4', maxWidth: '300px' }
                              : { fontSize: '12px', color: '#475569', marginBottom: '4px', maxWidth: '180px', WebkitLineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical', whiteSpace: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }
                            }
                            title={r.causas}
                          >
                            <strong>Causas:</strong> {r.causas}
                          </div>
                          <div
                            style={expandText
                              ? { fontSize: '12px', color: '#64748b', whiteSpace: 'normal', lineHeight: '1.4', maxWidth: '300px' }
                              : { fontSize: '12px', color: '#64748b', maxWidth: '180px', WebkitLineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical', whiteSpace: 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }
                            }
                            title={r.consecuencias}
                          >
                            <strong>Consec:</strong> {r.consecuencias}
                          </div>
                        </td>
                        <td>
                          <div style={{fontSize: '12px', marginBottom: '4px', maxWidth: '160px', overflow: 'hidden', whiteSpace: expandText ? 'normal' : 'nowrap', textOverflow: 'ellipsis'}} title={r.proceso}>{r.proceso}</div>
                          <div style={{fontSize: '11px', color: '#475569'}}><strong>Sector:</strong> {r.sector}</div>
                          {r.concesion && <div style={{fontSize: '11px', color: '#64748b'}}><strong>Concesión:</strong> {r.concesion}</div>}
                          {(r.peaje || r.sitio) && (
                            <div style={{ marginTop: '3px' }}>
                              <span style={{ display: 'inline-block', padding: '1px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, backgroundColor: '#e0f2fe', color: '#0369a1' }}>
                                Peaje: {r.peaje || r.sitio}
                              </span>
                            </div>
                          )}
                        </td>
                        <td style={{textAlign:'center'}}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            {getNivelBadge(r.probabilidad, r.impacto)}
                            {getAccionRequeridaBadge(r.probabilidad, r.impacto)}
                          </div>
                        </td>
                        <td>
                          <div style={{fontSize: '12px', color: '#475569', fontWeight: 'bold', marginBottom: '4px'}}>{r.decision}</div>
                          <div
                            style={expandText
                              ? { maxWidth: '260px', fontSize: '12px', whiteSpace: 'normal', lineHeight: '1.4' }
                              : { maxWidth: '160px', fontSize: '12px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }
                            }
                            title={r.planAccion}
                          >
                            {r.planAccion}
                          </div>
                        </td>
                        <td style={{textAlign:'center'}}>{getNivelBadge(r.probabilidadResidual, r.impactoResidual)}</td>
                        <td style={{textAlign:'center'}}>{getReevaluarText(r.probabilidadResidual, r.impactoResidual)}</td>
                        <td style={{textAlign:'center'}}>
                          {r.ocurrio === 'Sí' ? <span style={{color: '#dc2626', fontWeight: 'bold'}}>Sí</span> : r.ocurrio === 'No' ? <span style={{color: '#16a34a'}}>No</span> : '-'}
                        </td>
                        <td>
                          {r.eficacia === 'Eficaz' ? <span style={{display: 'flex', alignItems: 'center', gap: '4px', color: '#16a34a'}}><CheckCircle size={14}/> Eficaz</span> : 
                           r.eficacia ? <span style={{display: 'flex', alignItems: 'center', gap: '4px', color: '#eab308'}}><AlertTriangle size={14}/> {r.eficacia}</span> : '-'}
                        </td>
                        <td style={{textAlign:'right', position: 'sticky', right: 0, backgroundColor: 'white', boxShadow: '-4px 0 6px -4px rgba(15,23,42,0.12)', whiteSpace: 'nowrap'}} onClick={e => e.stopPropagation()}>
                          <button
                            className="btn btn-icon"
                            onClick={() => { setSelectedRisk(r); setViewMode('detail'); }}
                            title="Ver ficha completa del riesgo"
                            style={{ color: '#0284c7' }}
                          >
                            <Eye size={16} />
                          </button>
                          {canEdit(r.sector, r.concesion, r.peaje || r.sitio) ? (
                            <>
                              <button className="btn btn-icon" onClick={() => { setSelectedRisk(r); setViewMode('form'); }} title="Editar riesgo">
                                <Edit2 size={16} />
                              </button>
                              {isSGI && (
                                <button className="btn btn-icon" onClick={() => handleDelete(r)} title="Eliminar definitivamente">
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
                    ))}
                    {!loadingRisks && filteredRisks.length === 0 && (
                      <tr>
                        <td colSpan="12" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                          {filterPeaje !== 'Todos' && filterPeaje !== '__SIN_PEAJE__' ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                              <span>
                                Todavía no hay riesgos asignados al peaje <strong>{filterPeaje}</strong>. Los riesgos cargados previamente sin peaje figuran en <strong>Todos los Peajes / Bases</strong> (podés editarlos para asignarles peaje o cargar uno nuevo).
                              </span>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => setFilterPeaje('Todos')}
                                style={{ fontSize: '12px', padding: '6px 14px' }}
                              >
                                Ver todos los peajes ({risksInCurrentScope.length})
                              </button>
                            </div>
                          ) : (
                            'No se encontraron riesgos para los filtros seleccionados.'
                          )}
                        </td>
                      </tr>
                    )}
                    {loadingRisks && (
                      <tr>
                        <td colSpan="12" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                          Cargando riesgos...
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                </div>
              </div>

              <RiskHeatmap
                risks={filteredRisks}
                title="Mapa de Calor de Riesgos Operativos"
                subtitle="Cláusula 6.1.2 · ISO 9001:2026 — Filtrado según sector y año activos"
                showModeToggle={true}
              />
            </>
          )}

          {viewMode === 'form' && (
            <div className="glass animate-fade-in delay-1" style={{ padding: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
                <h3 style={{ margin: 0, color: 'var(--accent-color)' }}>{selectedRisk?.id ? `Editar Riesgo: ${selectedRisk.id}` : 'Nuevo Riesgo Operativo'}</h3>
                <div className="badge" style={{ backgroundColor: '#e2e8f0', color: '#475569', fontSize: '14px' }}>
                  Año Matriz: <strong>{selectedRisk?.año}</strong>
                </div>
              </div>
              <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>

                <div style={{ gridColumn: '1 / -1' }}>
                  <h4 style={{ borderBottom: '2px solid #bae6fd', paddingBottom: '8px', marginBottom: '12px', color: '#0369a1' }}>
                    1. Sector, Concesión y Peaje / Base Operativa
                  </h4>
                  {!isSGI && userPeaje ? (
                    <div style={{ padding: '12px 16px', backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', fontSize: '13px', color: '#0369a1' }}>
                      <strong>Asignación automática por usuario:</strong> Este riesgo se registrará automáticamente en <strong>{userSector}</strong> · Concesión <strong>{getConcesionForPeaje(userPeaje) || selectedRisk?.concesion}</strong> · Peaje <strong>{userPeaje}</strong> ({user?.email}).
                    </div>
                  ) : (
                    <div style={{ padding: '10px 14px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '12px', color: '#475569' }}>
                      Antes de cargar el riesgo, seleccioná el <strong>Sector</strong>, la <strong>Concesión</strong> y (si corresponde a un peaje específico como La Huella, Dock Sud, Hudson, etc.) el <strong>Peaje / Base Operativa</strong>.
                    </div>
                  )}
                </div>

                <div>
                  <label className="form-label">Sector (controla quién puede ver/editar este riesgo)</label>
                  <select
                    className="form-control"
                    value={!isSGI ? (selectedRisk?.sector || userSector || '') : (selectedRisk?.sector || '')}
                    onChange={e => setSelectedRisk({...selectedRisk, sector: e.target.value})}
                    disabled={!isSGI}
                    required
                  >
                    {!isSGI ? (
                      <option value={selectedRisk?.sector || userSector || ''}>{userSectorDisplay || selectedRisk?.sector || userSector}</option>
                    ) : (
                      <>
                        <option value="">Seleccionar...</option>
                        {SECTORES.filter(s => s !== 'Todos').map(s => <option key={s} value={s}>{s}</option>)}
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="form-label">Concesión</label>
                  <select
                    className="form-control"
                    value={(!isSGI && userPeaje) ? (getConcesionForPeaje(userPeaje) || selectedRisk?.concesion || '') : (selectedRisk?.concesion || '')}
                    onChange={e => setSelectedRisk({...selectedRisk, concesion: e.target.value})}
                    disabled={!isSGI && Boolean(userPeaje)}
                    required
                  >
                    <option value="">Seleccionar...</option>
                    {CONCESIONES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Peaje / Base Operativa {isSGI ? '(Elegir si aplica a un peaje)' : ''}</label>
                  <select
                    className="form-control"
                    value={(!isSGI && userPeaje) ? userPeaje : (selectedRisk?.peaje || selectedRisk?.sitio || '')}
                    onChange={e => {
                      const val = e.target.value;
                      const autoConc = val ? getConcesionForPeaje(val) : '';
                      setSelectedRisk({
                        ...selectedRisk,
                        peaje: val,
                        sitio: val,
                        ...(autoConc ? { concesion: autoConc } : {}),
                      });
                    }}
                    disabled={!isSGI && Boolean(userPeaje)}
                  >
                    {(!isSGI && userPeaje) ? (
                      <option value={userPeaje}>{userPeaje} (Asignado por tu usuario)</option>
                    ) : (
                      <>
                        <option value="">General / Todos los peajes</option>
                        {PEAJES_AUBASA.filter(p => !selectedRisk?.concesion || selectedRisk.concesion === 'BALP-SVIA' || p.concesion === selectedRisk.concesion).map(p => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="form-label">Proceso Relacionado</label>
                  <input type="text" className="form-control" placeholder="Escribir el proceso..." value={selectedRisk?.proceso || ''} onChange={e => setSelectedRisk({...selectedRisk, proceso: e.target.value})} required />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <h4 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px', marginTop: '8px', color: '#64748b' }}>2. Identificación del Riesgo</h4>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Tipo (Cláusula 6.1.2 Riesgos · ISO 9001:2026 — Las oportunidades se gestionan en el módulo "Matriz de Oportunidades")</label>
                  <input type="text" className="form-control" value="Riesgo" disabled />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Riesgo (¿Qué puede pasar?)</label>
                  <textarea className="form-control" rows="2" value={selectedRisk?.riesgo} onChange={e => setSelectedRisk({...selectedRisk, riesgo: e.target.value})} required></textarea>
                </div>
                <div>
                  <label className="form-label">Causas (¿Por qué?)</label>
                  <textarea className="form-control" rows="3" value={selectedRisk?.causas} onChange={e => setSelectedRisk({...selectedRisk, causas: e.target.value})} required></textarea>
                </div>
                <div>
                  <label className="form-label">Consecuencias (¿Cuál es el Impacto?)</label>
                  <textarea className="form-control" rows="3" value={selectedRisk?.consecuencias} onChange={e => setSelectedRisk({...selectedRisk, consecuencias: e.target.value})} required></textarea>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <h4 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px', marginTop: '16px', color: '#64748b' }}>Evaluación del Riesgo Inherente</h4>
                </div>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Probabilidad de Ocurrencia</label>
                    <select className="form-control" value={selectedRisk?.probabilidad || ''} onChange={e => setSelectedRisk({...selectedRisk, probabilidad: Number(e.target.value)})} required>
                      <option value="">Seleccionar...</option>
                      {PROBABILIDAD_OPCIONES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Impacto</label>
                    <select className="form-control" value={selectedRisk?.impacto || ''} onChange={e => setSelectedRisk({...selectedRisk, impacto: Number(e.target.value)})} required>
                      <option value="">Seleccionar...</option>
                      {IMPACTO_OPCIONES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <div style={{ padding: '12px 16px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', width: '100%' }}>
                    <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Riesgo Inherente (PxI) · Corte PAU/04 (≥ 10 obliga acción)</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {getNivelBadge(selectedRisk?.probabilidad || 0, selectedRisk?.impacto || 0)}
                      {getAccionRequeridaBadge(selectedRisk?.probabilidad || 0, selectedRisk?.impacto || 0)}
                    </div>
                  </div>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <h4 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px', marginTop: '16px', color: '#64748b' }}>Decisión y Acciones de Control</h4>
                </div>

                <div>
                  <label className="form-label">Decisión Estratégica</label>
                  <select className="form-control" value={selectedRisk?.decision} onChange={e => setSelectedRisk({...selectedRisk, decision: e.target.value})} required>
                    {DECISION_RIESGO_OPCIONES.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Acción de la Decisión</label>
                  <input type="text" className="form-control" value={selectedRisk?.accionDecision} onChange={e => setSelectedRisk({...selectedRisk, accionDecision: e.target.value})} />
                </div>
                
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Planificación e Implementación de acciones de control</label>
                  <textarea className="form-control" rows="2" value={selectedRisk?.planAccion} onChange={e => setSelectedRisk({...selectedRisk, planAccion: e.target.value})} required></textarea>
                </div>
                
                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Fecha Implementación</label>
                    <input type="date" className="form-control" value={selectedRisk?.fechaImplementacion} onChange={e => setSelectedRisk({...selectedRisk, fechaImplementacion: e.target.value})} required />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Responsable</label>
                    <input type="text" className="form-control" value={selectedRisk?.responsable} onChange={e => setSelectedRisk({...selectedRisk, responsable: e.target.value})} required />
                  </div>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <h4 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px', marginTop: '16px', color: '#64748b' }}>Evaluación del Riesgo Residual</h4>
                </div>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Prob. de Ocurrencia Residual</label>
                    <select className="form-control" value={selectedRisk?.probabilidadResidual || ''} onChange={e => setSelectedRisk({...selectedRisk, probabilidadResidual: Number(e.target.value)})} required>
                      <option value="">Seleccionar...</option>
                      {PROBABILIDAD_OPCIONES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Impacto Residual</label>
                    <select className="form-control" value={selectedRisk?.impactoResidual || ''} onChange={e => setSelectedRisk({...selectedRisk, impactoResidual: Number(e.target.value)})} required>
                      <option value="">Seleccionar...</option>
                      {IMPACTO_OPCIONES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <div style={{ padding: '12px 16px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Riesgo Residual (PxI)</span>
                      {getNivelBadge(selectedRisk?.probabilidadResidual || 0, selectedRisk?.impactoResidual || 0)}
                    </div>
                    <div>
                      {getReevaluarText(selectedRisk?.probabilidadResidual || 0, selectedRisk?.impactoResidual || 0)}
                    </div>
                  </div>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <h4 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '16px', marginTop: '16px', color: '#64748b' }}>Evaluación de la Eficacia</h4>
                </div>

                <div>
                  <label className="form-label">¿Sucedió el Riesgo?</label>
                  <select className="form-control" value={selectedRisk?.ocurrio} onChange={e => setSelectedRisk({...selectedRisk, ocurrio: e.target.value})}>
                    <option value="">Seleccionar...</option>
                    <option value="Sí">Sí</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">¿Fueron eficaces las acciones tomadas?</label>
                  <select className="form-control" value={selectedRisk?.eficacia} onChange={e => setSelectedRisk({...selectedRisk, eficacia: e.target.value})}>
                    <option value="">Pendiente...</option>
                    <option value="Eficaz">Eficaz</option>
                    <option value="No Eficaz">No Eficaz</option>
                  </select>
                </div>
                
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">En caso de que "SI", detallar los motivos de porqué fue eficaz</label>
                  <textarea className="form-control" rows="2" value={selectedRisk?.motivoEficaz} onChange={e => setSelectedRisk({...selectedRisk, motivoEficaz: e.target.value})}></textarea>
                </div>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Fecha eval. eficacia</label>
                    <input type="date" className="form-control" value={selectedRisk?.fechaEficacia} onChange={e => setSelectedRisk({...selectedRisk, fechaEficacia: e.target.value})} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">Resp. eval. eficacia</label>
                    <input type="text" className="form-control" value={selectedRisk?.responsableEficacia} onChange={e => setSelectedRisk({...selectedRisk, responsableEficacia: e.target.value})} />
                  </div>
                </div>

                <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setViewMode('table')}>Cancelar</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar Riesgo Operativo'}</button>
                </div>
              </form>
            </div>
          )}

          {viewMode === 'detail' && selectedRisk && (
            <div className="glass animate-fade-in delay-1" style={{ padding: '32px', maxWidth: '900px', margin: '0 auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <h3 style={{ margin: 0, color: 'var(--accent-color)' }}>{selectedRisk.id}</h3>
                    <span className="badge" style={{ backgroundColor: '#e2e8f0', color: '#475569' }}>Año {selectedRisk.año}</span>
                    {selectedRisk.tipo === 'Oportunidad' ? <span className="badge" style={{backgroundColor: '#f0fdf4', color: '#16a34a'}}>Oportunidad</span> : <span className="badge" style={{backgroundColor: '#eff6ff', color: '#1d4ed8'}}>Riesgo</span>}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {selectedRisk.proceso && <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>{selectedRisk.proceso}</span>}
                    {selectedRisk.sector && <span className="badge" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8' }}>Sector: {selectedRisk.sector}</span>}
                    {selectedRisk.concesion && <span className="badge" style={{ backgroundColor: '#f0fdf4', color: '#15803d' }}>Concesión: {selectedRisk.concesion}</span>}
                    {(selectedRisk.peaje || selectedRisk.sitio) && <span className="badge" style={{ backgroundColor: '#e0f2fe', color: '#0369a1' }}>Peaje: {selectedRisk.peaje || selectedRisk.sitio}</span>}
                    {selectedRisk.creadoPor && <span className="badge" style={{ backgroundColor: '#f8fafc', color: '#64748b' }}>Cargado por: {selectedRisk.creadoPor}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {canEdit(selectedRisk.sector, selectedRisk.concesion, selectedRisk.peaje || selectedRisk.sitio) && (
                    <button className="btn btn-secondary" onClick={() => setViewMode('form')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Edit2 size={16} /> Editar
                    </button>
                  )}
                  <button className="btn btn-secondary" onClick={() => setViewMode('table')}>Cerrar</button>
                </div>
              </div>

              <DetailSeccion titulo={selectedRisk.tipo === 'Oportunidad' ? 'Oportunidad' : 'Riesgo'}>
                <DetailCampo label={selectedRisk.tipo === 'Oportunidad' ? '¿Qué se podría aprovechar?' : '¿Qué puede pasar?'} valor={selectedRisk.riesgo} ancho="full" />
                <DetailCampo label="Causas (¿Por qué?)" valor={selectedRisk.causas} />
                <DetailCampo label="Consecuencias (¿Impacto?)" valor={selectedRisk.consecuencias} />
              </DetailSeccion>

              <DetailSeccion titulo="Evaluación del Riesgo Inherente">
                <DetailCampo label="Probabilidad" valor={PROBABILIDAD_OPCIONES.find(o => o.value === selectedRisk.probabilidad)?.label || selectedRisk.probabilidad} />
                <DetailCampo label="Impacto" valor={IMPACTO_OPCIONES.find(o => o.value === selectedRisk.impacto)?.label || selectedRisk.impacto} />
                <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  {getNivelBadge(selectedRisk.probabilidad, selectedRisk.impacto)}
                  {getAccionRequeridaBadge(selectedRisk.probabilidad, selectedRisk.impacto)}
                </div>
              </DetailSeccion>

              <DetailSeccion titulo="Decisión y Acciones de Control">
                <DetailCampo label="Decisión Estratégica" valor={selectedRisk.decision} />
                <DetailCampo label="Acción de la Decisión" valor={selectedRisk.accionDecision} />
                <DetailCampo label="Planificación e Implementación" valor={selectedRisk.planAccion} ancho="full" />
                <DetailCampo label="Fecha Implementación" valor={selectedRisk.fechaImplementacion} />
                <DetailCampo label="Responsable" valor={selectedRisk.responsable} />
              </DetailSeccion>

              <DetailSeccion titulo="Evaluación del Riesgo Residual">
                <DetailCampo label="Probabilidad Residual" valor={PROBABILIDAD_OPCIONES.find(o => o.value === selectedRisk.probabilidadResidual)?.label || selectedRisk.probabilidadResidual} />
                <DetailCampo label="Impacto Residual" valor={IMPACTO_OPCIONES.find(o => o.value === selectedRisk.impactoResidual)?.label || selectedRisk.impactoResidual} />
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '16px', alignItems: 'center' }}>
                  {getNivelBadge(selectedRisk.probabilidadResidual, selectedRisk.impactoResidual)}
                  {getReevaluarText(selectedRisk.probabilidadResidual, selectedRisk.impactoResidual)}
                </div>
              </DetailSeccion>

              <DetailSeccion titulo="Evaluación de la Eficacia" ultima>
                <DetailCampo label="¿Sucedió el riesgo?" valor={selectedRisk.ocurrio} />
                <DetailCampo label="¿Fueron eficaces las acciones?" valor={selectedRisk.eficacia} />
                <DetailCampo label="Motivo" valor={selectedRisk.motivoEficaz} ancho="full" />
                <DetailCampo label="Fecha eval. eficacia" valor={selectedRisk.fechaEficacia} />
                <DetailCampo label="Resp. eval. eficacia" valor={selectedRisk.responsableEficacia} />
              </DetailSeccion>
            </div>
          )}
        </>
      )}

      {activeTab === 'validacion' && renderValidationTab()}
    </div>
  );
}
