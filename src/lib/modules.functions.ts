import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { decisionValueSchemas } from '@/domain/modules';
import { evaluationScheduleSchema } from '@/domain/evaluation-schedule';

type JsonValue=string|number|boolean|null|JsonValue[]|{[k:string]:JsonValue};
type Plain={ok:boolean;[k:string]:JsonValue};
/** Server functions return plain JSON DTOs only. */
function plain(r:unknown):Plain{ return JSON.parse(JSON.stringify(r)) as Plain; }
const id=z.string().uuid(), day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/), idem=z.string().regex(/^[A-Za-z0-9_-]{8,80}$/), reason=z.string().trim().max(1000);
const optId=id.nullable();
const reportExtras={project:optId.optional(),city:z.string().trim().max(100).nullable().optional(),position:optId.optional()};
/** Whitelisted operations: each maps to one authorized database use case. The browser never chooses an RPC name. */
const op=z.discriminatedUnion('op',[
  z.object({op:z.literal('workspace.counts')}),
  z.object({op:z.literal('eval.evaluators'),employeeId:id}),
  z.object({op:z.literal('nov.search'),employeeId:optId,search:z.string().trim().max(160),state:z.enum(['','radicada','en_aprobacion','aprobada','rechazada','cancelada']),page:z.number().int().min(1)}),
  z.object({op:z.literal('docs.list'),employeeId:id}),
  z.object({op:z.literal('docs.retire'),documentId:id}),
  z.object({op:z.literal('docs.alerts')}),
  z.object({op:z.literal('docs.types')}),
  z.object({op:z.literal('docs.saveType'),code:z.string().regex(/^[A-Z0-9_-]{2,30}$/),label:z.string().trim().min(3).max(120)}),
  z.object({op:z.literal('docs.runAlerts')}),
  z.object({op:z.literal('docs.salaryAuthorization'),employeeId:id,amount:z.number().positive(),currency:z.string().regex(/^[A-Z]{3}$/),until:day,evidence:z.string().trim().min(10).max(500)}),
  z.object({op:z.literal('vac.overview'),employeeId:id}),
  z.object({op:z.literal('vac.queue')}),
  z.object({op:z.literal('vac.submit'),employeeId:id,from:day,to:day,reason,draft:z.boolean(),idempotencyKey:idem,exceptionId:optId}),
  z.object({op:z.literal('vac.transition'),requestId:id,action:z.enum(['radicar','en_aprobacion','aprobar','rechazar','cancelar','disfrutar']),reason:reason.nullable()}),
  z.object({op:z.literal('vac.movement'),employeeId:id,kind:z.enum(['reconocido','ajuste','compensado']),days:z.number().min(-365).max(365).refine(v=>v!==0),reason}),
  z.object({op:z.literal('vac.signed'),requestId:id,versionId:optId,verify:z.boolean()}),
  z.object({op:z.literal('vac.holiday'),day,label:z.string().trim().max(120),remove:z.boolean()}),
  z.object({op:z.literal('vac.extendHolidays'),year:z.number().int().min(1900).max(2200)}),
  z.object({op:z.literal('nov.types')}),
  z.object({op:z.literal('nov.saveType'),typeId:optId,type:z.object({code:z.string().regex(/^[A-Za-z0-9_-]{2,30}$/),label:z.string().trim().min(3).max(120),category:z.enum(['remunerado','no_remunerado','ausencia','incapacidad']),requiresSupport:z.boolean(),health:z.boolean(),requiredFields:z.array(z.string().regex(/^[a-z_]{2,40}$/)).max(10),countsAbsence:z.boolean(),active:z.boolean()})}),
  z.object({op:z.literal('nov.submit'),employeeId:id,typeId:id,from:day,to:day,hours:z.number().positive().max(2000),details:z.record(z.string(),z.string().max(300)),health:z.object({certificateReference:z.string().trim().max(80),issuer:z.string().trim().max(120)}).nullable(),idempotencyKey:idem,exceptionId:optId}),
  z.object({op:z.literal('nov.transition'),noveltyId:id,action:z.enum(['en_aprobacion','aprobar','rechazar','cancelar','corregir']),reason:reason.nullable(),changes:z.object({hours:z.number().positive().optional(),startsOn:day.optional(),endsOn:day.optional(),supportVersionId:id.optional()}).nullable()}),
  z.object({op:z.literal('nov.list'),employeeId:optId}),
  z.object({op:z.literal('nov.dailyHours'),noveltyId:id,days:z.array(z.object({day,hours:z.number().min(0).max(24)})).min(1).max(366),reason:z.string().trim().min(10).max(500)}),
  z.object({op:z.literal('eval.overview')}),
  z.object({op:z.literal('eval.academic')}),
  z.object({op:z.literal('eval.academicSearch'),search:z.string().trim().max(160),cycleId:optId,state:z.enum(['','borrador','activo','cerrado']),page:z.number().int().min(1)}),
  z.object({op:z.literal('eval.admin'),action:z.enum(['competency','cycle','weights','assign','activate','close','reopen','publish']),payload:z.record(z.string(),z.unknown())}),
  z.object({op:z.literal('eval.schedule'),schedule:evaluationScheduleSchema}),
  z.object({op:z.literal('eval.reminders')}),
  z.object({op:z.literal('eval.score'),evaluationId:id,scores:z.record(id,z.number()),observations:z.string().trim().max(2000).optional()}),
  z.object({op:z.literal('rep.filters')}),
  z.object({op:z.literal('rep.schedule'),employeeId:id,from:day,to:day.nullable(),dailyHours:z.number().positive().max(24),workdays:z.array(z.enum(['1','2','3','4','5','6','7'])).min(1)}),
  z.object({op:z.literal('rep.indicators'),from:day,to:day,cutoff:day,site:optId,area:optId,contract:optId,...reportExtras}),
  z.object({op:z.literal('tr.admin'),action:z.enum(['users','grant','revoke','assign','audit','security_summary','defects','defect']),payload:z.record(z.string(),z.unknown())}),
  z.object({op:z.literal('tr.decision'),key:z.string().regex(/^[a-z0-9_.]+$/),value:z.unknown(),evidence:z.string().trim().min(10).max(500)}),
  z.object({op:z.literal('tr.jobs'),action:z.enum(['overview','enable','disable','run','release_held']),code:z.string().regex(/^[a-z0-9_.]+$/).optional()}),
  z.object({op:z.literal('tr.exceptions'),action:z.enum(['list','request','approve','reject']),payload:z.record(z.string(),z.unknown())}),
]);
type Op=z.infer<typeof op>;
function toRpc(o:Op):[string,Record<string,unknown>]{
  switch(o.op){
    case 'workspace.counts': return ['workspace_counts',{}];
    case 'eval.evaluators': return ['m5_evaluator_choices',{_employee:o.employeeId}];
    case 'nov.search': return ['m4_list_page',{_employee:o.employeeId,_search:o.search,_state:o.state,_page:o.page}];
    case 'docs.list': return ['m2_list_documents',{_employee:o.employeeId}];
    case 'docs.retire': return ['m2_retire_document',{_document:o.documentId}];
    case 'docs.alerts': return ['m2_list_alerts',{}];
    case 'docs.types': return ['m2_document_types',{}];
    case 'docs.saveType': return ['m2_save_document_type',{_code:o.code,_label:o.label}];
    case 'docs.runAlerts': return ['m2_generate_alerts',{}];
    case 'docs.salaryAuthorization': return ['m2_salary_authorization',{_employee:o.employeeId,_amount:o.amount,_currency:o.currency,_until:o.until,_evidence:o.evidence}];
    case 'vac.overview': return ['m3_overview',{_employee:o.employeeId}];
    case 'vac.queue': return ['m3_pending_approvals',{}];
    case 'vac.submit': return ['m3_submit',{_employee:o.employeeId,_from:o.from,_to:o.to,_reason:o.reason,_draft:o.draft,_idem:o.idempotencyKey,_exception:o.exceptionId}];
    case 'vac.transition': return ['m3_transition',{_id:o.requestId,_action:o.action,_reason:o.reason}];
    case 'vac.movement': return ['m3_record_movement',{_employee:o.employeeId,_kind:o.kind,_days:o.days,_reason:o.reason}];
    case 'vac.signed': return ['m3_signed',{_id:o.requestId,_version:o.versionId,_verify:o.verify}];
    case 'vac.holiday': return ['m3_save_holiday',{_day:o.day,_label:o.label,_remove:o.remove}];
    case 'vac.extendHolidays': return ['m3_extend_holidays',{_year:o.year}];
    case 'nov.types': return ['m4_types',{}];
    case 'nov.saveType': return ['m4_save_type',{_id:o.typeId,_d:o.type}];
    case 'nov.submit': return ['m4_submit',{_employee:o.employeeId,_type:o.typeId,_from:o.from,_to:o.to,_hours:o.hours,_details:o.details,_health:o.health,_idem:o.idempotencyKey,_exception:o.exceptionId}];
    case 'nov.transition': return ['m4_transition',{_id:o.noveltyId,_action:o.action,_reason:o.reason,_changes:o.changes??{}}];
    case 'nov.list': return ['m4_list',{_employee:o.employeeId}];
    case 'nov.dailyHours': return ['m4_set_daily_hours',{_novelty:o.noveltyId,_days:o.days,_reason:o.reason}];
    case 'eval.overview': return ['m5_overview',{}];
    case 'eval.academic': return ['m5_academic_overview',{}];
    case 'eval.academicSearch': return ['m5_academic_search',{_d:{search:o.search,cycleId:o.cycleId,state:o.state,page:o.page}}];
    case 'eval.admin': return ['m5_admin',{_action:o.action,_d:o.payload}];
    case 'eval.schedule': return ['m5_admin',{_action:'assign',_d:o.schedule}];
    case 'eval.reminders': return ['beta_evaluation_reminders',{}];
    case 'eval.score': return ['beta_evaluation_score',{_evaluation:o.evaluationId,_scores:o.scores,_observations:o.observations??null}];
    case 'rep.filters': return ['beta_m6_filters',{}];
    case 'rep.schedule': return ['m6_set_schedule',{_employee:o.employeeId,_from:o.from,_to:o.to,_daily:o.dailyHours,_workdays:o.workdays}];
    case 'rep.indicators': return ['beta_m6_indicators',{_from:o.from,_to:o.to,_cutoff:o.cutoff,_site:o.site,_area:o.area,_contract:o.contract,_project:o.project??null,_city:o.city??null,_position:o.position??null}];
    case 'tr.admin': return ['tr_admin',{_action:o.action,_d:o.payload}];
    case 'tr.decision': return ['tr_record_decision',{_key:o.key,_value:o.value,_evidence:o.evidence}];
    case 'tr.jobs': return ['tr_jobs',{_action:o.action,_d:{code:o.code??null}}];
    case 'tr.exceptions': return ['tr_exceptions',{_action:o.action,_d:o.payload}];
  }
}
export const runModule=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>{
    const parsed=op.parse(d);
    if(parsed.op==='tr.decision'){ const schema=decisionValueSchemas[parsed.key]; if(!schema) throw new Error('Decisión no configurable desde la aplicación.'); return {...parsed,value:schema.parse(parsed.value)}; }
    return parsed;
  })
  .handler(async({data,context})=>{ const {moduleService}=await import('./modules.server'); const [fn,args]=toRpc(data); return plain(await (await moduleService(context.supabase)).run(fn,args)); });

