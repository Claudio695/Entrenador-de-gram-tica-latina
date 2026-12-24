"use strict";
const TERM={"nom.sg.f":"a","nom.pl.f":"ae","nom.sg.m":"us","nom.pl.m":"ī","nom.sg.n":"um","nom.pl.n":"a",
"gen.sg.f":"ae","gen.pl.f":"ārum","gen.sg.m":"ī","gen.pl.m":"ōrum","gen.sg.n":"ī","gen.pl.n":"ōrum",
"ac.sg.f":"am","ac.pl.f":"ās","ac.sg.m":"um","ac.pl.m":"ōs","ac.sg.n":"um","ac.pl.n":"a"};
const RELLENO=["ō","īs","is","ēs","e","uum","em","ibus","ēī","ium","ū","ēbus","ērum","ud"];
const CASO={nom:"Nominativo",gen:"Genitivo",ac:"Acusativo"},NUM={sg:"singular",pl:"plural"},GEN={f:"femenino",m:"masculino",n:"neutro"};
const nombre=t=>{const[c,n,g]=t.split(".");return CASO[c]+" "+NUM[n]+" "+GEN[g]};
const casoNum=t=>{const[c,n]=t.split(".");return CASO[c]+" "+NUM[n]};
const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/^\s*-/,"").replace(/[.,;]/g,"").replace(/\s+/g," ").trim();
const DEF={modo:matchMedia("(pointer:fine)").matches?"escribir":"elegir",avance:"manual",largo:10,umbral:85,ventana:20,minimo:10,opciones:10,esperaOk:1.5,esperaMal:3.5,repetir:"si",intentos:2};
const leer=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}};
const guardar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let cfg=Object.assign({},DEF,leer("lat.cfg",{}));
let hist=leer("lat.hist",[]); // {t:tema,ok,m:modo,tipo,r:respuesta,f:fecha,ms}
let extra=leer("lat.mods",[]);
const modulos=()=>window.MODULOS.concat(extra);
const $=document.getElementById("main");
let timer=null,ses=null;

function el(tag,props,...hijos){const e=document.createElement(tag);for(const k in props||{}){if(k==="class")e.className=props[k];else if(k.startsWith("on"))e[k]=props[k];else e.setAttribute(k,props[k])}for(const h of hijos)if(h!=null)e.append(h);return e}
const btn=(t,f,c)=>el("button",{type:"button",onclick:f,class:c||""},t);
function limpiar(){clearTimeout(timer);ses=null;$.textContent=""}
const mezclar=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
let nTabla=0;
function tabla(titulo,filas){nTabla++;const t=el("table");filas.forEach((f,i)=>t.append(el("tr",null,...f.map(c=>el(i?"td":"th",null,String(c))))));return el("div",{class:"scroll"},el("h2",null,"Tabla "+nTabla+". "+titulo),t)}
function reglas(l){const c=el("div",{class:"card"},el("h2",null,"Reglas: "+l.titulo));const ol=el("ol");(l.reglas||[]).forEach(r=>ol.append(el("li",null,r)));c.append(ol);if(l.tabla){const i=modulos().flatMap(m=>m.lecciones).indexOf(l);nTabla=i;c.append(tabla(l.tabla.titulo,l.tabla.filas))}return c}

function temaStats(t){const h=hist.filter(x=>x.t===t),u=h.slice(-cfg.ventana),ok=u.filter(x=>x.ok).length,n=u.length;
 const pct=n?Math.round(100*ok/n):0;const estado=!h.length?"nuevo":(n>=Math.min(cfg.minimo,cfg.ventana)&&pct>=cfg.umbral?"dominado":"en práctica");return{ok,n,pct,estado,total:h.length}}

function inicio(){limpiar();
 modulos().forEach(m=>{$.append(el("h1",null,m.titulo));
  m.lecciones.forEach(l=>{const temas=[...new Set(l.items.map(i=>i.tema))],d=temas.filter(t=>temaStats(t).estado==="dominado").length;
   const ids=new Set(hist.map(x=>x.id)),vistos=l.items.filter(i=>ids.has(conId(i).id)).length,todo=vistos===l.items.length;
   const estado=d===temas.length?"Dominada":todo?"Completada, todavía sin dominar":vistos?"En curso":"Sin empezar";
   $.append(el("div",{class:"card"},el("h2",null,l.titulo+" · "+estado),
    el("div",{class:"mut"},"Ejercicios vistos: "+vistos+" de "+l.items.length),
    el("div",{class:"mut"},"Temas dominados: "+d+" de "+temas.length+" (mínimo "+Math.min(cfg.minimo,cfg.ventana)+" intentos y "+cfg.umbral+" % por tema)"),
    el("div",{class:"fila"},btn(todo?"Volver a practicar":"Practicar",()=>empezar(l,l.items)),btn("Reglas",()=>verReglas(l)))))});
  const todos=m.lecciones.flatMap(l=>l.items);
  $.append(btn("Práctica mezclada del módulo",()=>empezar(null,todos),"prim"));
 });
 $.append(btn("Repasar mis errores",repasar,"prim"));
}
function verReglas(l){limpiar();$.append(reglas(l),btn("Practicar",()=>empezar(l,l.items),"prim"),btn("Volver",inicio,"prim"))}

