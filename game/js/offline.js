'use strict';
(() => {
  // Never install during the ordinary scripted runner. Automation has a
  // separate, clean profile for the cold-start and airplane-mode fixture.
  if (!('serviceWorker' in navigator) || !isSecureContext || window.top!==window ||
      (navigator.webdriver&&!new URLSearchParams(location.search).has('offlineTest'))) return;
  const registration=navigator.serviceWorker.register('sw.js',{updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready).catch(()=>null);
  HP.offlinePanel=parent=>{
    const panel=document.createElement('div'), button=document.createElement('button');
    panel.className='opt-career';button.type='button';panel.append(button);parent.append(panel);
    async function send(op){
      button.disabled=true; button.textContent=op==='prepare'?'Preparing offline game…':'Checking offline files…';
      let timer;
      const fail=()=>{button.disabled=false;button.textContent='Offline files unavailable · Retry';};
      timer=setTimeout(fail,30000);
      const reg=await registration;
      if(!reg?.active){clearTimeout(timer);fail();return;}
      const pipe=new MessageChannel();
      pipe.port1.onmessage=({data})=>{
        clearTimeout(timer);
        if(data.progress!=null){
          button.textContent='Saving for offline play  ·  '+Math.floor(100*data.progress)+'%';
          timer=setTimeout(fail,40000);
          return;
        }
        pipe.port1.close();
        if(data.error){fail();return;}
        button.disabled=data.ready;
        button.textContent=data.ready?'Offline game ready':'Save game offline  ·  '+Math.ceil(data.bytes/1e6)+' MB';
      };
      reg.active.postMessage({op},[pipe.port2]);
    }
    button.id='offline-install';button.onclick=()=>send('prepare');send('verify');
  };
})();