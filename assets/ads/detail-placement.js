/* Local-only ad layout policy. No SDK, bridge invocation, storage, tracking or network. */
(function(root){
 'use strict';
 const slot='coastal_detail_inline';
 const canShow=({enabled,entry,detail,dataReady,loading,sheetOpen,viewerPresent,plan,proEntitlement,foreground})=>
  enabled===true&&entry==='main'&&detail===true&&dataReady===true&&loading===false&&sheetOpen===false&&
  viewerPresent===true&&plan==='free'&&proEntitlement===false&&foreground===true;
 const isLocalPreview=(hostname,search)=>['localhost','127.0.0.1','[::1]'].includes(hostname)&&
  new URLSearchParams(search).get('adPreview')==='1';
 function create({readContext,render,enabled=false}){
  let generation=0,plan='unknown',visible=false,destroyed=false;
  function sync(){
   if(destroyed)return false;
   const next=canShow({...readContext(),enabled:enabled===true,plan});
   if(next!==visible){visible=next;render(visible);}
   return visible;
  }
  function beginPlan(){generation++;plan='unknown';sync();return generation;}
  function settlePlan(ticket,value){
   if(destroyed||ticket!==generation)return false;
   plan=value==='free'||value==='pro'?value:'unknown';
   return sync();
  }
  function destroy(){generation++;plan='unknown';destroyed=true;if(visible){visible=false;render(false);}}
  return Object.freeze({beginPlan,settlePlan,sync,destroy});
 }
 root.BadangttaeAdPlacement=Object.freeze({slot,canShow,isLocalPreview,create});
})(typeof window==='object'?window:globalThis);
