import{X as y,K as f,J as d,I as _,Y as A,f as u,L as I,m,g as $,h as g,l as b,e as i,a as M,i as p,d as O}from"./toast-CRNrub0M.js";import{e as S}from"./main-aiPG1bii.js";const z=(a,t)=>{const e=y(a);return e!==null?(f(t,d.mesa,e),e):_(t,d.mesa,n=>typeof n=="number"&&A(n)?n:null)},B=a=>{try{a.removeItem(d.mesa)}catch{}},E=["delivery","retiro","local"],C=["efectivo","tarjeta","transferencia"],D={modo:"delivery",nombre:"",telefono:"",direccion:"",referencia:"",zona:"",mesa:"",pago:"efectivo",nota:""},N=/^[1-9][0-9]*$/,V=a=>{switch(a.modo){case"delivery":{const t=a.referencia.trim();return{modo:"delivery",nombre:a.nombre,telefono:a.telefono,direccion:a.direccion,zona:a.zona,...t?{referencia:t}:{}}}case"retiro":return{modo:"retiro",nombre:a.nombre,telefono:a.telefono};case"local":{const t=a.mesa.trim();return{modo:"local",nombre:a.nombre,mesa:N.test(t)?Number(t):Number.NaN}}}},w=a=>a?a.role===S.ADMIN?"admin":"confirmar":"login",R=a=>{if(typeof a!="object"||a===null)return null;const t=a;if(!E.includes(t.modo)||!C.includes(t.pago))return null;const e=["nombre","telefono","direccion","referencia","zona","mesa","nota"],n={};for(const r of e){const o=t[r];if(o===void 0)n[r]="";else if(typeof o=="string")n[r]=o;else return null}return{...n,modo:t.modo,pago:t.pago}},J=({borrador:a,mesa:t,nombreCuenta:e})=>{const n=a??D,r=n.nombre.trim()?n.nombre:e??"",o={...n,nombre:r};return t!==null?{...o,modo:"local",mesa:String(t)}:o},q=(a,t)=>t!=="delivery"?"Sin envío":a===0?"Gratis":u(a),L=(a,t,e)=>e!=="delivery"||t===0?null:a>0?`Te faltan ${u(a)} para el envío gratis`:"¡Tenés envío gratis!",T=a=>Math.min(1,Math.max(0,a/I.envio.gratisDesde)),x=30,v=a=>String(a).padStart(2,"0"),Q=a=>{const e=new Date(Math.ceil((a.getTime()+x*60*1e3)/3e5)*3e5);return`${v(e.getHours())}:${v(e.getMinutes())}`},j=(a,t)=>({sumar:`Sumar una ${a}`,restar:`Restar una ${a}`,quitar:`Quitar ${a} del pedido`,cantidad:`${t} ${t===1?"unidad":"unidades"} de ${a}`}),U=(a,t)=>{f(a,d.borrador,t)},X=a=>_(a,d.borrador,R),k=a=>{try{a.removeItem(d.borrador)}catch{}},K=a=>a.map(t=>$(t,g)).filter(t=>t!==null),F=a=>{const{item:t,producto:e,tamanio:n,extras:r}=a,o=j(e.nombre,t.cantidad),s=i(t.lineaId),l=[e.tamanios.length>1?n.nombre:"",r.length?`con ${r.map(c=>c.nombre).join(", ")}`:""].filter(Boolean).map(i).join(" · ");return`
    <li class="linea" data-linea="${s}">
      ${M(e,{clase:"linea__foto",ancho:72,alto:72})}
      <div class="linea__info">
        <p class="linea__nombre">${i(e.nombre)}</p>
        ${l?`<p class="linea__detalle">${l}</p>`:""}
        ${t.nota?`<p class="linea__detalle linea__nota">“${i(t.nota)}”</p>`:""}
        <p class="linea__unitario"><span class="visually-hidden">Precio por unidad: </span>${u(a.precioUnitario)} c/u</p>
      </div>
      <div class="linea__acciones">
        <div class="cantidad" role="group" aria-label="Cantidad de ${i(e.nombre)}">
          <button type="button" class="cantidad__boton" data-accion="restar" data-linea="${s}" aria-label="${i(o.restar)}">${p("menos")}</button>
          <span class="cantidad__valor num" aria-label="${i(o.cantidad)}">${t.cantidad}</span>
          <button type="button" class="cantidad__boton" data-accion="sumar" data-linea="${s}" aria-label="${i(o.sumar)}" ${t.cantidad>=O?'aria-disabled="true"':""}>${p("mas")}</button>
        </div>
        <p class="linea__precio num"><span class="visually-hidden">Subtotal: </span>${u(a.subtotal)}</p>
        <button type="button" class="linea__quitar" data-accion="quitar" data-linea="${s}" aria-label="${i(o.quitar)}">Quitar</button>
      </div>
    </li>`},Y=a=>`<ul class="lineas" role="list">${a.map(F).join("")}</ul>`,W=(a,t)=>{const e=L(a.faltaParaEnvioGratis,a.subtotal,t);return`
    ${e!==null?`<div class="envio-gratis">
          <p class="envio-gratis__texto">${i(e)}</p>
          <div class="envio-gratis__barra" aria-hidden="true"><span style="width:${Math.round(T(a.subtotal)*100)}%"></span></div>
        </div>`:""}
    <dl class="totales">
      <div class="totales__fila"><dt>Subtotal</dt><dd class="num">${u(a.subtotal)}</dd></div>
      <div class="totales__fila"><dt>Envío</dt><dd class="num">${i(q(a.envio,t))}</dd></div>
      <div class="totales__fila totales__fila--total"><dt>Total</dt><dd class="num">${u(a.total)}</dd></div>
    </dl>`},G=a=>{const t=m.quitar(a);if(!t)return;const e=$(t,g)?.producto.nombre??"el producto",{lineaId:n,...r}=t;b(`Quitaste ${e} del pedido.`,{texto:"Deshacer",etiqueta:`Deshacer: volver a agregar ${e}`,alHacer:()=>{m.agregar(r),b(`Volviste a agregar ${e}.`)}})},Z=(a,t)=>{let e=null;return a.addEventListener("click",r=>{const o=r.target.closest("[data-accion][data-linea]");if(!o||!a.contains(o)||o.getAttribute("aria-disabled")==="true")return;const s=o.dataset.linea??"",l=o.dataset.accion??"",c=m.estado().items.find(h=>h.lineaId===s);c&&(e={linea:s,accion:l},l==="sumar"?m.cambiarCantidad(s,c.cantidad+1):l==="restar"&&c.cantidad>1?m.cambiarCantidad(s,c.cantidad-1):G(s))}),{restaurarFoco:()=>{if(!e)return;const{linea:r,accion:o}=e;e=null,(Array.from(a.querySelectorAll("[data-accion][data-linea]")).find(l=>l.dataset.linea===r&&l.dataset.accion===o)??t())?.focus()}}};export{D as F,E as M,C as P,Y as a,W as b,Z as c,K as d,w as e,V as f,U as g,Q as h,k as i,J as j,X as l,z as m,B as o,q as t};