function elegir(items){
 // Prioriza temas nuevos o con menos aciertos, con algo de azar
 const peso=i=>{const s=temaStats(i.tema);const vistas=hist.filter(x=>x.id===i.id).length;return(vistas?0:10)+(s.total?1-s.pct/100:0.6)+Math.random()*0.6-Math.min(vistas,5)*0.08};
 return items.map(i=>[peso(i),i]).sort((a,b)=>b[0]-a[0]).slice(0,cfg.largo).map(x=>x[1])}
const todosItems=()=>modulos().flatMap(m=>m.lecciones.flatMap(l=>l.items));
function conId(i){i.id=i.tipo+"|"+(i.antes||i.frase||i.es)+"|"+i.tema;return i}
function repasar(){
 const flojos=new Set([...new Set(hist.map(x=>x.t))].filter(t=>hist.filter(x=>x.t===t).slice(-cfg.ventana).some(x=>!x.ok)));
 const items=todosItems().filter(i=>flojos.has(i.tema));
 if(!items.length){limpiar();$.append(el("div",{class:"card"},"Todavía no hay errores para repasar."),btn("Volver",inicio,"prim"));return}
 empezar(null,items)}
function empezar(lec,items){limpiar();items.forEach(conId);
 ses={lec,cola:elegir(items),i:0,bien:0,total:0,rep:new Set()};ses.total=ses.cola.length;pregunta()}

function opcionesFin(item){
 const ok=TERM[item.tema];const reales=mezclar([...new Set(Object.values(TERM))].filter(x=>x!==ok));
 const n=Math.max(2,cfg.opciones);
 const lista=[ok,...reales.slice(0,Math.min(n-1,Math.ceil(n*0.7)))];
 for(const r of mezclar(RELLENO)){if(lista.length>=n)break;if(!lista.includes(r))lista.push(r)}
 for(const r of reales){if(lista.length>=n)break;if(!lista.includes(r))lista.push(r)}
 return mezclar(lista)}

