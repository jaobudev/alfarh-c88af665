import type { NotificationPage,TicketDetail,TicketPage } from '@/domain/engagement';
export interface NotificationRepository {
  list(input:{page:number;filter:'all'|'unread'|'read';source:'all'|'event'|'academic'}):Promise<NotificationPage>;
  mark(input:{id:string;source:'event'|'academic';read:boolean}):Promise<{ok:boolean}>;
}
export class NotificationService {
  constructor(private readonly repository:NotificationRepository){}
  list(input:Parameters<NotificationRepository['list']>[0]){return this.repository.list(input);}
  mark(input:Parameters<NotificationRepository['mark']>[0]){return this.repository.mark(input);}
}
export interface SupportRepository {
  list(page:number,state:string):Promise<TicketPage>;
  detail(id:string):Promise<TicketDetail>;
  create(input:{category:string;subject:string;description:string;key:string}):Promise<{ok:boolean;id?:string|undefined;error?:string|undefined}>;
  update(id:string,input:{message?:string|undefined;state?:string|undefined;assignedTo?:string|null|undefined}):Promise<{ok:boolean;error?:string|undefined}>;
}
export class SupportService {
  constructor(private readonly repository:SupportRepository){}
  list(page:number,state:string){return this.repository.list(page,state);}
  detail(id:string){return this.repository.detail(id);}
  create(input:Parameters<SupportRepository['create']>[0]){return this.repository.create(input);}
  update(id:string,input:Parameters<SupportRepository['update']>[1]){return this.repository.update(id,input);}
}