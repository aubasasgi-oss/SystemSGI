import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { listarRiesgos } from '../lib/risksApi';
import { matchesUserSector } from '../lib/sectoresAubasa';
import OpportunitiesMatrix from '../components/OpportunitiesMatrix';

const SECTORES = [
  "Todos", "Gerencia de Operaciones", "Gerencia Comercial", "Asistencia Vial",
  "Mantenimiento", "SGI", "Recursos Humanos", "Sistemas", "Asuntos Legales", "Gerencia de Compras",
  "Centro de Control y Monitoreo"
];

const CONCESIONES = ["BALP", "SVIA", "BALP-SVIA"];

export default function Opportunities() {
  const { user, userRole, userSector, userPeaje, userSectorDisplay } = useAuth();
  const isSGI = userRole === 'SGI';
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterYear, setFilterYear] = useState(2026);
  // Si no es administrador (SGI), forzar el filtro a su propio sector
  const [filterSector, setFilterSector] = useState(isSGI ? "Todos" : userSector);

  useEffect(() => {
    setFilterSector(isSGI ? "Todos" : userSector);
  }, [isSGI, userSector]);

  const cargarDatos = () => {
    setLoading(true);
    listarRiesgos()
      .then(setRecords)
      .catch(err => { console.error(err); setRecords([]); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const matchesScope = (r) => {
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

  // Solo los administradores (SGI) ven riesgos de todos los sectores; el resto solo los de su sector
  const visibleRisks = records.filter(r =>
    r.tipo !== 'Oportunidad' &&
    (isSGI ? true : matchesUserSector(userSector, userPeaje, r.sector, r.concesion, r.peaje || r.sitio))
  );
  const filteredOpportunities = records.filter(r => r.tipo === 'Oportunidad' && matchesScope(r));

  const canEdit = (sector, concesion, sitio) => {
    if (userRole === 'SGI') return true;
    return matchesUserSector(userSector, userPeaje, sector, concesion, sitio);
  };

  return (
    <div className="module-container">
      <OpportunitiesMatrix
        opportunities={filteredOpportunities}
        allRisks={visibleRisks}
        loading={loading}
        filterYear={filterYear}
        setFilterYear={setFilterYear}
        filterSector={filterSector}
        setFilterSector={setFilterSector}
        sectores={SECTORES}
        concesiones={CONCESIONES}
        isSGI={isSGI}
        userSector={userSector}
        userPeaje={userPeaje}
        userSectorDisplay={userSectorDisplay}
        userEmail={user?.email || ''}
        canEdit={canEdit}
        onReload={cargarDatos}
      />
    </div>
  );
}
