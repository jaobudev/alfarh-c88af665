import type { CompensationPage,CompensationInput } from '@/domain/compensation';
export interface CompensationRepository {
  read(employeeId:string,cutoff:string):Promise<CompensationPage>;
  save(input:CompensationInput):Promise<{ok:boolean;error?:string|undefined}>;
}
export class CompensationService {
  constructor(private readonly repository:CompensationRepository){}
  read(employeeId:string,cutoff:string){return this.repository.read(employeeId,cutoff);}
  save(input:CompensationInput){return this.repository.save(input);}
}