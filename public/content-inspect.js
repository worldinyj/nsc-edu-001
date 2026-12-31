export function evidenceRows(c){
 const sources=new Map(c.sources.map(s=>[s.sourceId,s]));
 return ['facts','causes','cultureAnalysis','questions'].flatMap(group=>(c[group]??[]).flatMap((item,i)=>(item.evidenceRefs??[]).map(ref=>({group,item:item.factId??item.causeId??item.questionId??String(i+1),source:sources.get(ref.sourceId)??null,ref}))));
}
export function changedSections(a,b){
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 return [...new Set([...Object.keys(a),...Object.keys(b)])].sort().filter(k=>JSON.stringify(canonical(a[k]))!==JSON.stringify(canonical(b[k])));
}
