type HeadBrand={appName:string;legalName:string};
export function brandFromMatches(matches:ReadonlyArray<{id:string;loaderData?:unknown}>):HeadBrand|undefined {
  const data=matches.find(m=>m.id==='__root__')?.loaderData;
  if(!data||typeof data!=='object')return undefined;
  const value=data as Record<string,unknown>;
  return typeof value['appName']==='string'&&typeof value['legalName']==='string'?{appName:value['appName'],legalName:value['legalName']}:undefined;
}
export function routeHead(title:string,description:string,brand?:HeadBrand){
  const app=brand?.appName??'AlfaRH';const company=brand?.legalName??'Alfa S.A.S.';
  const heading=`${title.replaceAll('Alfa S.A.S.',company)} · ${app}`;
  const summary=description.replaceAll('AlfaRH',app).replaceAll('Alfa S.A.S.',company);
  return {meta:[{title:heading},{name:'description',content:summary},{property:'og:title',content:heading},{property:'og:description',content:summary},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};
}
