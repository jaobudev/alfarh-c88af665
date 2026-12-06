import { exceptionInputSchema,ruleInputSchema,type ExceptionInput,type RuleInput,type RulesView,type RequirementView } from '@/domain/document-rules';
export interface DocumentRulesRepository {
  rules():Promise<RulesView>;
  requirements(employeeId:string,cutoff:string|null):Promise<RequirementView>;
  saveRule(input:RuleInput):Promise<{ok:boolean;error?:string}>;
  saveException(input:ExceptionInput):Promise<{ok:boolean;error?:string}>;
}
/** Shared entry point for company configuration and contextual employee exceptions. */
export class DocumentRulesService {
  constructor(private readonly repository:DocumentRulesRepository){}
  rules(){return this.repository.rules();}
  requirements(employeeId:string,cutoff:string|null){return this.repository.requirements(employeeId,cutoff);}
  saveRule(input:RuleInput){return this.repository.saveRule(ruleInputSchema.parse(input));}
  saveException(input:ExceptionInput){return this.repository.saveException(exceptionInputSchema.parse(input));}
}