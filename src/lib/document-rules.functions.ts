import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { ruleInputSchema,exceptionInputSchema } from '@/domain/document-rules';
import { z } from 'zod';
export const readDocumentRules=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');await new CloudIdentityRepository(context.supabase).current();
  const {CloudDocumentRulesRepository}=await import('@/infrastructure/document-rules-repository.server');const {DocumentRulesService}=await import('@/application/document-rules-service');
  return new DocumentRulesService(new CloudDocumentRulesRepository(context.supabase)).rules();
});
export const readDocumentRequirements=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({employeeId:z.string().uuid(),cutoff:z.string().date().nullable()}).parse(v)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');await new CloudIdentityRepository(context.supabase).current();
  const {CloudDocumentRulesRepository}=await import('@/infrastructure/document-rules-repository.server');const {DocumentRulesService}=await import('@/application/document-rules-service');
  return new DocumentRulesService(new CloudDocumentRulesRepository(context.supabase)).requirements(data.employeeId,data.cutoff);
});
export const saveDocumentRule=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>ruleInputSchema.parse(v)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');await new CloudIdentityRepository(context.supabase).current();
  const {CloudDocumentRulesRepository}=await import('@/infrastructure/document-rules-repository.server');const {DocumentRulesService}=await import('@/application/document-rules-service');
  return new DocumentRulesService(new CloudDocumentRulesRepository(context.supabase)).saveRule(data);
});
export const saveDocumentException=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>exceptionInputSchema.parse(v)).handler(async({data,context})=>{
  const {CloudIdentityRepository}=await import('@/infrastructure/cloud-repositories.server');await new CloudIdentityRepository(context.supabase).current();
  const {CloudDocumentRulesRepository}=await import('@/infrastructure/document-rules-repository.server');const {DocumentRulesService}=await import('@/application/document-rules-service');
  return new DocumentRulesService(new CloudDocumentRulesRepository(context.supabase)).saveException(data);
});