function pregunta(fase,previo){clearTimeout(timer);const s=ses,item=s.cola[s.i];$.textContent="";
 let hecho=false,primera=s.primera!==item;s.primera=item;const t0=Date.now();
 const card=el("div",{class:"card"}),fb=el("div",{class:"fb","aria-live":"polite"}),ops=el("div",{class:"ops"});
 let campo=null,elegidas=[];
 card.append(el("div",{class:"mut"},"Ejercicio "+(s.i+1)+" de "+s.cola.length));
 if(item.tipo==="fin")card.append(el("div",{class:"q"},item.antes+"__"+item.despues),el("div",{class:"mut"},item.es));
 else if(item.tipo==="ident")card.append(el("div",{class:"q"},item.frase),el("div",{class:"mut"},item.es),el("div",null,"¿Qué caso y número es «"+item.forma+"»?"));
 else{card.append(el("div",{class:"q"},"En latín:"),el("div",null,item.es));if(item.nombres)card.append(el("div",{class:"mut"},"Nombres: "+item.nombres))}
 if(previo)card.append(el("div",{class:"mut"},"Escribiste: "+previo+". Ahora probá con los botones."));
 const armado=el("div",{class:"q"});
 const escribir=cfg.modo==="escribir"&&item.tipo!=="ident"&&fase!=="botones";
 const comprobar=()=>{if(hecho)return;const v=campo?campo.value:elegidas.map(x=>x.p).join(" ");
   if(!v.trim()){fb.className="fb bad";fb.textContent=campo?"Escribí una respuesta.":"Elegí las palabras primero.";return}corregir(v)};
 const sig=btn("Comprobar",()=>hecho?avanzar():comprobar(),"prim");
 if(escribir){campo=el("input",{class:"resp",autocomplete:"off",autocapitalize:"off",spellcheck:"false",placeholder:item.tipo==="fin"?"Escribí la terminación":"Escribí la oración","aria-label":"Respuesta"});
   campo.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();hecho?avanzar():comprobar()}};card.append(campo)}
 else if(item.tipo==="fin"){opcionesFin(item).forEach(o=>ops.append(btn("-"+o,()=>{if(!hecho)corregir(o)})));card.append(ops);sig.hidden=true}
 else if(item.tipo==="ident"){ops.classList.add("ancho");["nom.sg","nom.pl","gen.sg","gen.pl","ac.sg","ac.pl"].forEach(k=>ops.append(btn(casoNum(k),()=>{if(!hecho)corregir(k)})));card.append(ops);sig.hidden=true}
 else{card.append(armado);mezclar(item.solucion.concat(item.extra)).forEach(p=>{const o={p};const b=btn(p,()=>{if(hecho)return;const k=elegidas.indexOf(o);if(k<0)elegidas.push(o);else elegidas.splice(k,1);b.classList.toggle("sel",k<0);armado.textContent=elegidas.map(x=>x.p).join(" ")});ops.append(b)});card.append(ops)}
 card.append(fb,sig);$.append(card);
 if(s.lec){const r=reglas(s.lec);r.hidden=true;const v=btn("Ver reglas",()=>{r.hidden=!r.hidden;v.textContent=r.hidden?"Ver reglas":"Ocultar reglas"},"prim");$.append(v,r)}
 $.append(btn("Terminar sesión",inicio,"prim"));
 if(campo)campo.focus();
 let bien=false,intento=1;
 function corregir(v){hecho=true;let msg="";
  if(item.tipo==="fin"){const ok=TERM[item.tema],r=norm(v);bien=r===norm(ok);
   if(bien)msg=item.antes+ok+item.despues+" ("+nombre(item.tema)+")";
   else{const otros=Object.keys(TERM).filter(k=>norm(TERM[k])===r);
     if(otros.length){const mismo=otros.filter(k=>k.endsWith(item.tema.slice(-1)));
       msg="-"+TERM[(mismo[0]||otros[0])]+" es "+(mismo.length?mismo:otros).map(nombre).join(" / ").toLowerCase()+". "+item.motivo+" Se necesita "+nombre(item.tema).toLowerCase()+"."}}}
  else if(item.tipo==="ident"){bien=item.tema.startsWith(v+".");msg=bien?item.motivo:item.motivo+" Es "+casoNum(item.tema).toLowerCase()+"."}
  else{const palabras=norm(v).split(" "),sol=item.solucion.map(norm);bien=[...palabras].sort().join(" ")===[...sol].sort().join(" ");
   const resto=sol.slice(),mal=v.trim().split(/\s+/).filter(p=>{const k=resto.indexOf(norm(p));if(k<0)return true;resto.splice(k,1);return false});
   msg=bien?item.solucion.join(" ")+".":(mal.length?"No coinciden: "+mal.join(", ")+". ":"")+(resto.length?"Palabras que faltan: "+resto.length+".":"")}
  // Falló con botones: se muestra la solución y se sigue
  if(!bien&&!campo)msg+=" Solución: "+(item.tipo==="fin"?item.antes+TERM[item.tema]+item.despues:item.tipo==="ident"?casoNum(item.tema):item.solucion.join(" ")+".");
  if(primera&&intento===1&&!s.rep.has(item)){if(bien)s.bien++;
   hist.push({id:item.id,t:item.tema,ok:bien,m:item.tipo==="ident"?"elegir":cfg.modo,tipo:item.tipo,r:item.tipo==="fin"?v.trim().replace(/^-/,""):v,f:Date.now(),ms:Date.now()-t0});
   if(hist.length>5000)hist=hist.slice(-5000);guardar("lat.hist",hist);
   if(!bien&&cfg.repetir==="si"){s.cola.push(Object.assign({},item,{repaso:true}));s.rep.add(s.cola[s.cola.length-1])}}
  fb.className="fb "+(bien?"ok":"bad");fb.textContent=(bien?"Correcto. ":"Incorrecto. ")+msg;
  if(campo)campo.readOnly=true;
  sig.hidden=false;sig.textContent=bien||!campo?"Siguiente":intento<cfg.intentos?"Volver a escribir":"Probar con botones";sig.focus({preventScroll:true});
  if(cfg.avance==="automatico")timer=setTimeout(avanzar,1000*(bien?cfg.esperaOk:cfg.esperaMal))}
 function avanzar(){clearTimeout(timer);if(!hecho)return;if(bien||!campo){s.i++;s.primera=null;if(s.i>=s.cola.length)return fin();pregunta()}else if(intento<cfg.intentos){intento++;hecho=false;campo.readOnly=false;sig.textContent="Comprobar";campo.focus();campo.select()}else pregunta("botones",campo.value.trim())}
}
function fin(){const s=ses;limpiar();$.append(el("div",{class:"card"},el("h2",null,"Sesión terminada"),el("div",{class:"q"},s.bien+" de "+s.total+" al primer intento")),btn("Volver al inicio",inicio,"prim"),btn("Repasar mis errores",repasar,"prim"))}

