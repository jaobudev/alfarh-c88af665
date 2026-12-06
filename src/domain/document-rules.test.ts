import { describe,it,expect } from 'vitest';
import { DocumentRequirement,exceptionInputSchema,type DocumentRuleState } from './document-rules';
function requirement(state:DocumentRuleState){return new DocumentRequirement({code:'EPS',name:'EPS',state,source:'regla',ruleId:null,exceptionId:null});}
describe('Decisión documental por vínculo',()=>{
  it('obligatorio exige documento',()=>{expect(requirement('obligatorio').requiresDocument).toBe(true);});
  it('opcional no exige documento',()=>{expect(requirement('opcional').requiresDocument).toBe(false);});
  it('no aplica no exige documento',()=>{expect(requirement('no_aplica').requiresDocument).toBe(false);});
  it('pendiente no determina cumplimiento ni incumplimiento',()=>{expect(requirement('pendiente').isDeterminate).toBe(false);expect(requirement('pendiente').requiresDocument).toBe(false);});
  const exception={employeeId:'a1fa0000-2026-4000-8000-000000000001',code:'EPS',state:'no_aplica',reason:'Fundamento documental revisado',evidence:'Referencia de evidencia individual',from:'2026-12-07',to:'2026-12-08',supersedes:null,legalConfirmed:true};
  it('excepción exige motivo, evidencia y revisión de obligaciones',()=>{expect(exceptionInputSchema.safeParse(exception).success).toBe(true);expect(exceptionInputSchema.safeParse({...exception,reason:''}).success).toBe(false);expect(exceptionInputSchema.safeParse({...exception,evidence:''}).success).toBe(false);expect(exceptionInputSchema.safeParse({...exception,legalConfirmed:false}).success).toBe(false);});
  it('vigencia final no puede preceder la inicial',()=>{expect(exceptionInputSchema.safeParse({...exception,to:'2026-12-06'}).success).toBe(false);});
});