import { useEffect, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';

// A single pair of listeners per signed-in browser. Revisions never carry business data.
const observers = new Set<(topic:string)=>void>();
function emit(topic:string) { observers.forEach(observer=>observer(topic)); }

export function watchRevisions(uid:string) {
  const database=db;
  if (!database || !uid) return;
  const stops=['learnbitLive/'+uid,'learnbitBroadcast/current'].map(path=>{
    let seen:string|undefined;
    const started=Date.now();
    return onSnapshot(doc(database,path), snapshot=>{
      if (auth?.currentUser?.uid!==uid) return;
      const value=snapshot.data();
      const revision=value?.revision;
      if (revision && seen!==revision && (seen!==undefined || value?.time >= started-2000)) {
        emit(value?.topic || '*');
      }
      if (!snapshot.metadata.fromCache || revision) seen=revision || '';
    },()=>{ /* Missing optional rules or offline. Visible views still revalidate. */ });
  });
  return ()=>stops.forEach(stop=>stop());
}

// Coalesce bursts. Never poll a hidden tab or start a second background refresh in flight.
export function useLiveRefresh(topics:string, reload:()=>unknown, safetySeconds=0) {
  const latest=useRef(reload);
  latest.current=reload;
  useEffect(()=>{
    let timer=0, pending=false, running=false, closed=false;
    const request=()=>{
      if (closed || document.hidden || !navigator.onLine) return;
      clearTimeout(timer);
      timer=window.setTimeout(async()=>{
        if (running) { pending=true; return; }
        running=true;
        try { await latest.current(); } catch { /* Page owns error presentation. */ }
        finally {
          running=false;
          if(pending) { pending=false; request(); }
        }
      },350);
    };
    const observe=(topic:string)=>{
      if (topics==='*' || topic==='*' || topics.split(' ').includes(topic)) request();
    };
    observers.add(observe);
    document.addEventListener('visibilitychange',request);
    window.addEventListener('online',request);
    const interval=safetySeconds ? window.setInterval(request,safetySeconds*1000) : 0;
    return ()=>{
      closed=true;
      observers.delete(observe);
      document.removeEventListener('visibilitychange',request);
      window.removeEventListener('online',request);
      clearTimeout(timer);
      clearInterval(interval);
    };
  },[topics,safetySeconds]);
}
