import { describe,it,expect } from 'vitest';
import { validBrandImage,companyProfileSchema } from './company';

describe('Límites de identidad visual Beta',()=>{
  it('acepta un encabezado PNG válido dentro del límite de 2 MB',()=>{
    const image=new Uint8Array(2*1024*1024);image.set([137,80,78,71,13,10,26,10]);
    expect(validBrandImage(image,'image/png')).toBe(true);
    const oversized=new Uint8Array(image.length+1);oversized.set(image);
    expect(validBrandImage(oversized,'image/png')).toBe(false);
  });
  it('rechaza SVG/HTML aunque se anuncien como PNG',()=>{
    const image=new TextEncoder().encode('<svg onload="alert(1)"></svg>');
    expect(validBrandImage(image,'image/svg+xml')).toBe(false);
    expect(validBrandImage(image,'image/png')).toBe(false);
  });
  it('mantiene la recuperación y la delegación apagadas en esta base',()=>{
    const input={revision:1,legalName:'Alfa S.A.S.',tradeName:null,appName:'AlfaRH',nit:null,address:null,city:null,websiteDomain:null,theme:'original',logoId:null,faviconId:null,futureLoginDomains:[],futureDomainRestriction:true,supportEmail:null,alertsEmail:null,recoveryEnabled:false,rrhhUserDelegation:false};
    expect(companyProfileSchema.safeParse(input).success).toBe(true);
    expect(companyProfileSchema.safeParse({...input,recoveryEnabled:true}).success).toBe(false);
    expect(companyProfileSchema.safeParse({...input,rrhhUserDelegation:true}).success).toBe(false);
  });
});