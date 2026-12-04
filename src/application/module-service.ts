import type { IdentityRepository } from './repositories';
import type { RpcResult } from '@/domain/modules';

/** Contract for authorized module use cases executed with the caller's identity (never service role). */
export interface ModuleGateway { call(fn:string,args:Record<string,unknown>):Promise<RpcResult>; }
/** Contract for private file storage; implementations run server-only. */
export interface PrivateFileStore { put(path:string,bytes:Uint8Array,mime:string):Promise<boolean>; get(path:string):Promise<Uint8Array|null>; }

export class ModuleService {
  constructor(private readonly ids:IdentityRepository, private readonly gateway:ModuleGateway) {}
  /** Every call first validates the app session (inactivity/absolute lifetime) server-side. */
  async run(fn:string,args:Record<string,unknown>){ await this.ids.current(); return this.gateway.call(fn,args); }
}
