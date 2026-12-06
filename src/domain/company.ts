import { z } from 'zod';

const optionalText=(max:number)=>z.string().trim().max(max).nullable();
export const companyProfileSchema=z.object({
  revision:z.number().int().positive(), legalName:z.string().trim().min(2).max(160),
  tradeName:optionalText(160), appName:z.string().trim().min(2).max(60), nit:optionalText(30),
  address:optionalText(200),city:optionalText(100),websiteDomain:z.string().trim().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i).nullable().or(z.literal('')),
  theme:z.enum(['original','forest','ruby']),logoId:z.string().uuid().nullable(),faviconId:z.string().uuid().nullable(),
  futureLoginDomains:z.array(z.string().trim().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i)).max(20),
  futureDomainRestriction:z.boolean(),supportEmail:z.string().email().nullable().or(z.literal('')),
  alertsEmail:z.string().email().nullable().or(z.literal('')),recoveryEnabled:z.literal(false),rrhhUserDelegation:z.literal(false),
});
export type CompanyProfile=z.infer<typeof companyProfileSchema>;
export const brandSchema=z.object({appName:z.string(),legalName:z.string(),tradeName:z.string().nullable(),theme:z.enum(['original','forest','ruby']),revision:z.number(),logoPath:z.string().nullable(),logoMime:z.string().nullable(),faviconPath:z.string().nullable(),faviconMime:z.string().nullable()});
export type Brand=z.infer<typeof brandSchema>&{logoUrl:string|null;faviconUrl:string|null};
export const catalogKind=z.enum(['sites','areas','positions','projects','groups','contracts','identifications']);
export type CatalogKind=z.infer<typeof catalogKind>;
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const catalogSchema=z.object({
  id:z.string().uuid().nullable(),code:z.string().regex(/^[A-Z0-9_-]{2,30}$/),name:z.string().trim().min(2).max(120),
  active:z.boolean(),effectiveFrom:day,effectiveTo:day.nullable(),city:optionalText(100),address:optionalText(200),
  areaId:z.string().uuid().nullable(),groupId:z.string().uuid().nullable(),
  workSchedule:z.object({dailyHours:z.number().positive().max(24),workdays:z.array(z.enum(['1','2','3','4','5','6','7'])).min(1).max(7)}).nullable(),
}).refine(x=>!x.effectiveTo||x.effectiveTo>=x.effectiveFrom,{message:'La vigencia final debe ser posterior a la inicial.'});
export type CatalogInput=z.infer<typeof catalogSchema>;
export type CatalogItem=CatalogInput&{id:string;topHierarchy?:boolean};
export const relationSchema=z.object({kind:z.enum(['projectSite','areaPlacement']),siteId:z.string().uuid(),projectId:z.string().uuid().nullable(),areaId:z.string().uuid().nullable(),active:z.boolean()}).superRefine((v,c)=>{
  if(v.kind==='projectSite'&&!v.projectId)c.addIssue({code:'custom',message:'Selecciona el proyecto.'});
  if(v.kind==='areaPlacement'&&!v.areaId)c.addIssue({code:'custom',message:'Selecciona el área.'});
});
export type CompanyRelation=z.infer<typeof relationSchema>;
export type CompanyJson=string|number|boolean|null|CompanyJson[]|{[key:string]:CompanyJson};
export type CompanyView={ok:true;settings:CompanyProfile;security:Record<string,CompanyJson>;emailEnabled:boolean;history:Array<{revision:number;resource:string;recorded_at:string}>;projectSites:Array<{project_id:string;site_id:string}>;areaPlacements:Array<{area_id:string;site_id:string;project_id:string|null}>}&Record<CatalogKind,CatalogItem[]>;
export type CompanyResult={ok:boolean;error?:string|undefined;revision?:number|undefined};

/** Only raster formats are accepted; MIME labels alone are not trusted. */
export function validBrandImage(bytes:Uint8Array,mime:string){
  if(bytes.length===0||bytes.length>2*1024*1024)return false;
  if(mime==='image/png')return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  return mime==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
}