const MAX_UPLOAD=25*1024*1024; // transport ceiling only; the approved m2.max_file_size is enforced in the database use case
export const uploadDocument=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({employeeId:id,documentId:optId,catalogId:optId,title:z.string().trim().min(3).max(160),classification:z.enum(['interno','confidencial','restringido']),purpose:z.enum(['expediente','certificado','soporte_administrativo','desprendible','carta_vacaciones','soporte_novedad']),expiresOn:day.nullable(),fileName:z.string().min(3).max(200),mime:z.string().min(3).max(120),base64:z.string().max(Math.ceil(MAX_UPLOAD*4/3)+8),observations:z.string().trim().max(500).nullable().optional()}).parse(d))
  .handler(async({data,context})=>{
    const {moduleService,privateStore}=await import('./modules.server');
    const {createHash}=await import('node:crypto');
    const bytes=Buffer.from(data.base64,'base64');
    const {DocumentFilePolicy}=await import('@/domain/document-file-policy');
    if(!DocumentFilePolicy.valid(data.fileName,data.mime,bytes))return plain({ok:false,error:'El contenido, extensión o tamaño del archivo no coincide con los formatos autorizados.'});
    const svc=await moduleService(context.supabase);
    const prep=await svc.run('beta_prepare_version',{_employee:data.employeeId,_document:data.documentId,_catalog:data.catalogId,_title:data.title,_classification:data.classification,_purpose:data.purpose,_name:data.fileName,_mime:data.mime,_size:bytes.length,_expires:data.expiresOn,_observations:data.observations??null});
    if(!prep.ok) return plain(prep);
    const ok=await (await privateStore()).put(String(prep['path']),new Uint8Array(bytes),data.mime);
    const fin=await svc.run('m2_finish_version',{_version:prep['versionId'],_sha:createHash('sha256').update(bytes).digest('hex'),_success:ok});
    return plain(ok&&fin.ok?{ok:true,versionId:String(prep['versionId']),version:Number(prep['version'])}:{ok:false,error:'No se pudo guardar el archivo en el almacenamiento privado.'});
  });