function stats(){limpiar();nTabla=modulos().flatMap(m=>m.lecciones).length;
 if(!hist.length){$.append(el("div",{class:"card"},"Sin datos todavía. Hacé una sesión."));return}
 const temas=Object.keys(TERM).filter(t=>hist.some(x=>x.t===t));
 $.append(el("div",{class:"card"},tabla("Aciertos al primer intento por tema (últimas "+cfg.ventana+")",[["Tema","Aciertos","%","Estado"],...temas.map(t=>{const s=temaStats(t);return[nombre(t),s.ok+"/"+s.n,s.n<cfg.minimo?"pocos datos":s.pct+" %",s.estado]})])));
 const c={};hist.filter(x=>!x.ok&&x.tipo!=="armar").forEach(x=>{const corr=x.tipo==="fin"?"-"+TERM[x.t]:casoNum(x.t),resp=x.tipo==="fin"?"-"+x.r:casoNum(x.r);const k=[nombre(x.t),corr,resp].join("|");c[k]=(c[k]||0)+1});
 const f=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([k,n])=>[...k.split("|"),n]);
 $.append(el("div",{class:"card"},f.length?tabla("Confusiones más frecuentes",[["Tema","Correcta","Respondiste","Veces"],...f]):"Sin confusiones registradas."));
 $.append(btn("Repasar mis errores",repasar,"prim"))}

function config(){limpiar();const c=el("div",{class:"card"},el("h2",null,"Ajustes"));
 const sel=(k,t,ops)=>{const s=el("select");ops.forEach(([v,n])=>s.append(el("option",{value:v},n)));s.value=cfg[k];s.onchange=()=>{cfg[k]=s.value;guardar("lat.cfg",cfg)};c.append(el("label",null,t,s))};
 const num=(k,t,min,max,paso)=>{const i=el("input",{type:"number",min,max,step:paso||1});i.value=cfg[k];i.onchange=()=>{let v=Number(i.value);if(!(v>=min&&v<=max))v=DEF[k];i.value=cfg[k]=v;guardar("lat.cfg",cfg)};c.append(el("label",null,t,i))};
 sel("modo","Respuesta",[["escribir","Escribir"],["elegir","Elegir"]]);
 sel("avance","Avance",[["manual","Manual"],["automatico","Automático"]]);
 num("esperaOk","Espera si acertás (s)",0.5,20,0.5);num("esperaMal","Espera si errás (s)",0.5,30,0.5);
 sel("repetir","Repetir errores al final",[["si","Sí"],["no","No"]]);
 num("intentos","Intentos escribiendo antes de los botones",1,5);
 num("largo","Ejercicios por sesión",3,50);num("opciones","Opciones al elegir",4,20);
 num("umbral","Umbral de dominio (%)",50,100);num("ventana","Respuestas consideradas",5,100);num("minimo","Intentos mínimos",1,100);
 const archivo=el("input",{type:"file",accept:".json"}),aviso=el("div",{class:"mut","aria-live":"polite"});
 archivo.onchange=async()=>{try{const m=JSON.parse(await archivo.files[0].text());validar(m);extra=extra.filter(x=>x.id!==m.id).concat(m);guardar("lat.mods",extra);aviso.textContent="Módulo cargado: "+m.titulo}catch(e){aviso.textContent="No se pudo cargar: "+e.message}};
 $.append(c,el("div",{class:"card"},el("h2",null,"Cargar un módulo (.json)"),archivo,aviso),
  btn("Borrar estadísticas",()=>{if(confirm("¿Borrar todas las estadísticas de este dispositivo?")){hist=[];guardar("lat.hist",hist);config()}},"prim"))}
function validar(m){
 if(!m||typeof m.id!=="string"||typeof m.titulo!=="string"||!Array.isArray(m.lecciones))throw Error("faltan id, titulo o lecciones");
 if(window.MODULOS.some(x=>x.id===m.id))throw Error("ese id ya existe");
 for(const l of m.lecciones){if(!l.titulo||!Array.isArray(l.items)||!l.items.length)throw Error("lección sin título o sin items");
  for(const i of l.items){if(!TERM[i.tema])throw Error("tema desconocido: "+i.tema);
   const ok=i.tipo==="fin"?["antes","despues","es","motivo"].every(k=>typeof i[k]==="string"):i.tipo==="ident"?["frase","forma","es","motivo"].every(k=>typeof i[k]==="string"):i.tipo==="armar"?typeof i.es==="string"&&Array.isArray(i.solucion)&&Array.isArray(i.extra):false;
   if(!ok)throw Error("item incompleto o tipo desconocido")}}}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>({inicio,stats,config})[b.dataset.v]());
inicio();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js");
