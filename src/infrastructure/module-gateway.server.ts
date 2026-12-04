import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { rpcResultSchema, type RpcResult } from '@/domain/modules';
import type { ModuleGateway, PrivateFileStore } from '@/application/module-service';

export class CloudModuleGateway implements ModuleGateway {
  constructor(private readonly client:SupabaseClient<Database>) {}
  async call(fn:string,args:Record<string,unknown>):Promise<RpcResult>{
    const {data,error}=await (this.client.rpc as unknown as (f:string,a:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>)(fn,args);
    if(error){ console.error('[module rpc]',fn); return {ok:false,error:'No se pudo completar la operación.'}; }
    if(data===null||data===undefined) return {ok:true};
    return rpcResultSchema.parse(data) as RpcResult;
  }
}
/** Private bucket accessed only after a database use case authorized the caller. */
export class CloudPrivateStore implements PrivateFileStore {
  private readonly bucket='alfarh-private';
  private async db(){ return (await import('@/integrations/supabase/client.server')).supabaseAdmin; }
  async put(path:string,bytes:Uint8Array,mime:string){ const {error}=await (await this.db()).storage.from(this.bucket).upload(path,bytes,{contentType:mime,upsert:false}); return !error; }
  async get(path:string){ const {data,error}=await (await this.db()).storage.from(this.bucket).download(path); if(error||!data) return null; return new Uint8Array(await data.arrayBuffer()); }
}
