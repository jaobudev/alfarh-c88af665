import {describe,it,expect} from 'vitest';
import {DocumentTemplatePolicy,templateDraft} from './document-templates';
describe('DocumentTemplatePolicy',()=>{
 it('separa las variables de salario',()=>{expect(DocumentTemplatePolicy.unknown('certificate','{nombre} {salario}')).toEqual(['salario']);expect(DocumentTemplatePolicy.unknown('certificate_salary','{salario} {moneda}')).toEqual([]);});
 it('rechaza variables fuera del contrato',()=>{expect(templateDraft.safeParse({kind:'digital_card',revision:0,title:'Carnet digital',body:'Identificación de {nombre} y secreto {password}',signatory:'Recursos Humanos'}).success).toBe(false);});
});
