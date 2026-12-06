import {useState} from 'react';
import {z} from 'zod';
import {fillTemplate} from '@/domain/modules';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {listTemplates,saveTemplate} from '@/lib/document-templates.functions';
import {TEMPLATE_LABELS,templateDraft,DocumentTemplatePolicy,type TemplateKind,type TemplateVersion} from '@/domain/document-templates';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Section,Field,Msg,QueryFeedback,selectCls} from '@/components/modules/kit';

export function DocumentTemplates(){
 const read=useServerFn(listTemplates);const q=useQuery({queryKey:['document-templates'],queryFn:()=>read(),retry:false});const [kind,setKind]=useState<TemplateKind>('certificate');
 const versions=(q.data??[]).filter(v=>v.kind===kind).sort((a,b)=>b.revision-a.revision);const current=versions[0];
 return <Section title="Plantillas documentales"><p className="mb-3 text-sm text-muted-foreground">Configura el texto y firmante de cada documento. Las variables se completan al generarlo. Las versiones anteriores se conservan. No se aceptan macros, código ni firmas automáticas.</p>
 <label className="grid gap-1 text-sm">Tipo de documento<select className={selectCls} value={kind} onChange={e=>setKind(e.target.value as TemplateKind)}>{Object.entries(TEMPLATE_LABELS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
 <QueryFeedback query={q}/>{q.isSuccess&&<TemplateEditor key={kind+':'+(current?.revision??0)} kind={kind} {...(current?{current}:{})}/>}
 {versions.length>0&&<details className="mt-4"><summary className="cursor-pointer text-sm">Historial de versiones</summary>{versions.map(v=><details key={v.revision} className="mt-2 border p-3"><summary>Versión {v.revision} · {new Date(v.createdAt).toLocaleString('es-CO')}</summary><p className="mt-2 font-medium">{v.title}</p><p className="whitespace-pre-wrap text-sm">{v.body}</p><p className="text-sm">{v.signatory}</p></details>)}</details>}
 </Section>;
}
function TemplateEditor({kind,current}:{kind:TemplateKind;current?:TemplateVersion}){
 const save=useServerFn(saveTemplate);const client=useQueryClient();const [title,setTitle]=useState(current?.title??TEMPLATE_LABELS[kind]);const [body,setBody]=useState(current?.body??'');const [signatory,setSignatory]=useState(current?.signatory??'');const [busy,setBusy]=useState(false);const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 return <form className="mt-4 grid gap-3" onSubmit={async e=>{e.preventDefault();const parsed=templateDraft.safeParse({kind,revision:current?.revision??0,title,body,signatory});if(!parsed.success){setMsg({ok:false,text:parsed.error.issues[0]?.message??'Revisa la plantilla.'});return;}setBusy(true);try{const r=await save({data:parsed.data});setMsg({ok:r.ok,text:r.ok?'Nueva versión guardada.':r.error??'No se guardó.'});if(r.ok)await client.invalidateQueries({queryKey:['document-templates']});}catch{setMsg({ok:false,text:'No se pudo guardar la plantilla.'});}finally{setBusy(false);}}}>
 <Field id="tpl-import" label="Importar plantilla de texto o JSON"><Input id="tpl-import" type="file" accept=".txt,.json,text/plain,application/json" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{if(file.size>32768)throw new Error('Máximo 32 KiB.');const raw=(await file.text()).replace(/^\uFEFF/,'');if(file.name.toLowerCase().endsWith('.json')){const x=z.object({title:z.string(),body:z.string(),signatory:z.string()}).strict().parse(JSON.parse(raw));const parsed=templateDraft.parse({...x,kind,revision:current?.revision??0});setTitle(parsed.title);setBody(parsed.body);setSignatory(parsed.signatory);}else if(file.name.toLowerCase().endsWith('.txt')){if(raw.length>6000||raw.trim().length<20||DocumentTemplatePolicy.unknown(kind,raw).length)throw new Error('Contenido o variables inválidas.');setBody(raw);}else throw new Error('Usa TXT o JSON.');setMsg({ok:true,text:'Contenido importado al editor. Revisa y guarda una nueva versión.'});}catch{setMsg({ok:false,text:'Plantilla inválida. Usa texto UTF-8 o JSON con title, body y signatory; sin macros ni HTML.'});}}}/></Field>
 <p className="text-xs text-muted-foreground">La importación no ejecuta código ni conserva diseños Word/PDF. JSON: título, cuerpo y firmante; TXT: solo cuerpo.</p>
 <Field id="tpl-title" label="Título"><Input id="tpl-title" required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></Field>
 <Field id="tpl-body" label="Contenido"><Textarea id="tpl-body" required rows={10} maxLength={6000} value={body} onChange={e=>setBody(e.target.value)}/></Field>
 <p className="text-xs text-muted-foreground">Variables disponibles: {DocumentTemplatePolicy.variables(kind).map(v=>'{'+v+'}').join(' · ')}</p>
 <Field id="tpl-signatory" label="Nombre o cargo del firmante"><Input id="tpl-signatory" required maxLength={160} value={signatory} onChange={e=>setSignatory(e.target.value)}/></Field>
 <p className="text-xs text-muted-foreground">{current?'Versión vigente: '+current.revision:'Sin versión personalizada. Los certificados y vacaciones conservan su plantilla anterior; los documentos nuevos requieren configuración.'}</p>
 <details className="rounded border p-4"><summary className="cursor-pointer font-medium">Vista previa con datos ficticios</summary><div className="mt-3 rounded border bg-card p-6 text-sm"><p className="text-xs font-medium text-muted-foreground">VISTA PREVIA · SIN VALIDEZ</p><h3 className="my-4 text-center font-display text-xl">{title}</h3><p className="whitespace-pre-wrap">{fillTemplate(body,{empresa:'Empresa de demostración',nit:'NIT de ejemplo',direccion:'Dirección de ejemplo',ciudad:'Bogotá',nombre:'Persona de demostración',documento:'0000000000',tipo_documento:'CC',cargo:'Cargo de ejemplo',fecha_ingreso:'2025-01-01',fecha_retiro:'2026-12-01',contrato:'Término indefinido',estado:'Retirado',fecha_expedicion:'2026-12-06',salario:'3.000.000,00',moneda:'COP',tipo_remuneracion:'Salario mensual',desde:'2026-12-01',hasta:'2026-12-05',dias:5,aprobada:'2026-11-25'})}</p><p className="mt-8 border-t pt-2">{signatory}</p></div></details><Button disabled={busy}>Guardar nueva versión</Button><Msg m={msg}/>
 </form>;
}
