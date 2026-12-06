import { useState,type FormEvent } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { FileCheck2,Pencil,RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { readDocumentRules,readDocumentRequirements,saveDocumentRule,saveDocumentException } from '@/lib/document-rules.functions';
import { documentStateLabels,DocumentRequirement,type DocumentRuleState,type Requirement,type RulesView } from '@/domain/document-rules';
import { Field,Section,Msg,selectCls } from '@/components/modules/kit';

function nextDay(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));}
const sources={regla:'Regla del vínculo',excepcion:'Excepción vigente',antecedente:'Determinación anterior',requisito_aprobado:'Requisito aprobado'};
function Failure({error,retry}:{error:Error|null;retry:()=>void}){return <div role="alert" className="flex flex-wrap items-center gap-3 py-4 text-sm text-destructive"><p>{error?.message??'No se pudo cargar.'}</p><Button variant="outline" size="sm" onClick={retry}><RefreshCw/>Reintentar</Button></div>;}

export function CompanyDocumentRules(){
  const read=useServerFn(readDocumentRules);const query=useQuery({queryKey:['document-rules'],queryFn:()=>read()});
  const [contract,setContract]=useState('');const [selection,setSelection]=useState<{contractId:string;code:string}|null>(null);
  const data=query.data;const selectedContract=contract||data?.contracts[0]?.id||'';
  return <Section title="Reglas documentales por vínculo">
    {query.isPending?<p role="status" className="text-sm">Cargando reglas…</p>:query.isError?<Failure error={query.error} retry={()=>void query.refetch()}/>:data&&<>
      <Field id="rules-contract" label="Tipo de vinculación"><select id="rules-contract" className={selectCls} value={selectedContract} onChange={e=>setContract(e.target.value)}>{data.contracts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b text-muted-foreground"><tr><th className="py-2 pr-4">Documento</th><th className="py-2 pr-4">Regla más reciente</th><th className="py-2 pr-4">Desde</th><th className="py-2">Acción</th></tr></thead><tbody className="divide-y">{data.types.map(t=>{const rule=data.rules.filter(r=>r.contract_id===selectedContract&&r.catalog_code===t.code).sort((a,b)=>b.revision-a.revision)[0];return <tr key={t.code}><td className="py-3 pr-4">{t.name}</td><td className="py-3 pr-4">{rule?documentStateLabels[rule.state]:'Sin requisito general'}</td><td className="py-3 pr-4 whitespace-nowrap">{rule?.effective_on??'—'}</td><td className="py-3"><Button variant="outline" size="sm" disabled={!selectedContract} onClick={()=>setSelection({contractId:selectedContract,code:t.code})}><Pencil/>Configurar</Button></td></tr>;})}</tbody></table></div>
      <details className="mt-5 border-t pt-3"><summary className="cursor-pointer text-sm">Historial de reglas</summary><ul className="mt-3 divide-y text-sm">{data.rules.filter(r=>r.contract_id===selectedContract).map(r=><li key={r.id} className="py-3"><p>{data.types.find(t=>t.code===r.catalog_code)?.name??r.catalog_code} · {documentStateLabels[r.state]} · Versión {r.revision} · Desde {r.effective_on}</p><p className="mt-1 text-muted-foreground">{r.reason}</p><p className="text-xs text-muted-foreground">Evidencia: {r.evidence_reference}</p></li>)}</ul></details>
      {selection&&<RuleDialog key={selection.contractId+selection.code} selection={selection} data={data} close={()=>setSelection(null)}/>}
    </>}
  </Section>;
}
function RuleDialog({selection,data,close}:{selection:{contractId:string;code:string};data:RulesView;close:()=>void}){
  const previous=data.rules.filter(r=>r.contract_id===selection.contractId&&r.catalog_code===selection.code).sort((a,b)=>b.revision-a.revision)[0];
  const save=useServerFn(saveDocumentRule);const client=useQueryClient();
  return <RuleForm title="Configurar regla documental" name={data.types.find(t=>t.code===selection.code)?.name??selection.code} initialState={previous?.state??'pendiente'} code={selection.code} close={close} submit={async f=>{const result=await save({data:{...selection,...f,revision:previous?.revision??0}});if(!result.ok)throw new Error(result.error??'No se guardó.');await Promise.all([client.invalidateQueries({queryKey:['document-rules']}),client.invalidateQueries({queryKey:['document-requirements']}),client.invalidateQueries({queryKey:['mod']})]);}}/>;
}
type FormValues={state:DocumentRuleState;reason:string;evidence:string;from:string};
function RuleForm({title,name,initialState,code,close,submit,exception=false}:{title:string;name:string;initialState:DocumentRuleState;code:string;close:()=>void;submit:(form:FormValues,to:string|null)=>Promise<void>;exception?:boolean}){
  const [state,setState]=useState(initialState);const [reason,setReason]=useState('');const [evidence,setEvidence]=useState('');const [from,setFrom]=useState(nextDay);const [to,setTo]=useState('');const [legal,setLegal]=useState(false);const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
  async function send(e:FormEvent){e.preventDefault();setBusy(true);setMsg(null);try{await submit({state,reason,evidence,from},to||null);close();}catch(error){setMsg({ok:false,text:error instanceof Error?error.message:'No se pudo registrar.'});}finally{setBusy(false);}}
  const fixed=['IDENTIFICACION','CONTRATO'].includes(code);
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)close();}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{name}</DialogDescription></DialogHeader><form onSubmit={send} className="grid gap-4">
    <Field id="rule-state" label="Aplicación"><select id="rule-state" className={selectCls} value={state} onChange={e=>setState(e.target.value as DocumentRuleState)}>{(Object.keys(documentStateLabels) as DocumentRuleState[]).filter(s=>!fixed||s==='obligatorio').map(s=><option key={s} value={s}>{documentStateLabels[s]}</option>)}</select></Field>
    <Field id="rule-reason" label="Motivo y condición aplicable"><Textarea id="rule-reason" required minLength={10} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></Field>
    <Field id="rule-evidence" label="Referencia de evidencia"><Input id="rule-evidence" required minLength={10} maxLength={500} value={evidence} onChange={e=>setEvidence(e.target.value)}/></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field id="rule-from" label="Vigente desde"><Input id="rule-from" type="date" required min={nextDay()} value={from} onChange={e=>setFrom(e.target.value)}/></Field>{exception&&<Field id="rule-to" label="Hasta (opcional)"><Input id="rule-to" type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></Field>}</div>
    {exception&&<label className="flex items-start gap-2 text-sm"><Checkbox checked={legal} onCheckedChange={v=>setLegal(v===true)}/><span>He revisado las obligaciones aplicables y la evidencia; esta excepción no autoriza incumplimientos legales.</span></label>}
    <p className="text-xs text-muted-foreground">Los cambios rigen desde el siguiente día o una fecha posterior para preservar cortes anteriores.</p><Msg m={msg}/><div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={close}>Cancelar</Button><Button disabled={busy||(exception&&!legal)}><FileCheck2/>{busy?'Guardando…':'Registrar'}</Button></div>
  </form></DialogContent></Dialog>;
}

