import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/src/store/authStore';

const activeListeners = new Set<() => void>();

export function invalidateRoomResources(): void {
  activeListeners.forEach(refreshFn => {
    refreshFn();
  });
}

export function useRoomResource<T>(key:string, load:()=>Promise<T>, enabled = true) {
 const session=useAuthStore(s=>s.user?.id??'guest');
 const [state,setState]=useState<{key:string;data?:T;error?:string;loading:boolean}>({key:'',loading:enabled});
 const [revision,refresh]=useState(0); const loader=useRef(load);loader.current=load;
 const fullKey=session+key;
 useEffect(()=>{const trigger=()=>refresh(x=>x+1);activeListeners.add(trigger);return()=>{activeListeners.delete(trigger);};},[]);
 useEffect(()=>{
  if(!enabled){setState({key:fullKey,data:undefined,error:undefined,loading:false});return;}
  let active=true;setState({key:fullKey,loading:true});loader.current().then(data=>{if(active)setState({key:fullKey,data,loading:false});}).catch(e=>{if(active)setState({key:fullKey,error:e instanceof Error?e.message:'Unable to load rooms.',loading:false});});return()=>{active=false;};
 },[fullKey,revision,enabled]);
 return {...(state.key===fullKey?state:{loading:enabled,data:undefined,error:undefined}),refresh:()=>refresh(x=>x+1)};
}
