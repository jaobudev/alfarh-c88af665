import { it,expect } from 'vitest';
import { DocumentRulesService,type DocumentRulesRepository } from './document-rules-service';
it('reutiliza el repositorio fechado y no reinterpreta el corte histórico en el cliente',async()=>{
  let received:string|null=null;
  const repo:DocumentRulesRepository={rules:async()=>({ok:true,contracts:[],types:[],rules:[]}),requirements:async(_id,cutoff)=>{received=cutoff;return {ok:true,items:[{code:'EPS',name:'EPS',state:'pendiente',source:'regla',ruleId:null,exceptionId:null}],exceptions:[]};},saveRule:async()=>({ok:true}),saveException:async()=>({ok:true})};
  const view=await new DocumentRulesService(repo).requirements('a1fa0000-2026-4000-8000-000000000001','2026-12-04');expect(received).toBe('2026-12-04');expect(view.items[0]?.state).toBe('pendiente');
});