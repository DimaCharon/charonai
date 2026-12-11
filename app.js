(() => {
  const $ = id => document.getElementById(id);
  const presets = { nvidia: {url:'https://integrate.api.nvidia.com/v1', model:'moonshotai/kimi-k3.1-pro'}, openai: {url:'https://api.openai.com/v1', model:'gpt-4o-mini'}, deepseek: {url:'https://api.deepseek.com/v1', model:'deepseek-chat'}, custom: {url:'',model:''} };
  const store = { get(k, fallback) { try { return JSON.parse(localStorage.getItem('charon_'+k)) ?? fallback; } catch { return fallback; } }, set(k,v) { localStorage.setItem('charon_'+k,JSON.stringify(v)); } };
  let settings=store.get('settings',{}), chats=store.get('chats',[]), current=null, busy=false;
  const toast = text => { $('toast').textContent=text; $('toast').classList.remove('hidden'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>$('toast').classList.add('hidden'),3000); };
  function saveChats(){store.set('chats',chats); renderHistory();}
  function renderHistory(){
    const el=$('history'); el.replaceChildren(); $('chatCount').textContent=chats.length;
    if(!chats.length){const p=document.createElement('p');p.className='history-empty';p.textContent='Здесь появятся ваши диалоги';el.append(p);return;}
    chats.forEach(chat=>{const b=document.createElement('button');b.className='history-item'+(current===chat.id?' selected':'');const title=document.createElement('span');title.className='title';title.textContent=chat.title;const remove=document.createElement('span');remove.className='remove';remove.textContent='×';remove.title='Удалить диалог';remove.onclick=e=>{e.stopPropagation();if(busy)return;if(confirm('Удалить этот диалог?')){chats=chats.filter(c=>c.id!==chat.id);if(current===chat.id){current=null;renderMessages();}saveChats();}};b.append(title,remove);b.onclick=()=>{if(busy)return;current=chat.id;renderMessages();renderHistory();$('sidebar').classList.remove('open');};el.append(b);});
  }
  function renderSettings(){const configured=!!(settings.url&&settings.key&&settings.model);$('connectionStatus').textContent=configured?'Подключение сохранено':'Не подключена';$('modelLabel').textContent=configured?settings.model:'Подключить модель';$('composerModel').textContent=configured?settings.model:'Сначала подключите свою модель';$('modelDot').classList.toggle('connected',configured);}
  function openSettings(){ $('provider').value=settings.provider||'nvidia';$('baseUrl').value=settings.url??presets[$('provider').value].url;$('apiKey').value=settings.key||'';$('model').value=settings.model??presets[$('provider').value].model;$('settingsError').textContent='';$('settingsOverlay').classList.remove('hidden');setTimeout(()=>$('provider').focus(),30); }
  function closeSettings(){ $('settingsOverlay').classList.add('hidden'); }
  $('provider').onchange=()=>{const p=presets[$('provider').value];$('baseUrl').value=p.url;$('model').value=p.model;};
  $('settingsForm').onsubmit=e=>{e.preventDefault();let url=$('baseUrl').value.trim().replace(/\/+$/,'');try{let parsed=new URL(url);if(parsed.protocol!=='https:' && !['localhost','127.0.0.1'].includes(parsed.hostname))throw Error();}catch{$('settingsError').textContent='Используйте корректный HTTPS URL (или localhost для локального API).';return;}settings={provider:$('provider').value,url,key:$('apiKey').value.trim(),model:$('model').value.trim()};if(!settings.key||!settings.model){$('settingsError').textContent='Заполните ключ и название модели.';return;}store.set('settings',settings);renderSettings();closeSettings();toast('Настройки подключения сохранены');};
  $('toggleKey').onclick=()=>{const input=$('apiKey');input.type=input.type==='password'?'text':'password';$('toggleKey').textContent=input.type==='password'?'Показать':'Скрыть';};
  $('deleteSettings').onclick=()=>{settings={};localStorage.removeItem('charon_settings');renderSettings();closeSettings();toast('Ключ и настройки удалены');};
  ['settingsBtn','modelBtn','connectionShortcut'].forEach(id=>$(id).onclick=openSettings);$('closeSettings').onclick=closeSettings;$('settingsOverlay').onclick=e=>{if(e.target===$('settingsOverlay'))closeSettings();};
  function renderMessages(){const chat=chats.find(c=>c.id===current);$('welcome').classList.toggle('hidden',!!chat);$('messages').classList.toggle('hidden',!chat);const container=$('messages');container.replaceChildren();if(!chat)return;chat.messages.forEach(msg=>{const row=document.createElement('div');row.className='message '+msg.role+(msg.error?' error':'');const av=document.createElement('div');av.className='message-avatar';av.textContent=msg.role==='user'?'C':'✳';const body=document.createElement('div');body.className='message-body';const author=document.createElement('div');author.className='message-author';author.textContent=msg.role==='user'?'Вы':'CharonAI';const text=document.createElement('div');text.className='message-text';text.textContent=msg.content;body.append(author,text);row.append(av,body);container.append(row);});$('content').scrollTop=$('content').scrollHeight;}
  function newChat(){if(busy)return;current=null;renderMessages();renderHistory();$('sidebar').classList.remove('open');$('prompt').focus();}
  $('newChat').onclick=newChat;$('clearHistory').onclick=()=>{if(!chats.length||busy)return;if(confirm('Удалить все диалоги? Это действие нельзя отменить.')){chats=[];current=null;saveChats();renderMessages();}};
  $('openSidebar').onclick=()=>$('sidebar').classList.add('open');$('closeSidebar').onclick=()=>$('sidebar').classList.remove('open');
  document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{$('prompt').value=b.dataset.prompt;$('prompt').focus();$('prompt').dispatchEvent(new Event('input'));});
  $('prompt').addEventListener('input',e=>{e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,150)+'px';});
  $('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('composer').requestSubmit();}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSettings();$('sidebar').classList.remove('open');}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();newChat();}});
  $('composer').onsubmit=async e=>{e.preventDefault();const text=$('prompt').value.trim();if(!text||busy)return;if(!settings.key||!settings.url||!settings.model){openSettings();toast('Сначала подключите модель');return;}
    if(!current){current=crypto.randomUUID();chats.unshift({id:current,title:text.slice(0,46),messages:[]});}const chat=chats.find(c=>c.id===current);chat.messages.push({role:'user',content:text});$('prompt').value='';$('prompt').style.height='auto';busy=true;$('sendBtn').disabled=true;saveChats();renderMessages();
    const row={role:'assistant',content:'Думаю…'};chat.messages.push(row);renderMessages();
    try {
      // NVIDIA does not allow browser CORS; only its fixed host is routed via our same-origin relay.
      const nvidia = settings.url === 'https://integrate.api.nvidia.com/v1';
      const endpoint = nvidia ? '/api/nvidia/chat/completions' : settings.url+'/chat/completions';
      const payload = {model:settings.model,messages:chat.messages.filter(m=>m!==row&&!m.error).map(({role,content})=>({role,content})),stream:false};
      if(nvidia){payload.max_tokens=16384;payload.reasoning_effort='low';}
      let answer;
      for(let attempt=0;attempt<=5;attempt++){
        if(attempt){row.content=`Нет ответа. Повторная попытка ${attempt} из 5…`;renderMessages();await new Promise(resolve=>setTimeout(resolve,Math.min(1000*2**(attempt-1),16000)));}
        else {row.content='Ожидаю ответ модели…';renderMessages();}
        const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),120000);
        try {
          const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+settings.key},body:JSON.stringify(payload),signal:controller.signal});
          const data=await res.json().catch(()=>({}));
          if(!res.ok){
            let message=data.error?.message||data.message||data.detail||`Ошибка API: ${res.status}`;
            if(nvidia && (res.status===404||res.status===405)) message='Сервер NVIDIA-прокси недоступен на этом адресе сайта. Запустите CharonAI через Node.js (node server.js), а не через GitHub Pages или другой статический хостинг.';
            const err=new Error(message);err.retryable=res.status===408||res.status===429||res.status>=500;throw err;
          }
          answer=data.choices?.[0]?.message?.content;
          if(typeof answer!=='string'||!answer.trim()){const err=new Error('Провайдер вернул пустой ответ.');err.retryable=true;throw err;}
          break;
        } catch(err) {
          const retryable=err.name==='AbortError'||err instanceof TypeError||err.retryable;
          if(!retryable||attempt===5){if(err.name==='AbortError')throw new Error('Время ожидания ответа истекло.');if(err instanceof TypeError)throw new Error(nvidia?'Нет соединения с сервером CharonAI или NVIDIA. Убедитесь, что сайт запущен через Node.js.':'Проверьте адрес API, сеть и поддержку CORS провайдером.');throw err;}
        } finally {clearTimeout(timer);}
      }
      row.content=answer;
    }
    catch(err){row.error=true;row.content='Не удалось получить ответ: '+err.message;}
    finally{busy=false;$('sendBtn').disabled=false;saveChats();renderMessages();$('prompt').focus();}
  };
  renderSettings();renderHistory();renderMessages();
})();
