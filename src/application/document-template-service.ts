import {templateDraft, type TemplateDraft,type TemplateVersion} from '@/domain/document-templates';
export interface DocumentTemplateRepository {
  list():Promise<TemplateVersion[]>;
  save(draft:TemplateDraft):Promise<{ok:boolean;error?:string;revision?:number}>;
}
export class DocumentTemplateService {
  constructor(private readonly repository:DocumentTemplateRepository){}
  list(){return this.repository.list();}
  save(draft:TemplateDraft){return this.repository.save(templateDraft.parse(draft));}
}
