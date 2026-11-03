import type { State } from './store';
import type { ReportFilters } from './suite-types';
import { reportData, displayNumber, validFilters, historicalValue } from './report-domain';
import { weightedResult } from './suite-domain';
export const REPORT_NAMES=['Personal activo','Distribución','Rotación','Ausentismo','Integridad documental','Desempeño'];
export function authorizedReportRows(s:State,f:ReportFilters,report:string): (string|number)[][] {
 if(!['rrhh','direccion'].includes(s.role)||!validFilters(f)||!REPORT_NAMES.includes(report))throw new Error('Exportación denegada');
 const d=reportData(s,f),aggregate=s.role==='direccion';
 if(aggregate){if(report==='Desempeño')return [['Ciclo','Evaluaciones autorizadas'],...s.hr.suite.cycles.map(c=>[c.name,d.evaluations.filter(e=>e.cycleId===c.id).length])];return [['Indicador','Resultado'],['Plantilla activa',d.metrics.active],['Rotación',displayNumber(d.metrics.turnover)],['Ausentismo',displayNumber(d.metrics.absenteeism)],['Integridad documental',displayNumber(d.metrics.integrity)],['Área','Plantilla'],...d.areas.map(a=>[a.area,a.count])];}
 if(report==='Personal activo')return [['ID','Nombre ficticio','Dependencia','Contrato','Ingreso'],...d.active.map(e=>[e.id,e.name,historicalValue(s,e.id,'area',f.cutoff,e.area),historicalValue(s,e.id,'contract',f.cutoff,e.contract),e.hireDate])];
 if(report==='Distribución')return [['Dependencia','Activos'],...d.areas.map(a=>[a.area,a.count])];
 if(report==='Rotación')return [['Plantilla inicial','Plantilla final','Retiros','Rotación'],[d.start,d.end,d.retirements.length,displayNumber(d.metrics.turnover)],['ID','Retiro'],...d.retirements.map(e=>[e.id,s.hr.terminationDates[e.id]??''])];
 if(report==='Ausentismo')return [['Población','Horas elegibles','Horas programadas','Ausentismo'],[d.population.length,d.absent,d.scheduled,displayNumber(d.metrics.absenteeism)]];
 if(report==='Integridad documental')return [['ID','Estado','Obligatorios faltantes'],...d.documents.map(e=>[e.employeeId,e.missing.length?'Incompleto':'Íntegro',e.missing.join('; ')])];
 return [['ID','Ciclo','Resultado ponderado'],...d.evaluations.map(e=>{const c=s.hr.suite.cycles.find(c=>c.id===e.cycleId);return [e.employeeId,c?.name??'',displayNumber(c?weightedResult(c,e.scores):null,false)];})];
}
export function exportRows(s:State,f:ReportFilters,report:string){return [['EMPRESA ALFA S.A.S. · DEMOSTRACIÓN'],['Reporte',report],['Perfil',s.role],['Periodo',f.from,f.to],['Fecha de corte',f.cutoff],['Área',f.area||'Todas'],['Contrato',f.contract||'Todos'],['Parámetros',s.hr.suite.reportParameters.illustrative?'Ilustrativos':'Documentados'],[],...authorizedReportRows(s,f,report)];}
export function csvSerialize(rows:(string|number)[][]){return '\uFEFF'+rows.map(r=>r.map(v=>`"${String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')}"`).join(',')).join('\r\n');}
