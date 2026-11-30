import{g as A,R as l,n as f}from"./main-aiPG1bii.js";import"./auth-C9qSKbaF.js";/* empty css                   */import{D as p,G as S,l as C,m as w,H as E,h as m,e as i,k as x,f as j,a as H,P as L,s as O}from"./toast-CRNrub0M.js";import{a as P,v as u,b as R,d as q}from"./badgeEstado-B-X3Y52i.js";import{d as D}from"./avisoPendiente-BEACy5xt.js";import{m as T,a as k}from"./header-C4CS5stq.js";import"./lineasCarrito-CgiaJkT6.js";import"./sesion-xq0-uvYg.js";const h=a=>document.querySelector(a),r=h("#mp-lista"),_=h("#mp-vacio"),c=A()?.email??"",I={landing:l.landing,carta:l.carta,local:`${l.landing}#local`};document.querySelectorAll("a[data-ruta]").forEach(a=>{const t=I[a.dataset.ruta??""];t&&(a.href=t)});T();k();const $=(a,t)=>R(a.estado,t,"mp-pedido__estado"),M=a=>{const t=m.find(o=>o.id===a.productoId);return t?H(t,{clase:"mp-linea__foto",ancho:56,alto:56}):`<img class="mp-linea__foto mp-linea__foto--placeholder" src="${L}" alt="" width="56" height="56" loading="lazy" decoding="async">`},U=a=>{const t=q(a,m);return`
    <li class="mp-linea">
      ${M(a)}
      <div class="mp-linea__info">
        <p class="mp-linea__nombre">${i(a.nombre)}</p>
        ${t?`<p class="mp-linea__detalle">${i(t)}</p>`:""}
        ${a.nota?`<p class="mp-linea__detalle mp-linea__nota">“${i(a.nota)}”</p>`:""}
      </div>
      <p class="mp-linea__cantidad num"><span class="visually-hidden">Cantidad: </span>× ${a.cantidad}</p>
      <p class="mp-linea__precio num"><span class="visually-hidden">Subtotal: </span>${j(a.precioUnitario*a.cantidad)}</p>
    </li>`},V=(a,t,o,n)=>{const s=u(a,o),e=i(s.id),d=`mp-lineas-${t}`;return`
    <li class="mp-pedido" data-pedido-id="${e}">
      <article class="mp-pedido__tarjeta" aria-labelledby="mp-pedido-${t}">
        <div class="mp-pedido__cabecera">
          <h2 class="mp-pedido__numero num" id="mp-pedido-${t}"><span class="visually-hidden">Pedido </span>${e}</h2>
          ${$(s,a.entrega.modo)}
        </div>
        <p class="mp-pedido__meta"><time datetime="${i(a.creadoEn)}">${i(s.fecha)}</time><span aria-hidden="true"> · </span><span class="visually-hidden">, </span>${i(s.modo)}</p>
        <p class="mp-pedido__resumen">${i(s.cantidad)}<span aria-hidden="true"> · </span><span class="visually-hidden">, total </span><strong class="num">${i(s.total)}</strong></p>
        <button type="button" class="mp-pedido__desplegar" data-desplegar="${e}" aria-expanded="${n}" aria-controls="${d}">
          <span>${n?"Ocultar productos":"Ver productos"}</span><span class="visually-hidden"> del pedido ${e}</span>
          <svg class="mp-pedido__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <ul class="mp-pedido__lineas" id="${d}" role="list" ${n?"":"hidden"}>
          ${a.lineas.map(U).join("")}
        </ul>
        <div class="mp-pedido__acciones">
          <a class="btn btn--borde" href="${i(l.seguimiento(a.id))}" data-foco="seguir:${e}">Ver seguimiento<span class="visually-hidden"> del pedido ${e}</span></a>
          <button type="button" class="btn btn--primario" data-repetir="${e}" data-foco="repetir:${e}">Repetir pedido<span class="visually-hidden"> ${e}</span></button>
        </div>
      </article>
    </li>`},v=()=>c?p.delCliente(c):[],g=new Map,b=(a,t)=>{const o=[];for(const n of a){const s=u(n,t),e=g.get(n.id);e!==void 0&&e!==s.estado&&o.push(`Pedido ${s.id}: ${s.etiqueta}.`),g.set(n.id,s.estado)}o.length&&x(o.join(" "))},y=()=>{if(!r||!_)return;const a=v(),t=new Date,o=new Set(Array.from(r.querySelectorAll("[data-desplegar][aria-expanded='true']")).map(e=>e.dataset.desplegar??"")),n=document.activeElement,s=r.contains(n)?n?.dataset.foco??null:null;_.hidden=a.length>0,r.hidden=a.length===0,r.innerHTML=a.map((e,d)=>V(e,d,t,o.has(e.id))).join(""),s&&Array.from(r.querySelectorAll("[data-foco]")).find(e=>e.dataset.foco===s)?.focus(),b(a,t)},z=()=>{if(!r)return;const a=v(),t=new Date;for(const o of a){if(o.simulacion===null||E(o.estado))continue;const n=u(o,t),e=Array.from(r.querySelectorAll("[data-pedido-id]")).find(d=>d.dataset.pedidoId===o.id)?.querySelector("[data-estado]");e&&e.dataset.estado!==n.estado&&(e.outerHTML=$(n,o.entrega.modo))}b(a,t)},B=a=>{const t=p.buscar(a);if(!t||t.clienteEmail!==c.toLowerCase())return;const o=S(t,m),n=P(o);if(o.items.length===0){C(n,{texto:"Ver la carta",alHacer:()=>f(l.carta)});return}for(const s of o.items)w.agregar(s);D(O,n),f(l.landing)};r?.addEventListener("click",a=>{const t=a.target,o=t.closest("[data-desplegar]");if(o){const s=o.getAttribute("aria-expanded")!=="true";o.setAttribute("aria-expanded",String(s));const e=o.querySelector("span");e&&(e.textContent=s?"Ocultar productos":"Ver productos");const d=document.getElementById(o.getAttribute("aria-controls")??"");d&&(d.hidden=!s);return}const n=t.closest("[data-repetir]");n&&B(n.dataset.repetir??"")});y();p.suscribir(()=>y());window.setInterval(z,1e3);
