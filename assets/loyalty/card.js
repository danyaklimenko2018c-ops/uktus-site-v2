// All authentication belongs to the loyalty service. No guest IDs or phone lookup on this site.
(() => {
  "use strict";
  const directory="https://anastasiafrolova933-sys.github.io/DaniilK-baden-uktus/loyalty_url.json";
  const key="uktus-v2:login", waiting="uktus-v2:pending";
  const el=id=>document.getElementById("bl-"+id);
  const dialog=el("dialog"), card=el("card"), code=el("code"), form=el("form");
  if(!dialog || !card || !form)return;
  const submit=form.querySelector("button");
  const loginButtons=[...document.querySelectorAll("[data-baden-login]")];
  const header=document.querySelector(".top [data-baden-login]");
  const put=(name,data)=>{try {data?sessionStorage.setItem(name,JSON.stringify(data)):sessionStorage.removeItem(name)}catch{}};
  const get=name=>{try {const data=JSON.parse(sessionStorage.getItem(name));return data?.end>Date.now()?data:null}catch{return null}};
  let session=get(key),pending=get(waiting),timer,expiry,attempt=0,refreshing=false;
  const format=/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;
  const supported=["https://danyaklimenko2018c-ops.github.io","http://localhost:8790","http://127.0.0.1:8790"].includes(location.origin);
  const showError=(value="")=>{el("error").textContent=value};
  const fail=(message,status)=>Object.assign(new Error(message),{status});
  async function fetchJson(url,params={}){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),13000);
    try {
      const response=await fetch(url,{...params,cache:"no-store",credentials:"omit",redirect:"error",
        referrerPolicy:"no-referrer",signal:controller.signal});
      const json=await response.json();
      if(!response.ok||json.ok===false)throw fail(json.error||"Не удалось войти. Повторите попытку.",response.status);
      return json;
    }catch(error){
      if(error.status)throw error;
      throw fail("Нет связи с программой лояльности. Проверьте интернет и повторите попытку.",503);
    }finally{clearTimeout(timeout)}
  }
  async function request(host,action,body,access){
    if(!supported||!format.test(host))throw fail("Откройте официальный сайт Термы Уктус.",400);
    const headers={"Content-Type":"application/json"};
    if(access)headers.Authorization="Bearer "+access;
    return fetchJson(host+"/api/site/v1/"+action,{method:"POST",headers,body:JSON.stringify(body)});
  }
  function display(profile,message=""){
    const active=!!profile;
    el("visitor").hidden=active;
    el("member").hidden=!active;
    card.toggleAttribute("data-active",active);
    el("info").textContent=message;
    el("discount").textContent=active?profile.discount+"%":"";
    el("visits").textContent=active?String(profile.visits):"";
    header?.toggleAttribute("data-active",active);
    if(header){
      header.querySelector("[data-baden-label]").textContent=active?"Карта · "+profile.discount+"%":"Войти";
      header.setAttribute("aria-label",active?"Моя карта, скидка "+profile.discount+"%":"Войти в программу лояльности");
    }
    window.dispatchEvent(new CustomEvent("baden:card",{detail:active?{discount:profile.discount,visits:profile.visits}:null}));
  }
  function forget(message=""){
    session=null;put(key,null);clearTimeout(expiry);display(null,message);
  }
  function scheduleExpiry(){
    clearTimeout(expiry);
    if(session)expiry=setTimeout(()=>forget("Сеанс завершён. Войдите заново."),Math.max(0,session.end-Date.now()));
  }
  function showCard(){
    const tab=document.getElementById("tb-loyal");
    if(tab?.getAttribute("aria-selected")!=="true")tab?.click();
    if(location.hash!=="#loyalty")history.replaceState(null,"","#loyalty");
    requestAnimationFrame(()=>card.scrollIntoView({block:"start"}));
  }
  async function refresh(){
    if(!session||refreshing)return;
    if(session.end<=Date.now()){forget("Сеанс завершён. Войдите заново.");return}
    const current=session;refreshing=true;el("refresh").disabled=true;
    try {
      const data=await request(current.host,"me",{},current.secret);
      if(session===current)display(data.profile,"Скидка на входной билет по данным карты лояльности.");
    }catch(e){
      if(session!==current)return;
      if([401,403,409,410].includes(e.status))forget("Войдите заново, чтобы увидеть актуальную скидку.");
      else if(!el("member").hidden)el("info").textContent="Данные не обновились. Нажмите «Обновить» ещё раз.";
      else forget("Не удалось обновить карту. Повторите вход.");
    }finally{refreshing=false;el("refresh").disabled=false}
  }
  function link(active,title){
    const a=el("tg");
    if(active)a.href="https://t.me/BadenLoyalty_bot?start=site_"+pending.link;
    else a.removeAttribute("href");
    a.setAttribute("aria-disabled",String(!active));
    el("link-text").textContent=title;
  }
  function tick(){
    const sec=Math.max(0,Math.ceil(((pending?.end||0)-Date.now())/1000));
    el("timer").textContent=sec?"Осталось "+Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0"):"Время истекло";
    if(!sec){
      clearInterval(timer);pending=null;put(waiting,null);
      code.disabled=submit.disabled=true;
      link(false,"Запросите новый код");
    }
  }
  function ready(){
    link(true,"Открыть Telegram");
    code.disabled=false;submit.disabled=code.value.length!==6;
    el("retry").disabled=false;clearInterval(timer);timer=setInterval(tick,1000);tick();
  }
  async function begin(renew=false){
    const seq=++attempt;code.value="";showError();clearInterval(timer);
    if(!dialog.open)dialog.showModal();
    if(!renew&&pending?.end>Date.now()){ready();return}
    pending=null;put(waiting,null);
    link(false,"Подключаемся…");el("timer").textContent="";
    el("retry").disabled=code.disabled=submit.disabled=true;
    if(!supported){
      link(false,"Откройте сайт по ссылке");
      showError("Вход работает на опубликованном сайте или на локальном сервере из инструкции к проекту.");
      const a=el("tg");a.href="https://danyaklimenko2018c-ops.github.io/uktus-site-v2/#loyalty";a.setAttribute("aria-disabled","false");
      el("retry").disabled=false;return;
    }
    try{
      const res=await fetchJson(directory+"?v="+Date.now());
      const host=String(res.url||"").trim().replace(/\/+$/,"");
      const data=await request(host,"start",{});
      if(seq!==attempt)return;
      if(!/^[A-Za-z0-9_-]{24}$/.test(data.link)||!data.browser)throw fail("Не удалось подготовить вход.",502);
      pending={host,link:data.link,browser:data.browser,end:Date.now()+data.ttl*1000};
      put(waiting,pending);ready();
    }catch(e){
      if(seq===attempt){link(false,"Бот временно недоступен");showError(e.message);el("retry").disabled=false}
    }
  }
  for(const button of loginButtons)button.addEventListener("click",()=>{
    if(session&&!el("member").hidden){showCard();refresh()}else begin();
  });
  el("retry").onclick=()=>begin(true);
  el("close").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{attempt++;code.value="";clearInterval(timer)});
  dialog.addEventListener("click",e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  });
  code.oninput=()=>{code.value=code.value.replace(/\D/g,"").slice(0,6);submit.disabled=code.value.length!==6;showError()};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!pending||code.disabled||submit.disabled)return;
    const seq=attempt, active=pending;
    code.disabled=submit.disabled=el("retry").disabled=true;
    showError();
    try {
      const data=await request(active.host,"verify",{link:active.link,browser:active.browser,code:code.value});
      if(seq!==attempt){request(active.host,"logout",{},data.session).catch(()=>{});return}
      session={host:active.host,secret:data.session,end:Date.now()+data.ttl*1000};
      put(key,session);pending=null;put(waiting,null);clearInterval(timer);
      scheduleExpiry();dialog.close();display(data.profile,"Данные вашей карты лояльности.");showCard();
    }catch(error){
      if(seq!==attempt)return;
      if(error.status===410){pending=null;put(waiting,null);tick()}
      showError(error.message);code.value="";
      if(pending){code.disabled=false;code.focus()}
    }finally{if(seq===attempt)el("retry").disabled=false}
  };
  el("refresh").onclick=refresh;
  el("logout").onclick=()=>{
    const old=session;forget("Вы вышли из профиля.");
    if(old)request(old.host,"logout",{},old.secret).catch(()=>{});
  };
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden){if(dialog.open&&pending)tick();else if(!el("member").hidden)refresh()}
  });
  document.getElementById("tb-loyal")?.addEventListener("click",refresh);
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh()});
  window.addEventListener("hashchange",()=>{if(location.hash==="#loyalty")showCard()});
  if(session){scheduleExpiry();refresh()}
  if(location.hash==="#loyalty")showCard();
})();
