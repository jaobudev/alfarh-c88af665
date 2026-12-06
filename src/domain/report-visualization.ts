export type SiteCount={site:string;headcount:number};
export type ReportMetric={name:string;value:number|null;unit:'personas'|'%'|'puntos'};
export class ReportVisualization {
  static sites(value:unknown):SiteCount[]{
    if(!Array.isArray(value))return [];
    return value.flatMap(x=>x&&typeof x.site==='string'&&typeof x.headcount==='number'&&Number.isFinite(x.headcount)&&x.headcount>=0?[{site:x.site,headcount:x.headcount}]:[]);
  }
  static groups(value:unknown):Array<{name:string;value:number}>{
    if(!Array.isArray(value))return [];
    return value.flatMap(x=>x&&typeof x.name==='string'&&typeof x.value==='number'&&Number.isFinite(x.value)&&x.value>=0?[{name:x.name,value:x.value}]:[]);
  }
  static rates(data:Record<string,unknown>):ReportMetric[]{
    const get=(key:string)=>{const v=data[key];if(!v||typeof v!=='object'||!('value' in v))return null;return typeof v.value==='number'&&Number.isFinite(v.value)?v.value:null;};
    return [{name:'Rotación',value:get('turnover'),unit:'%'},{name:'Ausentismo',value:get('absenteeism'),unit:'%'},{name:'Integridad documental',value:get('documentIntegrity'),unit:'%'}];
  }
}
