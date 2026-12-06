import {PrivatePdfPolicy,type SubmissionInput} from '@/domain/document-submission';
import type {PrivateFileStore} from './module-service';
export interface SubmissionGateway {
 prepare(input:SubmissionInput,size:number,sha:string):Promise<{ok:boolean;error?:string;id?:string;path?:string;state?:string}>;
 finish(id:string,sha:string,success:boolean):Promise<{ok:boolean;error?:string}>;
}
/** The storage object is never an official document until an authorized review. */
export class DocumentSubmissionService {
 constructor(private readonly gateway:SubmissionGateway,private readonly store:PrivateFileStore){}
 async receive(input:SubmissionInput,bytes:Uint8Array,sha:string){
  if(!PrivatePdfPolicy.valid(bytes))return {ok:false,error:'Selecciona un PDF válido de hasta 10 MiB.'};
  const p=await this.gateway.prepare(input,bytes.length,sha);
  if(!p.ok||!p.id||!p.path)return {ok:false,error:p.error??'No se autorizó la carga.'};
  if(p.state==='recibido'||p.state==='aceptado')return {ok:true,id:p.id};
  // A prior interrupted request may have stored the same object. Verify its contents before finalizing.
  let saved=await this.store.put(p.path,bytes,'application/pdf');
  if(!saved){const existing=await this.store.get(p.path);saved=!!existing&&existing.length===bytes.length&&existing.every((v,i)=>v===bytes[i]);}
  const result=await this.gateway.finish(p.id,sha,saved);
  return saved&&result.ok?{ok:true,id:p.id}:{ok:false,error:result.error??'Carga no confirmada. Reintenta con el mismo archivo.'};
 }
}