export const downloadDocument=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({versionId:id}).parse(d))
  .handler(async({data,context})=>{
    const {moduleService,privateStore}=await import('./modules.server');
    const auth=await (await moduleService(context.supabase)).run('m2_authorize_download',{_version:data.versionId});
    if(!auth.ok) return {ok:false as const,error:auth.error??'Acceso denegado.'};
    const bytes=await (await privateStore()).get(String(auth['path']));
    return bytes?{ok:true as const,name:String(auth['name']),mime:String(auth['mime']),base64:Buffer.from(bytes).toString('base64')}:{ok:false as const,error:'Archivo no disponible.'};
  });
export const generatePdf=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.discriminatedUnion('kind',[z.object({kind:z.literal('certificate'),employeeId:id,salary:z.boolean().optional()}),z.object({kind:z.literal('vacation_letter'),requestId:id}),z.object({kind:z.literal('digital_card'),employeeId:id}),z.object({kind:z.literal('termination_letter'),employeeId:id}),z.object({kind:z.literal('exit_exam_letter'),employeeId:id})]).parse(d))
  .handler(async({data,context})=>{
    const {moduleService,renderPdf}=await import('./modules.server');
    const svc=await moduleService(context.supabase);
    const r=await svc.run('beta_document_data',{_kind:data.kind==='certificate'?(data.salary?'certificate_salary':'certificate'):data.kind,_resource:data.kind==='vacation_letter'?data.requestId:data.employeeId});
    if(!r.ok) return {ok:false as const,error:r.error??'No autorizado.'};
    const tpl=z.object({title:z.string(),body:z.string(),signatory:z.string()}).parse(r['template']);
    return {ok:true as const,name:({certificate:'certificado-laboral',vacation_letter:'carta-vacaciones',digital_card:'carnet-digital',termination_letter:'carta-terminacion',exit_exam_letter:'carta-examen-egreso'}[data.kind])+'.pdf',base64:await renderPdf(tpl,r['data'] as Record<string,unknown>,data.kind,context.supabase)};
  });
