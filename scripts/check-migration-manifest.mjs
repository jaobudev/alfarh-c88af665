// Local, read-only preflight. No DB connections, no secrets, no integration tests.
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(process.cwd(),'drizzle/migrations');
const read=(file)=>JSON.parse(readFileSync(resolve(root,file),'utf8'));
const journal=read('meta/_journal.json');
const errors=[];
const disk=readdirSync(root).filter(n=>/^\d{4}_.+\.sql$/.test(n)).sort();
const tags=new Set();const snapshotIds=new Set();let prior;let lastWhen=-1;
for(const [index,entry] of journal.entries.entries()){
 if(entry.idx!==index||entry.when<=lastWhen)errors.push('Orden de migración inválido: '+entry.tag);
 if(tags.has(entry.tag))errors.push('Etiqueta repetida: '+entry.tag);
 tags.add(entry.tag);lastWhen=entry.when;
 if(!disk.includes(entry.tag+'.sql'))errors.push('Falta SQL: '+entry.tag);
 try {
  const s=read('meta/'+String(entry.idx).padStart(4,'0')+'_snapshot.json');
  if(snapshotIds.has(s.id))errors.push('ID de snapshot repetido: '+entry.tag);
  snapshotIds.add(s.id);
  if(prior&&s.prevId!==prior.id)errors.push('Cadena de snapshots rota: '+entry.tag);
  if(s.version!==entry.version)errors.push('Versión incompatible: '+entry.tag);
  prior=s;
 }catch{errors.push('Snapshot no legible: '+entry.tag);}
}
for(const sql of disk)if(!tags.has(sql.slice(0,-4)))errors.push('SQL sin journal: '+sql);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
else console.log('Manifiesto coherente: '+disk.length+' migraciones registradas. No acredita ejecución SQL ni esquema aplicado.');
