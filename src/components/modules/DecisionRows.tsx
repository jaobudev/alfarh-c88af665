import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Trash2 } from 'lucide-react';
import { selectCls } from './kit';

/** Structured rows are serialized only at the form boundary, never edited as JSON. */
export function DecisionRows({kind,value,onChange}:{kind:'weights'|'rules'|'conditions';value:string;onChange:(value:string)=>void}){
  let rows:Array<Record<string,string|number|boolean>>=[];
  try{rows=JSON.parse(value||'[]') as typeof rows;}catch{rows=[];}
  const save=(next:typeof rows)=>onChange(JSON.stringify(next));
  const set=(i:number,key:string,v:string|number|boolean)=>save(rows.map((r,n)=>n===i?{...r,[key]:v}:r));
  return <div className="grid gap-3">{rows.map((r,i)=><div key={i} className="grid gap-2 border-b pb-3 sm:grid-cols-3">
    <Input aria-label={`Código ${i+1}`} value={String(r['code']??'')} onChange={e=>set(i,'code',e.target.value.toUpperCase())}/>
    {kind!=='conditions'&&<Input aria-label={`Nombre ${i+1}`} value={String(r['label']??'')} onChange={e=>set(i,'label',e.target.value)}/>}
    {kind==='weights'&&<Input aria-label={`Peso porcentual ${i+1}`} type="number" min="0" max="100" value={String(r['weight']??'')} onChange={e=>set(i,'weight',Number(e.target.value))}/>}
    {kind==='conditions'&&<select aria-label={`Condición ${i+1}`} className={selectCls} value={String(r['condition']??'cuando_aplique')} onChange={e=>set(i,'condition',e.target.value)}><option value="cuando_aplique">Cuando aplique</option><option value="segun_vinculo">Según vínculo</option></select>}
    {kind==='rules'&&<><select aria-label={`Categoría ${i+1}`} className={selectCls} value={String(r['category']??'ausencia')} onChange={e=>set(i,'category',e.target.value)}>{['remunerado','no_remunerado','ausencia','incapacidad'].map(c=><option key={c} value={c}>{c.replaceAll('_',' ')}</option>)}</select><select aria-label={`Soporte ${i+1}`} className={selectCls} value={String(r['support']??'cuando_corresponda')} onChange={e=>set(i,'support',e.target.value)}><option value="cuando_corresponda">Cuando corresponda</option><option value="obligatorio">Obligatorio</option></select><label className="flex items-center gap-2 text-sm"><Checkbox checked={r['protected']===true} onCheckedChange={v=>set(i,'protected',v===true)}/>Protegido</label></>}
    <Button type="button" variant="ghost" size="icon" aria-label={`Quitar fila ${i+1}`} onClick={()=>save(rows.filter((_,n)=>n!==i))}><Trash2/></Button>
  </div>)}<Button type="button" variant="outline" onClick={()=>save([...rows,kind==='weights'?{code:'',label:'',weight:0}:kind==='conditions'?{code:'',condition:'cuando_aplique'}:{code:'',label:'',category:'ausencia',support:'cuando_corresponda',protected:false}])}><Plus/>Añadir fila</Button></div>;
}