import { z } from 'zod';

export const documentRuleState=z.enum(['obligatorio','opcional','no_aplica','pendiente']);
export type DocumentRuleState=z.infer<typeof documentRuleState>;
export const documentStateLabels:Record<DocumentRuleState,string>={obligatorio:'Obligatorio',opcional:'Opcional',no_aplica:'No aplica',pendiente:'Pendiente de definir'};
const day=z.string().date();
export const ruleInputSchema=z.object({contractId:z.string().uuid(),code:z.string().regex(/^[A-Z0-9_-]{2,30}$/),state:documentRuleState,revision:z.number().int().nonnegative(),reason:z.string().trim().min(10).max(1000),evidence:z.string().trim().min(10).max(500),from:day});
export const exceptionInputSchema=ruleInputSchema.omit({contractId:true,revision:true}).extend({employeeId:z.string().uuid(),to:day.nullable(),supersedes:z.string().uuid().nullable(),legalConfirmed:z.literal(true)}).refine(v=>!v.to||v.to>=v.from,{message:'La vigencia final no puede preceder la inicial.'});
export type RuleInput=z.infer<typeof ruleInputSchema>;
export type ExceptionInput=z.infer<typeof exceptionInputSchema>;
export const requirementSchema=z.object({code:z.string(),name:z.string(),state:documentRuleState,source:z.enum(['regla','excepcion','antecedente','requisito_aprobado']),ruleId:z.string().uuid().nullable(),exceptionId:z.string().uuid().nullable()});
export type Requirement=z.infer<typeof requirementSchema>;
export const requirementViewSchema=z.object({ok:z.literal(true),items:z.array(requirementSchema),exceptions:z.array(z.object({id:z.string().uuid(),code:z.string(),state:documentRuleState,reason:z.string(),evidence:z.string(),from:day,to:day.nullable(),at:z.string(),actor:z.string()}))});
export type RequirementView=z.infer<typeof requirementViewSchema>;
export const rulesViewSchema=z.object({ok:z.literal(true),contracts:z.array(z.object({id:z.string().uuid(),name:z.string()})),types:z.array(z.object({code:z.string(),name:z.string()})),rules:z.array(z.object({id:z.string().uuid(),contract_id:z.string().uuid(),catalog_code:z.string(),state:documentRuleState,revision:z.number().int(),reason:z.string(),evidence_reference:z.string(),effective_on:day,recorded_at:z.string()}))});
export type RulesView=z.infer<typeof rulesViewSchema>;
/** Presentation semantics only. SQL owns dated applicability and exception precedence. */
export class DocumentRequirement {
  constructor(readonly value:Requirement){}
  get requiresDocument(){return this.value.state==='obligatorio';}
  get isDeterminate(){return this.value.state!=='pendiente';}
  get label(){return documentStateLabels[this.value.state];}
}