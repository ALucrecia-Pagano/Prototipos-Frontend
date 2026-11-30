import{i as b,M as _,O as w,Q as h,w as i,k as m,R as q,l as P,S as C,T as j}from"./toast-CRNrub0M.js";const u=["mozo","cuenta",...h],O={efectivo:"Efectivo",tarjeta:"Tarjeta",qr:"QR"},M=a=>a.tipo==="cuenta"&&a.pago?`Cuenta con ${C[a.pago]}: ${j(a.estado).toLowerCase()}`:j(a.estado),A=a=>a.tipo==="mozo"||a.tipo==="cuenta"?`Mesa ${a.mesa}: el mozo va en camino.`:`Mesa ${a.mesa}: ${q[a.tipo].toLowerCase()} en camino.`,T=a=>`
  <li class="mesa-rapido">
    <button type="button" class="mesa-boton mesa-boton--rapido" data-tipo="${a}" aria-describedby="mesa-estado-${a}">
      <span class="mesa-boton__texto">${q[a]}</span>
      <span class="mesa-boton__espera" data-espera></span>
    </button>
    <p class="mesa-estado" id="mesa-estado-${a}" data-estado="${a}"></p>
  </li>`,I=a=>`
  <div class="mesa-panel">
    <div class="dialogo__cabecera">
      <div>
        <p class="mesa-panel__eyebrow">Servicio en mesa</p>
        <h2 class="dialogo__titulo" id="mesa-titulo" tabindex="-1">Mesa ${a}</h2>
      </div>
      <button type="button" class="btn btn--icono" data-cerrar-mesa aria-label="Cerrar el servicio de la mesa ${a}">${b("cerrar")}</button>
    </div>
    <div class="dialogo__cuerpo mesa-panel__cuerpo">
      <section class="mesa-bloque" aria-labelledby="mesa-mozo-titulo">
        <h3 class="mesa-bloque__titulo" id="mesa-mozo-titulo">${b("campana")}<span>¿Necesitás algo?</span></h3>
        <div class="campo mesa-mensaje">
          <label class="campo__label" for="mesa-mensaje">¿Qué necesitás? <span class="campo__opcional">(opcional)</span></label>
          <textarea class="campo__input mesa-mensaje__input" id="mesa-mensaje" name="mensaje" rows="2" maxlength="${_}" placeholder="¿Me traen otra salsa?" aria-describedby="mesa-mensaje-contador"></textarea>
          <p class="mesa-mensaje__contador num" id="mesa-mensaje-contador" data-contador-mensaje>0 de ${_} caracteres</p>
        </div>
        <button type="button" class="mesa-boton mesa-boton--principal" data-tipo="mozo" aria-describedby="mesa-estado-mozo">
          <span class="mesa-boton__texto">Llamar al mozo</span>
          <span class="mesa-boton__espera" data-espera></span>
        </button>
        <p class="mesa-estado" id="mesa-estado-mozo" data-estado="mozo"></p>
      </section>

      <section class="mesa-bloque" aria-labelledby="mesa-cuenta-titulo">
        <h3 class="mesa-bloque__titulo" id="mesa-cuenta-titulo">${b("cuenta")}<span>Pedir la cuenta</span></h3>
        <p class="mesa-bloque__ayuda" id="mesa-cuenta-ayuda">¿Cómo vas a pagar? Te la traemos lista.</p>
        <div class="mesa-pagos" role="group" aria-labelledby="mesa-cuenta-titulo" aria-describedby="mesa-cuenta-ayuda">
          ${w.map(r=>`
          <button type="button" class="mesa-boton mesa-boton--pago" data-tipo="cuenta" data-pago="${r}" aria-describedby="mesa-estado-cuenta">
            <span class="mesa-boton__texto">${O[r]}</span>
            <span class="mesa-boton__espera" data-espera></span>
          </button>`).join("")}
        </div>
        <p class="mesa-estado" id="mesa-estado-cuenta" data-estado="cuenta"></p>
      </section>

      <section class="mesa-bloque" aria-labelledby="mesa-rapidos-titulo">
        <h3 class="mesa-bloque__titulo" id="mesa-rapidos-titulo"><span>Pedidos rápidos</span></h3>
        <ul class="mesa-rapidos">${h.map(T).join("")}</ul>
      </section>

      <p class="mesa-panel__nota">Demo: el aviso llega al panel del admin (abrilo en otra pestaña).</p>
    </div>
  </div>`,R=(a,r={})=>{const g=r.conBotonFlotante??!0,l=document.createElement("button");l.type="button",l.className="mesa-fab",l.setAttribute("aria-haspopup","dialog"),l.setAttribute("aria-controls","panel-mesa"),l.innerHTML=`${b("campana","mesa-fab__icono")}<span class="mesa-fab__texto">Mesa ${a}</span><span class="mesa-fab__punto" aria-hidden="true"></span>`;const t=document.createElement("dialog");t.id="panel-mesa",t.className="dialogo mesa-dialogo",t.setAttribute("aria-labelledby","mesa-titulo"),t.innerHTML=I(a),g&&document.body.append(l),document.body.append(t);const x=t.querySelector("#mesa-titulo"),d=t.querySelector("#mesa-mensaje"),S=t.querySelector("[data-contador-mensaje]");let v=null;const $=()=>{S.textContent=`${d.value.length} de ${_} caracteres`};d.addEventListener("input",$);const z=[...t.querySelectorAll("[data-tipo]")];let f;const y=new Map(u.map(s=>[s,i.deMesa(a,s)?.estado??null])),p=()=>{for(const e of z){const o=e.dataset.tipo,n=i.espera(a,o),c=n>0;c?e.setAttribute("aria-disabled","true"):e.removeAttribute("aria-disabled"),e.querySelector("[data-espera]").textContent=c?`Esperá ${n} s`:""}for(const e of u){const o=i.deMesa(a,e),n=t.querySelector(`[data-estado="${e}"]`);if(n.textContent=o?M(o):"",n.dataset.fase=o?.estado??"",o?.tipo==="cuenta")for(const c of t.querySelectorAll("[data-pago]"))c.classList.toggle("mesa-boton--elegido",c.dataset.pago===o.pago);else if(e==="cuenta")for(const c of t.querySelectorAll("[data-pago]"))c.classList.remove("mesa-boton--elegido")}const s=u.filter(e=>i.deMesa(a,e)!==null).length;l.classList.toggle("mesa-fab--activo",s>0),l.setAttribute("aria-label",s===0?`Mesa ${a}: llamar al mozo o pedir la cuenta`:`Mesa ${a}: ${s===1?"1 aviso activo":`${s} avisos activos`}`)};i.suscribir(()=>{for(const s of u){const e=i.deMesa(a,s),o=y.get(s);e&&e.estado==="en_camino"&&o==="pendiente"&&(t.open?m(A(e)):P(A(e))),y.set(s,e?.estado??null)}p()});const L=(s,e)=>{const o=s==="mozo"?d.value:void 0,n=i.llamar({mesa:a,tipo:s,pago:e,mensaje:o});if(!n.ok){n.error==="espera"&&m(`Ya avisamos. Podés repetir en ${n.segundos} segundos.`),n.error==="mensaje"&&m(`El mensaje puede tener hasta ${_} caracteres.`);return}s==="mozo"&&(d.value="",$()),m(`${M(n.llamado)}.`)};t.addEventListener("click",s=>{const e=s.target;if(e===t){t.close();return}if(e.closest("[data-cerrar-mesa]")){t.close();return}const o=e.closest("[data-tipo]");if(!o)return;const n=o.dataset.tipo;L(n,n==="cuenta"?o.dataset.pago:void 0)});const E=(s="mozo",e=null)=>{v=e,p(),t.open||t.showModal();const o=s==="cuenta"?t.querySelector("[data-pago]"):x;o?.scrollIntoView({block:"nearest"}),o?.focus(),window.clearInterval(f),f=window.setInterval(p,1e3)};return l.addEventListener("click",()=>E("mozo",l)),t.addEventListener("close",()=>{window.clearInterval(f),(v?.isConnected?v:g?l:null)?.focus()}),p(),{abrir:E}};export{R as m};
