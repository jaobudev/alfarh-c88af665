import { queryOptions } from '@tanstack/react-query';
import { loadPublicBrand,readCompany } from './company.functions';
export const brandQuery=queryOptions({queryKey:['company','brand'],queryFn:()=>loadPublicBrand(),staleTime:60000});
export const companyQuery=queryOptions({queryKey:['company','settings'],queryFn:()=>readCompany(),staleTime:30000});