import {z} from 'zod';
export const companyRole=z.enum(['ti','rrhh','jefe','empleado','direccion']);
export const permissionEntry=z.object({role:companyRole,permissionId:z.string().uuid(),resource:z.string(),action:z.string(),scope:z.enum(['all','own','assigned','aggregate','technical']),label:z.string(),enabled:z.boolean()});
export type PermissionEntry=z.infer<typeof permissionEntry>;
export const permissionChange=z.object({role:companyRole,permissionId:z.string().uuid(),enabled:z.boolean(),expected:z.boolean(),reason:z.string().trim().min(10).max(500)});
export const homeLayout=z.object({role:companyRole,revision:z.number().int().positive(),showFacts:z.boolean(),showShortcuts:z.boolean(),showNotices:z.boolean(),columns:z.union([z.literal(2),z.literal(3)])});
export type HomeLayout=z.infer<typeof homeLayout>;
export class HomePresentation {
 constructor(private readonly layout:Pick<HomeLayout,'showFacts'|'showShortcuts'|'showNotices'|'columns'>){}
 get grid(){return this.layout.columns===2?'sm:grid-cols-2':'sm:grid-cols-2 lg:grid-cols-3';}
 get facts(){return this.layout.showFacts;}
 get shortcuts(){return this.layout.showShortcuts;}
 get notices(){return this.layout.showNotices;}
}
