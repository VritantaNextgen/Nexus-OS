function schedule(procs,algo,q){
  const P=procs.map((p,i)=>({id:p.id,arr:p.arr,burst:p.burst,pri:p.pri,i,rem:p.burst,first:-1,fin:-1}));
  const segs=[];
  const push=(id,s,e)=>{if(e<=s)return;const l=segs[segs.length-1];if(l&&l.id===id&&l.e===s)l.e=e;else segs.push({id,s,e});};
  let t=0,done=0;const n=P.length;
  if(!n)return{segs,rows:[],end:0,avgWait:0,avgTat:0,avgResp:0,maxWait:0,switches:0};
  if(algo==='RR'){
    const order=[...P].sort((a,b)=>a.arr-b.arr||a.i-b.i);let k=0;const Q=[];
    const admit=u=>{while(k<order.length&&order[k].arr<=u)Q.push(order[k++]);};
    admit(t);
    while(done<n){
      if(!Q.length){const nt=order[k].arr;push(null,t,nt);t=nt;admit(t);continue;}
      const p=Q.shift();
      if(p.first<0)p.first=t;
      const run=Math.min(q,p.rem);
      push(p.id,t,t+run);t+=run;p.rem-=run;
      admit(t);
      if(p.rem>0)Q.push(p);else{p.fin=t;done++;}
    }
  }else{
    const key=algo==='FCFS'?p=>[p.arr,p.i]:algo==='SJF'?p=>[p.burst,p.arr,p.i]:algo==='SRTF'?p=>[p.rem,p.arr,p.i]:p=>[p.pri,p.arr,p.i];
    while(done<n){
      const ready=P.filter(p=>p.arr<=t&&p.rem>0);
      if(!ready.length){const nt=Math.min(...P.filter(p=>p.rem>0).map(p=>p.arr));push(null,t,nt);t=nt;continue;}
      ready.sort((a,b)=>{const x=key(a),y=key(b);for(let j=0;j<x.length;j++)if(x[j]!==y[j])return x[j]-y[j];return 0;});
      const p=ready[0];
      if(p.first<0)p.first=t;
      let run=p.rem;
      if(algo==='SRTF'){const nx=P.filter(o=>o.arr>t&&o.rem>0).map(o=>o.arr);if(nx.length)run=Math.min(run,Math.min(...nx)-t);}
      push(p.id,t,t+run);t+=run;p.rem-=run;
      if(p.rem===0){p.fin=t;done++;}
    }
  }
  const rows=P.map(p=>({id:p.id,arr:p.arr,burst:p.burst,pri:p.pri,fin:p.fin,tat:p.fin-p.arr,wait:p.fin-p.arr-p.burst,resp:p.first-p.arr}));
  const avg=k=>rows.reduce((s,r)=>s+r[k],0)/n;
  const run=segs.filter(s=>s.id!==null);
  let sw=0;for(let j=1;j<run.length;j++)if(run[j].id!==run[j-1].id)sw++;
  return{segs,rows,end:t,avgWait:avg('wait'),avgTat:avg('tat'),avgResp:avg('resp'),maxWait:Math.max(...rows.map(r=>r.wait)),switches:sw};
}
