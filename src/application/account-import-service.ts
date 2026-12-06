import type { AccountImportRow,ImportAccountEntry,AccountImportOutcome } from '@/domain/account-import';

export type ImportedCredential={email:string;role:ImportAccountEntry['role'];employeeCode:string|null;temporaryPassword:string};
export interface AccountImportGateway {
  process(entry:ImportAccountEntry,updateNames:boolean):Promise<{status:'creado'|'actualizado'|'omitido'|'error';detail:string;credential?:ImportedCredential}>;
}

/** Sequential, recoverable import. Unknown transport failures stop the batch to avoid duplicate operations. */
export class AccountImportService {
  constructor(private readonly gateway:AccountImportGateway){}
  async run(rows:readonly AccountImportRow[],updateNames:boolean,onProgress:(outcomes:AccountImportOutcome[],credentials:ImportedCredential[])=>void){
    const outcomes:AccountImportOutcome[]=[],credentials:ImportedCredential[]=[];
    let stopped=false;
    for(const row of rows){
      if(!row.entry){outcomes.push({row:row.row,identifier:row.identifier,status:'error',detail:row.error??'Fila inválida.'});}
      else if(stopped){outcomes.push({row:row.row,identifier:row.identifier,status:'no_procesado',detail:'Lote detenido. Revisa las cuentas existentes antes de reintentar.'});}
      else {
        try {
          const result=await this.gateway.process(row.entry,updateNames);
          outcomes.push({row:row.row,identifier:row.identifier,status:result.status,detail:result.detail});
          if(result.credential)credentials.push(result.credential);
        }catch{
          outcomes.push({row:row.row,identifier:row.identifier,status:'no_procesado',detail:'Resultado no confirmado. Consulta Usuarios antes de repetir esta fila.'});
          stopped=true;
        }
      }
      onProgress([...outcomes],[...credentials]);
    }
  }
}
