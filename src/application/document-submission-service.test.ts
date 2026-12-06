import {describe,it,expect} from 'vitest';
import {DocumentSubmissionService,type SubmissionGateway} from './document-submission-service';
import type {PrivateFileStore} from './module-service';
import type {SubmissionInput} from '@/domain/document-submission';
const id='00000000-0000-4000-8000-000000000001';
const input:SubmissionInput={key:id,kind:'otro',resourceId:null,name:'FICTICIO-documento.pdf',observations:'',base64:'JVBERi0xLjQ='};
const bytes=new TextEncoder().encode('%PDF-1.4\ncontenido ficticio');
describe('DocumentSubmissionService',()=>{
 it('rechaza contenido no PDF antes de autorizar o guardar',async()=>{
  let calls=0;
  const gateway:SubmissionGateway={prepare:async()=>{calls++;return {ok:true};},finish:async()=>{calls++;return {ok:true};}};
  const store:PrivateFileStore={put:async()=>{calls++;return true;},get:async()=>null};
  const result=await new DocumentSubmissionService(gateway,store).receive(input,new TextEncoder().encode('archivo no permitido'),'a'.repeat(64));
  expect(result.ok).toBe(false);expect(calls).toBe(0);
 });
 it('no vuelve a guardar un envío ya recibido',async()=>{
  let writes=0,finishes=0;
  const gateway:SubmissionGateway={prepare:async()=>({ok:true,id,path:'submissions/'+id+'/'+id+'.pdf',state:'recibido'}),finish:async()=>{finishes++;return {ok:true};}};
  const store:PrivateFileStore={put:async()=>{writes++;return true;},get:async()=>null};
  expect(await new DocumentSubmissionService(gateway,store).receive(input,bytes,'a'.repeat(64))).toEqual({ok:true,id});
  expect(writes).toBe(0);expect(finishes).toBe(0);
 });
 it('concilia una escritura interrumpida solo si el archivo coincide',async()=>{
  const results:boolean[]=[];
  const gateway:SubmissionGateway={prepare:async()=>({ok:true,id,path:'submissions/'+id+'/'+id+'.pdf',state:'pendiente'}),finish:async(_id,_sha,success)=>{results.push(success);return {ok:success};}};
  let stored=bytes;
  const store:PrivateFileStore={put:async()=>false,get:async()=>stored};
  const service=new DocumentSubmissionService(gateway,store);
  expect((await service.receive(input,bytes,'a'.repeat(64))).ok).toBe(true);
  stored=new TextEncoder().encode('%PDF-1.4\ncontenido diferente');
  expect((await service.receive(input,bytes,'a'.repeat(64))).ok).toBe(false);
  expect(results).toEqual([true,false]);
 });
});
