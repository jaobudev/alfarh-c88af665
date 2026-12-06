import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {readCompensation} from '@/lib/compensation.functions';
import {formatCop} from '@/domain/compensation';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Field,Msg,QueryFeedback,useAction} from '@/components/modules/kit';
export function SalaryCertificateAuthorization({employeeId}:{employeeId:string}){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const read=useServerFn(readCompensation);const [expanded,setExpanded]=useState(false);
 const q=useQuery({queryKey:['compensation',employeeId,today],queryFn:()=>read({data:{employeeId,cutoff:today}}),enabled:expanded});
 const [until,setUntil]=useState('');const [evidence,setEvidence]=useState('');const {act,msg,busy}=useAction();
 const current=q.data?.current;
 return <details className="mt-4 rounded border p-4" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}><summary className="cursor-pointer font-medium">Autorizar certificación con remuneración</summary>
 <p className="my-2 text-sm text-muted-foreground">RRHH registra la referencia de autorización y vigencia. El valor se toma de la remuneración registrada; no se modifica el salario.</p>
 {expanded&&<><QueryFeedback query={q}/>{q.data&&!current&&<p className="text-sm">No existe remuneración vigente.</p>}{current&&<form className="grid gap-3" onSubmit={async e=>{e.preventDefault();if(!until||until<today||evidence.trim().length<10)return;const r=await act({op:'docs.salaryAuthorization',employeeId,amount:Number(current.amount),currency:'COP',until,evidence},'Autorización registrada. Ya puedes solicitar el certificado con remuneración.');if(r?.ok){setUntil('');setEvidence('');}}}>
 <p className="font-medium">{formatCop(current.amount)}</p><Field id="salary-until" label="Vigente hasta"><Input id="salary-until" required type="date" min={today} value={until} onChange={e=>setUntil(e.target.value)}/></Field>
 <Field id="salary-evidence" label="Referencia de autorización individual"><Textarea id="salary-evidence" required minLength={10} maxLength={500} value={evidence} onChange={e=>setEvidence(e.target.value)}/></Field>
 <Button disabled={busy||!until||until<today||evidence.trim().length<10}>Registrar autorización</Button></form>}<Msg m={msg}/></>}
 </details>;
}
