import React from 'react';
import { TrendingUp, CheckCircle2, Scale, AlertCircle, Sparkles } from 'lucide-react';

/**
 * Mapa de Calor 5x5 para Oportunidades
 * Alineado a ISO 9001:2026 (Cláusula 6.1.3 — Acciones para abordar oportunidades)
 * y procedimiento AUBASA PAU/04-A2 Rev. 03 (20.feb.2026).
 *
 * A diferencia de la Matriz de Riesgos (Probabilidad × Impacto negativo),
 * las oportunidades se priorizan por Relación Beneficio / Inversión:
 *   Eje Y = Impacto / Beneficio esperado (1 Insignificante → 5 Extremo)
 *   Eje X = Nivel de Inversión / Esfuerzo (1 Muy Bajo → 5 Muy Alto)
 *   Fórmula: (Beneficio ÷ Inversión) × 100%
 *
 * Zona óptima (Verde): Arriba-Izquierda (Alto Beneficio con Baja Inversión).
 */
const OpportunitiesHeatmap = ({ opportunities = [] }) => {
  const matrixCount = {
    5: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    4: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    3: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    2: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    1: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };

  const bandCounts = {
    prioritaria: 0,
    favorable: 0,
    equilibrada: 0,
    baja: 0,
  };

  let totalMapeadas = 0;

  opportunities.forEach((o) => {
    const inv = parseInt(o.nivelInversion ?? o.probabilidad ?? 0) || 0;
    const ben = parseInt(o.impactoBeneficio ?? o.impacto ?? 0) || 0;
    if (matrixCount[ben] && matrixCount[ben][inv] !== undefined) {
      matrixCount[ben][inv]++;
      totalMapeadas++;
      const ratio = Math.round((ben / inv) * 100);
      if (ratio >= 150) bandCounts.prioritaria++;
      else if (ratio > 100) bandCounts.favorable++;
      else if (ratio === 100) bandCounts.equilibrada++;
      else bandCounts.baja++;
    }
  });

  const getCellRatio = (ben, inv) => Math.round((ben / inv) * 100);

  const getCellColor = (ben, inv) => {
    const ratio = getCellRatio(ben, inv);
    if (ratio >= 150) return '#16a34a'; // Prioritaria (Verde)
    if (ratio > 100) return '#0d9488'; // Favorable (Verde azulado)
    if (ratio === 100) return '#ca8a04'; // Equilibrada (Amarillo)
    return '#dc2626'; // Baja Prioridad (Rojo)
  };

  const getLabelBeneficio = (ben) => {
    const labels = {
      5: 'Extremo',
      4: 'Mayor',
      3: 'Moderado',
      2: 'Menor',
      1: 'Insignificante',
    };
    return labels[ben];
  };

  const getLabelInversion = (inv) => {
    const labels = {
      1: 'Muy Bajo',
      2: 'Bajo',
      3: 'Moderado',
      4: 'Alto',
      5: 'Muy Alto',
    };
    return labels[inv];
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
      {/* MAPA DE CALOR 5x5 DE OPORTUNIDADES */}
      <div style={{ flex: '0 0 auto' }}>
        <div style={{ marginBottom: '12px' }}>
          <h3
            style={{
              fontSize: '16px',
              color: '#15803d',
              margin: '0 0 4px 0',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Sparkles size={18} />
            Mapa de Calor de Oportunidades (Dinámico)
          </h3>
          <p
            style={{
              fontSize: '12px',
              color: 'var(--text-secondary)',
              margin: 0,
            }}
          >
            ISO 9001:2026 Cláusula 6.1.3 · Relación Beneficio / Inversión (PAU/04-A2)
          </p>
        </div>

        <div style={{ display: 'flex' }}>
          {/* Eje Y: Impacto / Beneficio */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-around',
              paddingRight: '8px',
              color: 'var(--text-secondary)',
              fontSize: '10px',
              textAlign: 'right',
              width: '88px',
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
                width: '260px',
                height: '260px',
              }}
            >
              {[5, 4, 3, 2, 1].map((ben) =>
                [1, 2, 3, 4, 5].map((inv) => {
                  const count = matrixCount[ben][inv];
                  const hasItems = count > 0;
                  const ratio = getCellRatio(ben, inv);
                  return (
                    <div
                      key={`${inv}-${ben}`}
                      style={{
                        backgroundColor: getCellColor(ben, inv),
                        opacity: hasItems ? 1 : 0.34,
                        borderRadius: '5px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontWeight: 'bold',
                        boxShadow: hasItems
                          ? '0 2px 5px rgba(0,0,0,0.22)'
                          : 'none',
                        transition: 'all 0.25s',
                        lineHeight: 1.1,
                      }}
                      title={`Beneficio: ${getLabelBeneficio(ben)} (${ben}) | Inversión: ${getLabelInversion(inv)} (${inv}) | Relación: ${ratio}% | Oportunidades: ${count}`}
                    >
                      {hasItems ? (
                        <>
                          <span style={{ fontSize: '18px', fontWeight: 800 }}>
                            {count}
                          </span>
                          <span style={{ fontSize: '9px', opacity: 0.9 }}>
                            {ratio}%
                          </span>
                        </>
                      ) : (
                        <span style={{ fontSize: '9px', opacity: 0.85 }}>
                          {ratio}%
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Eje X: Nivel de Inversión */}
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
            marginLeft: '88px',
          }}
        >
          X: Nivel de Inversión (1 Muy Bajo → 5 Muy Alto) | Y: Beneficio
        </div>
      </div>

      {/* LEYENDA Y CRITERIOS PAU/04-A2 */}
      <div
        style={{
          flex: '1 1 320px',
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
            marginBottom: '12px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <h3 style={{ fontSize: '16px', color: '#15803d', margin: 0 }}>
            Criterios de Priorización (PAU/04-A2 Rev. 03)
          </h3>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#15803d',
              backgroundColor: '#dcfce7',
              padding: '4px 10px',
              borderRadius: '999px',
            }}
          >
            Total en mapa: {totalMapeadas}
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
                  background: '#16a34a',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <TrendingUp size={19} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>
                    PRIORITARIA (≥ 150%) — Zona Óptima
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#16a34a', color: '#fff', letterSpacing: '0.3px' }}>
                    SÍ · ACCIÓN PRIORITARIA
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Se multiplica la inversión. Armar plan de acción (Adoptar / Implementar) y verificar riesgo asociado.
                </p>
              </div>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: '13px',
                color: '#15803d',
                backgroundColor: '#dcfce7',
                padding: '3px 10px',
                borderRadius: '999px',
                minWidth: '32px',
                textAlign: 'center',
              }}
            >
              {bandCounts.prioritaria}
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
                  background: '#0d9488',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <CheckCircle2 size={19} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>
                    FAVORABLE (101% - 149%)
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#0d9488', color: '#fff', letterSpacing: '0.3px' }}>
                    SÍ · PLANIFICAR SEGÚN RECURSOS
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Beneficio superior a la inversión. Incluir en planificación anual según presupuesto y recursos.
                </p>
              </div>
            </div>
            <span
              style={{
                fontWeight: 800,
                fontSize: '13px',
                color: '#0f766e',
                backgroundColor: '#ccfbf1',
                padding: '3px 10px',
                borderRadius: '999px',
                minWidth: '32px',
                textAlign: 'center',
              }}
            >
              {bandCounts.favorable}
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
                  background: '#ca8a04',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <Scale size={19} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>
                    EQUILIBRADA (100%) — Diagonal de Equilibrio
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#fef08a', color: '#854d0e', border: '1px solid #fde047', letterSpacing: '0.3px' }}>
                    EVALUAR (NO OBLIGATORIA)
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  Beneficio equivalente a la inversión. Solo abordar si aporta valor estratégico, legal o de seguridad vial.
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
              {bandCounts.equilibrada}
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
                  background: '#dc2626',
                  minWidth: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                }}
              >
                <AlertCircle size={19} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>
                    BAJA PRIORIDAD (&lt; 100%) — Zona Costosa
                  </strong>
                  <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', letterSpacing: '0.3px' }}>
                    NO TOMAR ACCIÓN
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    margin: '2px 0 0 0',
                  }}
                >
                  La inversión supera al beneficio esperado. Postergar o descartar sin abrir plan de acción.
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
              {bandCounts.baja}
            </span>
          </div>
        </div>

        <div
          style={{
            marginTop: '12px',
            padding: '10px 12px',
            borderRadius: '8px',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            fontSize: '11.5px',
            color: '#166534',
            lineHeight: 1.45,
          }}
        >
          <strong>Regla de corte PAU/04-A2 (ISO 9001:2026 · Cláusula 6.1.3):</strong>{' '}
          <strong>≥ 150% → SÍ acción prioritaria</strong> · <strong>101%–149% → SÍ según recursos</strong> ·{' '}
          <strong>100% → Evaluar viabilidad</strong> · <strong>&lt; 100% → NO tomar acción</strong> (postergar/descartar).
          Polaridad inversa al mapa de riesgos: el mayor valor está arriba a la izquierda.
        </div>
      </div>
    </div>
  );
};

export default OpportunitiesHeatmap;
