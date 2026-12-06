import type { CompanyProfile,CompanyView,CompanyResult,CatalogKind,CatalogInput,CompanyRelation } from '@/domain/company';

export interface CompanyRepository {
  read():Promise<CompanyView>;
  save(profile:CompanyProfile):Promise<CompanyResult>;
  saveCatalog(kind:CatalogKind,input:CatalogInput):Promise<CompanyResult>;
  saveRelation(input:CompanyRelation):Promise<CompanyResult>;
}
/** SQL is authoritative for permission, concurrency and transactional history. */
export class CompanyService {
  constructor(private readonly repository:CompanyRepository){}
  read(){return this.repository.read();}
  save(profile:CompanyProfile){return this.repository.save(profile);}
  saveCatalog(kind:CatalogKind,input:CatalogInput){return this.repository.saveCatalog(kind,input);}
  saveRelation(input:CompanyRelation){return this.repository.saveRelation(input);}
}