export const exportReport=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({format:z.enum(['csv','xlsx']),detail:z.boolean(),from:day,to:day,cutoff:day,site:optId,area:optId,contract:optId,...reportExtras}).parse(d))
  .handler(async({data,context})=>{
    const {moduleService,buildExport}=await import('./modules.server');
    const svc=await moduleService(context.supabase);
    const ind=await svc.run('beta_m6_indicators',{_from:data.from,_to:data.to,_cutoff:data.cutoff,_site:data.site,_area:data.area,_contract:data.contract,_project:data.project??null,_city:data.city??null,_position:data.position??null});
    if(!ind.ok) return {ok:false as const,error:ind.error??'No autorizado.'};
    const labels=z.record(z.string()).parse(ind['filterLabels']);
    const header={'Periodo desde':data.from,'Periodo hasta':data.to,'Fecha de corte':data.cutoff,'Sede':labels['site']??'Todas','Área':labels['area']??'Todas','Contrato':labels['contract']??'Todos','Proyecto':labels['project']??'Todos','Ciudad':labels['city']??'Todas','Cargo':labels['position']??'Todos','Generado':new Date().toISOString(),'Nota':'Solicitudes y novedades según estado actual; población a corte.'};
    let rows:Array<Record<string,unknown>>;
    if(data.detail){ const det=await svc.run('beta_m6_detail_rows',{_cutoff:data.cutoff,_site:data.site,_area:data.area,_contract:data.contract,_project:data.project??null,_city:data.city??null,_position:data.position??null}); if(!det.ok) return {ok:false as const,error:det.error??'Detalle no autorizado.'}; rows=det['rows'] as Array<Record<string,unknown>>; }
    else { const fmt=(k:string)=>{const v=(ind[k] as {value:number|null;reason?:string}); return v.value===null?'No calculable ('+(v.reason??'')+')':v.value;}; rows=[{indicador:'Plantilla activa a corte',valor:ind['headcount']},{indicador:'Rotación %',valor:fmt('turnover')},{indicador:'Ausentismo %',valor:fmt('absenteeism')},{indicador:'Horas programadas reales',valor:ind['scheduledHours']??'No calculable'},{indicador:'Licencias programadas (horas separadas)',valor:ind['scheduledLicensesHours']??'No calculable'},{indicador:'Integridad documental %',valor:fmt('documentIntegrity')},{indicador:'Desempeño promedio',valor:fmt('performance')},{indicador:'Vacaciones pendientes (estado actual)',valor:ind['pendingVacations']??'No calculable'}]; for(const [key,label] of [['byContract','Contrato'],['byArea','Área'],['byPosition','Cargo'],['noveltyTypes','Novedad aprobada']] as const){const group=z.array(z.object({name:z.string(),value:z.number()})).parse(ind[key]);for(const row of group)rows.push({indicador:label+': '+row.name,valor:row.value});} }
    await svc.run('m6_log_export',{_format:data.format,_detail:data.detail});
    return {ok:true as const,name:`alfarh-${data.detail?'detalle':'indicadores'}-${data.cutoff}.${data.format}`,base64:await buildExport(data.format,header,rows)};
  });

/** TI-triggered dispatch of the e-mail outbox. Works only when a provider adapter is configured server-side and sender/channel are approved. */
export const dispatchEmailOutbox=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .handler(async({context})=>{
    const {moduleService}=await import('./modules.server');
    const gate=await (await moduleService(context.supabase)).run('tr_jobs',{_action:'overview',_d:{}});
    if(!gate.ok) return {ok:false as const,error:gate.error??'No autorizado.'};
    if(!gate['emailReady']) return {ok:false as const,error:'Remitente o canal de correo pendientes de aprobación (email.sender, m2.alert_channels).'};
    const {dispatchOutbox}=await import('@/infrastructure/email-dispatcher.server');
    return dispatchOutbox();
  });