import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { NotificationRepository,SupportRepository } from '@/application/engagement-service';
import { notificationPage,ticketPage,ticketDetail } from '@/domain/engagement';
import { z } from 'zod';
const result=z.object({ok:z.boolean(),id:z.string().optional(),error:z.string().optional()});
class EngagementRpc {
  constructor(protected readonly client:SupabaseClient<Database>){}
  protected async call(name:string,args:Record<string,unknown>){
    const {data,error}=await (this.client.rpc as unknown as (n:string,a:Record<string,unknown>)=>Promise<{data:unknown;error:{code?:string}|null}>)(name,args);
    if(error){console.error('[engagement] operation=%s code=%s',name,error.code);throw new Error('No se pudo completar la solicitud. Revisa tu sesión.');}
    const r=result.parse(data);if(!r.ok)throw new Error(r.error??'Tu cuenta no tiene acceso a esta solicitud.');return data;
  }
}
export class CloudNotificationRepository extends EngagementRpc implements NotificationRepository {
  async list(i:Parameters<NotificationRepository['list']>[0]){return notificationPage.parse(await this.call('beta_notifications',{_page:i.page,_filter:i.filter,_source:i.source}));}
  async mark(i:Parameters<NotificationRepository['mark']>[0]){return result.parse(await this.call('beta_notification_mark',{_id:i.id,_source:i.source,_read:i.read}));}
}
export class CloudSupportRepository extends EngagementRpc implements SupportRepository {
  async list(page:number,state:string){return ticketPage.parse(await this.call('support_list',{_page:page,_state:state}));}
  async detail(id:string){return ticketDetail.parse(await this.call('support_detail',{_id:id}));}
  async create(input:Parameters<SupportRepository['create']>[0]){return result.parse(await this.call('support_create',{_d:input}));}
  async update(id:string,input:Parameters<SupportRepository['update']>[1]){return result.parse(await this.call('support_update',{_id:id,_d:input}));}
}