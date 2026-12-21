import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, AlertOctagon, Info } from 'lucide-react';

const RiskHeatmap = ({
  risks = [],
  title = 'Mapa de Calor (Dinámico)',
  subtitle = null,
  showModeToggle = false,
}) => {
  const [mode, setMode] = useState('inherente'); // 'inherente' | 'residual'

  // Matriz de conteo 5x5
  const matrixCount = {
    5: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    4: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    3: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };

  let totalMapeados = 0;
  const bandCounts = { muyAlto: 0, alto: 0, medio: 0, bajo: 0 };

  // Llenamos el conteo según el modo activo
  risks.forEach((r) => {
    const prob =
      mode === 'residual'
        ? parseInt(r.probabilidadResidual) || 0
        : parseInt(r.probabilidad) || 0;
    const imp =
      mode === 'residual'
        ? parseInt(r.impactoResidual) || 0
        : parseInt(r.impacto) || 0;

    if (matrixCount[imp] && matrixCount[imp][prob] !== undefined) {
      matrixCount[imp][prob]++;
      totalMapeados++;
      const nivel = prob * imp;
      if (nivel >= 15) bandCounts.muyAlto++;
      else if (nivel >= 10) bandCounts.alto++;
      else if (nivel >= 6) bandCounts.medio++;
      else bandCounts.bajo++;
    }
  });

  const getCellColor = (prob, imp) => {
    const nivel = prob * imp;
    if (nivel >= 15) return '#ef4444'; // Muy Alto (Rojo)
    if (nivel >= 10) return '#f97316'; // Alto (Naranja)
    if (nivel >= 6) return '#eab308'; // Medio (Amarillo)
    return '#8dc63f'; // Bajo (Verde AUBASA)
  };

  const getLabelY = (imp) => {
    const labels = {
      5: 'Extremo',
      4: 'Mayor',
      3: 'Moderado',
      2: 'Menor',
      1: 'Insignificante',
    };
    return labels[imp];
  };

  const getLabelX = (prob) => {
    const labels = {
      1: 'Improbable',
      2: 'Muy Poco Prob.',
      3: 'Poco Probable',
      4: 'Probable',
      5: 'Muy Probable',
    };
    return labels[prob];
  };

  return (
    <div
      className="glass animate-fade-in"
      style={{
        padding: '24px',
        marginTop: '24px',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '32px',
        alignItems: 'center',
      }}
    >
      {/* MAPA DE CALOR */}
      <div style={{ flex: '0 0 auto' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: subtitle ? '4px' : '14px',
            flexWrap: 'wrap',
          }}
        >
          <h3
            style={{
              fontSize: '16px',
              color: 'var(--accent-color)',
              margin: 0,
            }}
          >
            {title}
          </h3>
          {showModeToggle && (
            <div
              style={{
                display: 'inline-flex',
                backgroundColor: '#f1f5f9',
                borderRadius: '8px',
                padding: '3px',
                border: '1px solid #e2e8f0',
              }}
            >
              <button
                type="button"
                onClick={() => setMode('inherente')}
                style={{
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor: mode === 'inherente' ? '#0284c7' : 'transparent',
                  color: mode === 'inherente' ? '#ffffff' : '#64748b',
                  transition: 'all 0.2s',
                }}
              >
                Inherente
              </button>
              <button
                type="button"
                onClick={() => setMode('residual')}
                style={{
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor: mode === 'residual' ? '#0284c7' : 'transparent',
                  color: mode === 'residual' ? '#ffffff' : '#64748b',
                  transition: 'all 0.2s',
                }}
              >
                Residual
              </button>
            </div>
          )}
        </div>

        {subtitle && (
          <p
            style={{
              fontSize: '12px',
              color: 'var(--text-secondary)',
              margin: '0 0 14px 0',
            }}
          >
            {subtitle}
          </p>
        )}

        <div style={{ display: 'flex' }}>
          {/* Eje Y: Impacto (Textos) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-around',
              paddingRight: '8px',
              color: 'var(--text-secondary)',
              fontSize: '10px',
              textAlign: 'right',
              width: '86px',
            }}
          >
            <span>Extremo (5)</span>
            <span>Mayor (4)</span>
            <span>Moderado (3)</span>
            <span>Menor (2)</span>
            <span>Insignificante (1)</span>
          </div>

          <div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, 1fr)',
                gap: '4px',
                width: '250px',
                height: '250px',
              }}
            >
              {[5, 4, 3, 2, 1].map((imp) =>
                [1, 2, 3, 4, 5].map((prob) => {
                  const count = matrixCount[imp][prob];
                  const hasItems = count > 0;
                  return (
                    <div
                      key={`${prob}-${imp}`}
                      style={{
                        backgroundColor: getCellColor(prob, imp),
                        opacity: hasItems ? 1 : 0.38,
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: hasItems ? 'white' : 'transparent',
                        fontWeight: 'bold',
                        fontSize: '18px',
                        boxShadow: hasItems
                          ? '0 2px 4px rgba(0,0,0,0.22)'
                          : 'none',
                        transition: 'all 0.25s',
                      }}
                      title={`Prob: ${getLabelX(prob)} (${prob}), Imp: ${getLabelY(imp)} (${imp}) | PxI: ${prob * imp} | Riesgos: ${count}`}
                    >
                      {count > 0 ? count : ''}
                    </div>
                  );
                })
              )}
            </div>
            {/* Eje X: Probabilidad */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-around',
                paddingTop: '8px',
                color: 'var(--text-secondary)',
                fontSize: '12px',
                fontWeight: 'bold',
              }}
            >
              <span>1</span>
              <span>2</span>
              <span>3</span>
              <span>4</span>
              <span>5</span>
            </div>
          </div>
        </div>
        <div
          style={{
            fontSize: '11px',
            color: 'var(--text-secondary)',
            marginTop: '8px',
            textAlign: 'center',
            marginLeft: '86px',
          }}
        >
          X: Probabilidad | Y: Impacto
          {showModeToggle && (
            <span style={{ display: 'block', marginTop: '2px', color: '#475569' }}>
              Mostrando {totalMapeados} de {risks.length} con evaluación {mode}
            </span>
          )}
        </div>
      </div>

      {/* LEYENDA Y ACCIONES */}
      <div
        style={{
          flex: '1 1 300px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '14px',
          }}
        >
          <h3
            style={{
              fontSize: '16px',
              color: 'var(--accent-color)',
              margin: 0,
            }}
          >
            Criterios de Evaluación y Acción
          </h3>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#475569',
              backgroundColor: '#f1f5f9',
              padding: '4px 10px',
              borderRadius: '999px',
            }}
          >
            Total en mapa: {totalMapeados}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              background: '#f1f5f9',
              padding: '10px 12px',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  background: '#ef4444',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <AlertOctagon size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                    Riesgo MUY ALTO / Inaceptable (15 - 25)
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#dc2626', color: '#fff', letterSpacing: '0.3px' }}>
                    SÍ · ACCIÓN OBLIGATORIA
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Plan de acción inmediato y prioritario. Monitoreo MENSUAL. Reevaluar si residual &gt; 9.
                </p>
              </div>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: '13px',
                color: '#dc2626',
                backgroundColor: '#fee2e2',
                padding: '3px 10px',
                borderRadius: '999px',
                minWidth: '32px',
                textAlign: 'center',
              }}
            >
              {bandCounts.muyAlto}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              background: '#f1f5f9',
              padding: '10px 12px',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  background: '#f97316',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <AlertTriangle size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                    Riesgo ALTO (10 - 14)
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#ea580c', color: '#fff', letterSpacing: '0.3px' }}>
                    SÍ · ACCIÓN OBLIGATORIA
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Implementar plan de mitigación para bajar residual a ≤ 9. Monitoreo CUATRIMESTRAL.
                </p>
              </div>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: '13px',
                color: '#c2410c',
                backgroundColor: '#ffedd5',
                padding: '3px 10px',
                borderRadius: '999px',
                minWidth: '32px',
                textAlign: 'center',
              }}
            >
              {bandCounts.alto}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              background: '#f1f5f9',
              padding: '10px 12px',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  background: '#eab308',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <AlertCircle size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                    Riesgo MEDIO (6 - 9)
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#fef08a', color: '#854d0e', border: '1px solid #fde047', letterSpacing: '0.3px' }}>
                    NO OBLIGATORIA · CONTROLAR
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Tolerable manteniendo controles actuales. Acción preventiva opcional según criterio del área.
                </p>
              </div>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: '13px',
                color: '#a16207',
                backgroundColor: '#fef9c3',
                padding: '3px 10px',
                borderRadius: '999px',
                minWidth: '32px',
                textAlign: 'center',
              }}
            >
              {bandCounts.medio}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              background: '#f1f5f9',
              padding: '10px 12px',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  background: '#8dc63f',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <Info size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                    Riesgo BAJO / Aceptable (1 - 5)
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', letterSpacing: '0.3px' }}>
                    NO REQUIERE ACCIÓN
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Se acepta el riesgo con los controles existentes. Revisión ANUAL.
                </p>
              </div>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: '13px',
                color: '#3f6212',
                backgroundColor: '#ecfccb',
                padding: '3px 10px',
                borderRadius: '999px',
                minWidth: '32px',
                textAlign: 'center',
              }}
            >
              {bandCounts.bajo}
            </span>
          </div>
        </div>

        <div
          style={{
            marginTop: '12px',
            padding: '10px 12px',
            borderRadius: '8px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            fontSize: '11.5px',
            color: '#1e40af',
            lineHeight: 1.45,
          }}
        >
          <strong>Regla de corte PAU/04 (Cláusula 6.1.2):</strong>{' '}
          <strong>PxI ≥ 10 → SÍ se toma acción obligatoria</strong> (plan de acción, responsable y evaluación residual).{' '}
          <strong>PxI ≤ 9 → NO es obligatorio abrir acción nueva</strong> (6–9 mantener controles / 1–5 aceptar).
        </div>
      </div>
    </div>
  );
};

export default RiskHeatmap;