export function EmployeeDocumentRequirements({employeeId,canExcept}:{employeeId:string;canExcept:boolean}){
  const read=useServerFn(readDocumentRequirements);const save=useServerFn(saveDocumentException);const client=useQueryClient();
  const query=useQuery({queryKey:['document-requirements',employeeId],queryFn:()=>read({data:{employeeId,cutoff:null}})});
  const [selected,setSelected]=useState<Requirement|null>(null);
  return <div className="mt-6 border-t pt-4"><h3 className="mb-3 font-medium">Requisitos del expediente</h3>
    {query.isPending?<p role="status" className="text-sm">Resolviendo requisitos…</p>:query.isError?<Failure error={query.error} retry={()=>void query.refetch()}/>:query.data&&<>
      <ul className="divide-y border-y">{query.data.items.map(item=>{const requirement=new DocumentRequirement(item);return <li key={item.code} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{item.name} · <span className={requirement.isDeterminate?'text-foreground':'text-warning'}>{requirement.label}</span></p><p className="mt-1 text-xs text-muted-foreground">{sources[item.source]}</p></div>{canExcept&&<Button variant="outline" size="sm" onClick={()=>setSelected(item)}>Excepción justificada</Button>}</li>;})}</ul>
      {query.data.items.some(i=>i.state==='pendiente')&&<p className="mt-3 text-sm text-warning">Hay condiciones pendientes de definir. La integridad documental no se considera cumplida ni incumplida automáticamente.</p>}
      {canExcept&&query.data.exceptions.length>0&&<details className="mt-4"><summary className="cursor-pointer text-sm">Historial de excepciones</summary><ul className="mt-3 divide-y text-sm">{query.data.exceptions.map(x=><li key={x.id} className="py-3"><p>{x.code} · {documentStateLabels[x.state]} · {x.from} — {x.to??'Sin fecha final'}</p><p className="mt-1">{x.reason}</p><p className="text-xs text-muted-foreground">{x.actor} · {new Date(x.at).toLocaleString('es-CO')} · Evidencia: {x.evidence}</p></li>)}</ul></details>}
      {selected&&<RuleForm key={selected.code} title="Excepción individual" name={selected.name} initialState={selected.state} code={selected.code} exception close={()=>setSelected(null)} submit={async(form,to)=>{
        const previous=query.data?.exceptions.find(x=>x.code===selected.code);const result=await save({data:{employeeId,code:selected.code,...form,to,supersedes:previous?.id??null,legalConfirmed:true}});
        if(!result.ok)throw new Error(result.error??'No se registró.');await Promise.all([client.invalidateQueries({queryKey:['document-requirements',employeeId]}),client.invalidateQueries({queryKey:['mod']})]);
      }}/>}
    </>}
  </div>;
}