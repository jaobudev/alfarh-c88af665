import { useEffect, useRef, useState } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type AskField={id:string;label:string;kind?:'text'|'number'|'textarea'|'date';minLength?:number;min?:number};
type Req={title:string;description?:string|undefined;confirmLabel?:string;destructive?:boolean;fields?:AskField[];resolve:(v:Record<string,string>|null)=>void};
let push:((r:Req)=>void)|null=null;

/** Accessible replacement for window.prompt: resolves with field values or null when cancelled. */
export function ask(o:Omit<Req,'resolve'>):Promise<Record<string,string>|null>{
  return new Promise(resolve=>{ if(!push){ resolve(null); return; } push({...o,resolve}); });
}
/** Accessible replacement for window.confirm. */
export async function confirmAsk(title:string,description?:string,confirmLabel='Confirmar',destructive=false){ return (await ask({title,description,confirmLabel,destructive}))!==null; }

/** Single host mounted in the protected layout; focus is trapped and returned by the dialog primitive. */
export function DialogHost(){
  const [req,setReq]=useState<Req|null>(null); const [vals,setVals]=useState<Record<string,string>>({}); const first=useRef<HTMLInputElement&HTMLTextAreaElement>(null);
  useEffect(()=>{ push=r=>{ setVals({}); setReq(r); }; return ()=>{ push=null; }; },[]);
  if(!req) return null;
  const errors=(req.fields??[]).map(f=>{ const v=(vals[f.id]??'').trim(); if(f.kind==='number'){ const n=Number(v); return v===''||!Number.isFinite(n)||(f.min!==undefined&&n<f.min)?`${f.label}: número válido requerido`:null; } return v.length<(f.minLength??1)?`${f.label}: mínimo ${f.minLength??1} caracteres`:null; }).filter(Boolean);
  const close=(v:Record<string,string>|null)=>{ req.resolve(v); setReq(null); };
  return <AlertDialog open onOpenChange={o=>{ if(!o) close(null); }}>
    <AlertDialogContent onOpenAutoFocus={e=>{ if(first.current){ e.preventDefault(); first.current.focus(); } }}>
      <AlertDialogHeader><AlertDialogTitle>{req.title}</AlertDialogTitle>{req.description&&<AlertDialogDescription>{req.description}</AlertDialogDescription>}</AlertDialogHeader>
      {req.fields?.length?<form id="ask-form" className="grid gap-3" onSubmit={e=>{e.preventDefault(); if(!errors.length) close(Object.fromEntries((req.fields??[]).map(f=>[f.id,(vals[f.id]??'').trim()])));}}>
        {req.fields.map((f,i)=><div key={f.id} className="grid gap-1.5"><Label htmlFor={'ask-'+f.id}>{f.label}</Label>
          {f.kind==='textarea'?<Textarea id={'ask-'+f.id} ref={i===0?first:undefined} rows={3} value={vals[f.id]??''} onChange={e=>setVals(v=>({...v,[f.id]:e.target.value}))}/>
          :<Input id={'ask-'+f.id} ref={i===0?first:undefined} type={f.kind==='number'?'number':f.kind==='date'?'date':'text'} inputMode={f.kind==='number'?'decimal':undefined} value={vals[f.id]??''} onChange={e=>setVals(v=>({...v,[f.id]:e.target.value}))}/>}</div>)}
        {errors.length>0&&<p className="text-xs text-muted-foreground" aria-live="polite">{errors[0]}</p>}
      </form>:null}
      <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel>
        <AlertDialogAction className={req.destructive?'bg-destructive text-destructive-foreground hover:bg-destructive/90':undefined} disabled={errors.length>0} onClick={e=>{ if(req.fields?.length){ e.preventDefault(); (document.getElementById('ask-form') as HTMLFormElement|null)?.requestSubmit(); } else close({}); }}>{req.confirmLabel??'Confirmar'}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>;
}
