/* =========================
   script.js COMPLETO
   ========================= */

/* ---------- util / storage ---------- */
function gerarId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function salvarLocal(k,v){ localStorage.setItem(k, JSON.stringify(v)); }
function carregarLocal(k, fallback){ try { return JSON.parse(localStorage.getItem(k)) || fallback; } catch(e){ return fallback; } }
function agoraISO(){ return new Date().toISOString(); }

/* ---------- dados iniciais ---------- */
let usuarios = carregarLocal('rg_usuarios', null);
if(!usuarios){
  usuarios = [{ user:'admin', pass:'1234', admin:true }];
  salvarLocal('rg_usuarios', usuarios);
}

let agendamentos = carregarLocal('rg_agendamentos', []);
let encaminhados = carregarLocal('rg_encaminhados', []);
let recebidos    = carregarLocal('rg_recebidos', []);
let entregues    = carregarLocal('rg_entregues', []);
let excluidos    = carregarLocal('rg_excluidos', []);
let actionLogs   = carregarLocal('rg_actionLogs', []);

/* ---------- sessão ---------- */
function setCurrentUser(user){ sessionStorage.setItem('rg_currentUser', user); updateCurrentUserUI(); }
function getCurrentUser(){ return sessionStorage.getItem('rg_currentUser') || null; }

function requireLogin(){
  let u = getCurrentUser();
  if(!u){
    alert("Você precisa fazer login.");
    showView("login");
    return false;
  }
  return true;
}

function logout(){ sessionStorage.removeItem('rg_currentUser'); location.reload(); }

/* ---------- salvar tudo ---------- */
function salvarTudo(){
  salvarLocal('rg_agendamentos', agendamentos);
  salvarLocal('rg_encaminhados', encaminhados);
  salvarLocal('rg_recebidos', recebidos);
  salvarLocal('rg_entregues', entregues);
  salvarLocal('rg_excluidos', excluidos);
  salvarLocal('rg_actionLogs', actionLogs);
  salvarLocal('rg_usuarios', usuarios);
}

/* ---------- helpers ---------- */
function $(id){ return document.getElementById(id); }

function ordenarItens(lista){
  return lista.slice().sort((a,b)=>{
    if(a.data !== b.data) return a.data.localeCompare(b.data);
    const t = { "Manhã":1, "Tarde":2 };
    if(a.turno !== b.turno) return t[a.turno] - t[b.turno];
    return (a.numero||0) - (b.numero||0);
  });
}

/* ---------- views ---------- */
function hideAllViews(){
  document.querySelectorAll(".view").forEach(v=>{
    v.classList.add("hidden");
    v.classList.remove("visible");
  });
}

function showView(name){
  hideAllViews();
  $("view-"+name).classList.add("visible");
  $("view-"+name).classList.remove("hidden");

  if(name==="login") $("sidebar").classList.add("hidden");
  else $("sidebar").classList.remove("hidden");

  if(name==="lista") preencherLista();
  if(name==="encaminhados") preencherEncaminhados();
  if(name==="recebidos") preencherRecebidos();
  if(name==="entregues") preencherEntregues();
  if(name==="excluidos") preencherExcluidos();
  if(name==="logs") preencherLogs();
  if(name==="admin") renderUsuariosAdmin();
}

/* ---------- LOGIN ---------- */
function acharUsuario(user, pass){
  return usuarios.find(u => u.user === user && u.pass === pass);
}

function login(){
  let user = $("username").value.trim();
  let pass = $("password").value;
  let erro = $("login-error");

  let found = acharUsuario(user, pass);
  
  if(!found){
    erro.textContent = "Usuário ou senha incorretos";
    return;
  }

  erro.textContent = "";
  setCurrentUser(found.user);

  document.querySelectorAll(".admin-only").forEach(b=>{
    b.style.display = found.admin ? "inline-block" : "none";
  });

  actionLogs.push({
    id:gerarId(), appointmentId:null, action:"login",
    by:found.user, note:"", ts:agoraISO()
  });
  salvarLocal("rg_actionLogs", actionLogs);

  showView("agenda");
}

/* ---------- atualizar usuário ---------- */
function updateCurrentUserUI(){
  let cur = getCurrentUser();
  if($("currentUserLabel"))
    $("currentUserLabel").textContent = "Usuário: " + (cur || "—");
}

/* ---------- ADMIN ---------- */
function renderUsuariosAdmin(){
  if(!requireLogin()) return;
  let ul = $("listaUsuarios");
  ul.innerHTML = "";

  usuarios.forEach(u=>{
    let li = document.createElement("li");
    li.innerHTML = `
      <span>${u.user}${u.admin?" (admin)":""}</span>
      <button class="btn-mini" onclick="excluirUsuario('${u.user}')">Excluir</button>
    `;
    ul.appendChild(li);
  });
}

function addUsuario(){
  if(!requireLogin()) return;

  let user = $("newUser").value.trim();
  let pass = $("newPass").value;
  let isAdmin = $("isAdmin").checked;

  if(!user || !pass){ alert("Preencha usuário e senha"); return; }
  if(usuarios.some(u=>u.user===user)){ alert("Usuário já existe"); return; }

  usuarios.push({ user, pass, admin:isAdmin });
  salvarLocal("rg_usuarios", usuarios);

  renderUsuariosAdmin();
  $("newUser").value="";
  $("newPass").value="";
  $("isAdmin").checked=false;
}

function excluirUsuario(user){
  if(!requireLogin()) return;

  if(!confirm("Excluir usuário "+user+"?")) return;

  let alvo = usuarios.find(u=>u.user===user);
  if(alvo.admin){
    let admins = usuarios.filter(u=>u.admin).length;
    if(admins<=1){
      alert("Não é possível excluir o último admin!");
      return;
    }
  }

  usuarios = usuarios.filter(u=>u.user!==user);
  salvarLocal("rg_usuarios", usuarios);
  renderUsuariosAdmin();
}

/* ---------- AGENDAR ---------- */
function proximoNumero(data, turno){
  return agendamentos.filter(a=>a.data===data && a.turno===turno).length + 1;
}

function adicionarAgendamento(e){
  e.preventDefault();
  if(!requireLogin()) return;

  let nome = $("nome").value.trim();
  let cpf = $("cpf").value.trim();
  let tel = $("telefone").value.trim();
  let data = $("data").value;
  let turno = $("turno").value;
  let ac = $("acompanhante").value;

  let numero = proximoNumero(data, turno);

  agendamentos.push({
    id:gerarId(),
    numero, nome, cpf, telefone:tel, data, turno, acompanhante:ac
  });

  salvarLocal("rg_agendamentos", agendamentos);

  actionLogs.push({
    id:gerarId(), appointmentId:null, action:"agendado",
    by:getCurrentUser(), note:nome, ts:agoraISO()
  });
  salvarLocal("rg_actionLogs", actionLogs);

  $("agenda-msg").textContent = "Agendado com sucesso — Nº " + numero;
  setTimeout(()=> $("agenda-msg").textContent="", 3000);

  $("form-agenda").reset();
}

/* ---------- LISTA ---------- */
function preencherLista(){
  if(!requireLogin()) return;

  let filtro = $("filtroData").value;
  let manha = $("tabela-agenda-manha");
  let tarde = $("tabela-agenda-tarde");

  manha.innerHTML = "";
  tarde.innerHTML = "";

  let lista = ordenarItens(agendamentos).filter(a=>!filtro || a.data===filtro);

  lista.forEach(a=>{
    let tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.numero}</td>
      <td>${a.nome}</td>
      <td>${a.cpf}</td>
      <td>${a.telefone}</td>
      <td>${a.data}</td>
      <td>${a.acompanhante}</td>
      <td>
        <button class="btn-mini" onclick="confirmEncaminhar('${a.id}')">Encaminhar</button>
      </td>
    `;
    if(a.turno==="Manhã") manha.appendChild(tr);
    else tarde.appendChild(tr);
  });
}

/* ---------- CONFIRMAR ---------- */
function confirmEncaminhar(id){
  if(confirm("Confirmar encaminhamento?")) marcarEncaminhado(id);
}

/* ---------- ENCAMINHAR ---------- */
function marcarEncaminhado(id){
  let idx = agendamentos.findIndex(a=>a.id===id);
  if(idx===-1) return;

  let item = agendamentos.splice(idx,1)[0];
  encaminhados.push(item);

  salvarTudo();

  actionLogs.push({
    id:gerarId(), appointmentId:item.id, action:"encaminhado",
    by:getCurrentUser(), note:item.nome, ts:agoraISO()
  });
  salvarLocal("rg_actionLogs", actionLogs);

  preencherLista();
}

/* ---------- ENCAMINHADOS ---------- */
function preencherEncaminhados(){
  let m = $("tabela-encaminhados-manha");
  let t = $("tabela-encaminhados-tarde");
  m.innerHTML=""; t.innerHTML="";

  ordenarItens(encaminhados).forEach(a=>{
    let tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.numero}</td>
      <td>${a.nome}</td>
      <td>${a.cpf}</td>
      <td>${a.data}</td>
      <td>${a.turno}</td>
      <td><button class="btn-mini" onclick="confirmRecebido('${a.id}')">Recebido</button></td>
    `;
    if(a.turno==="Manhã") m.appendChild(tr);
    else t.appendChild(tr);
  });
}

function confirmRecebido(id){
  if(confirm("Confirmar RECEBIDO?")) marcarRecebido(id);
}

function marcarRecebido(id){
  let idx = encaminhados.findIndex(a=>a.id===id);
  if(idx===-1) return;

  let item = encaminhados.splice(idx,1)[0];
  recebidos.push(item);

  salvarTudo();

  actionLogs.push({
    id:gerarId(), appointmentId:item.id, action:"recebido",
    by:getCurrentUser(), note:item.nome, ts:agoraISO()
  });

  preencherEncaminhados();
}

/* ---------- RECEBIDOS ---------- */
function preencherRecebidos(){
  let m = $("tabela-recebidos-manha");
  let t = $("tabela-recebidos-tarde");
  m.innerHTML=""; t.innerHTML="";

  ordenarItens(recebidos).forEach(a=>{
    let tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.numero}</td>
      <td>${a.nome}</td>
      <td>${a.cpf}</td>
      <td>${a.data}</td>
      <td>${a.turno}</td>
      <td><button class="btn-mini" onclick="confirmEntregar('${a.id}')">Entregar</button></td>
    `;
    if(a.turno==="Manhã") m.appendChild(tr);
    else t.appendChild(tr);
  });
}

/* ---------- ENTREGA ---------- */
function confirmEntregar(id){
  if(confirm("Confirmar ENTREGA?")) marcarEntregue(id);
}

function marcarEntregue(id){
  let idx = recebidos.findIndex(a=>a.id===id);
  if(idx===-1) return;

  let item = recebidos.splice(idx,1)[0];
  entregues.push(item);

  salvarTudo();

  actionLogs.push({
    id:gerarId(), appointmentId:item.id, action:"entregue",
    by:getCurrentUser(), note:item.nome, ts:agoraISO()
  });

  preencherRecebidos();
}

/* ---------- ENTREGUES ---------- */
function preencherEntregues(){
  let m = $("tabela-entregues-manha");
  let t = $("tabela-entregues-tarde");
  m.innerHTML=""; t.innerHTML="";

  ordenarItens(entregues).forEach(a=>{
    let tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.numero}</td>
      <td>${a.nome}</td>
      <td>${a.cpf}</td>
      <td>${a.data}</td>
      <td>${a.turno}</td>
    `;
    if(a.turno==="Manhã") m.appendChild(tr);
    else t.appendChild(tr);
  });
}

/* ---------- EXCLUÍDOS ---------- */
function preencherExcluidos(){
  let tb = $("tabela-excluidos");
  tb.innerHTML="";
  excluidos.forEach(a=>{
    let tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.nome}</td>
      <td>${a.cpf}</td>
      <td>${a.data}</td>
      <td>${a.turno}</td>
      <td>${a.motivo||""}</td>
      <td>${a.por||""}</td>
      <td>${a.ts||""}</td>
    `;
    tb.appendChild(tr);
  });
}

/* ---------- LOGS ---------- */
function preencherLogs(){
  let tb = $("tabela-logs");
  tb.innerHTML="";
  actionLogs.slice().reverse().forEach(l=>{
    let tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${l.ts}</td>
      <td>${l.action}</td>
      <td>${l.appointmentId||""}</td>
      <td>${l.by||""}</td>
      <td>${l.note||""}</td>
    `;
    tb.appendChild(tr);
  });
}

/* =======================================================
   🔵 IMPRESSÕES — MANHÃ / TARDE / ESTADOS
   ======================================================= */

/* ---- AGENDADOS MANHÃ ---- */
function imprimirAgendadosManha(){
  if(!requireLogin()) return;
  let data = $("filtroData").value || prompt("Data para imprimir (AAAA-MM-DD):");
  if(!data) return;

  let lista = ordenarItens(agendamentos).filter(a=>a.data===data && a.turno==="Manhã");

  let html = `
  <html><head><title>Agendados MANHÃ - ${data}</title>
  <style>
    body{font-family:Arial;padding:12px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #aaa;padding:6px}
  </style>
  </head><body>

  <h2>Agendados — MANHÃ (${data})</h2>
  <table>
    <thead><tr><th>Nº</th><th>Nome</th><th>CPF</th><th>Telefone</th><th>Acomp</th></tr></thead>
    <tbody>
      ${lista.map(a=>`
        <tr>
          <td>${a.numero}</td><td>${a.nome}</td><td>${a.cpf}</td>
          <td>${a.telefone}</td><td>${a.acompanhante}</td>
        </tr>`).join("")}
    </tbody>
  </table>

  <script>window.print()</script>
  </body></html>`;

  let w = window.open("", "_blank");
  w.document.write(html);
  w.document.close();
}

/* ---- AGENDADOS TARDE ---- */
function imprimirAgendadosTarde(){
  if(!requireLogin()) return;
  let data = $("filtroData").value || prompt("Data para imprimir (AAAA-MM-DD):");
  if(!data) return;

  let lista = ordenarItens(agendamentos).filter(a=>a.data===data && a.turno==="Tarde");

  let html = `
  <html><head><title>Agendados TARDE - ${data}</title>
  <style>
    body{font-family:Arial;padding:12px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #aaa;padding:6px}
  </style>
  </head><body>

  <h2>Agendados — TARDE (${data})</h2>
  <table>
    <thead><tr><th>Nº</th><th>Nome</th><th>CPF</th><th>Telefone</th><th>Acomp</th></tr></thead>
    <tbody>
      ${lista.map(a=>`
        <tr>
          <td>${a.numero}</td><td>${a.nome}</td><td>${a.cpf}</td>
          <td>${a.telefone}</td><td>${a.acompanhante}</td>
        </tr>`).join("")}
    </tbody>
  </table>

  <script>window.print()</script>
  </body></html>`;

  let w = window.open("", "_blank");
  w.document.write(html);
  w.document.close();
}

/* --------- ENCAMINHADOS --------- */
function imprimirEncaminhados(){
  if(!requireLogin()) return;

  let lista = ordenarItens(encaminhados);

  let html = `
  <html><head><title>Encaminhados</title>
  <style>
    body{font-family:Arial;padding:12px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #aaa;padding:6px}
  </style>
  </head><body>

  <h2>Encaminhados</h2>
  <table>
    <thead><tr><th>Nº</th><th>Nome</th><th>CPF</th><th>Data</th><th>Turno</th></tr></thead>
    <tbody>
      ${lista.map(a=>`
        <tr>
          <td>${a.numero}</td><td>${a.nome}</td><td>${a.cpf}</td>
          <td>${a.data}</td><td>${a.turno}</td>
        </tr>`).join("")}
    </tbody>
  </table>

  <script>window.print()</script>
  </body></html>`;

  let w = window.open("", "_blank");
  w.document.write(html);
  w.document.close();
}

/* --------- RECEBIDOS --------- */
function imprimirRecebidos(){
  if(!requireLogin()) return;

  let lista = ordenarItens(recebidos);

  let html = `
  <html><head><title>Recebidos</title>
  <style>
    body{font-family:Arial;padding:12px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #aaa;padding:6px}
  </style>
  </head><body>

  <h2>Recebidos</h2>
  <table>
    <thead><tr><th>Nº</th><th>Nome</th><th>CPF</th><th>Data</th><th>Turno</th></tr></thead>
    <tbody>
      ${lista.map(a=>`
        <tr>
          <td>${a.numero}</td><td>${a.nome}</td><td>${a.cpf}</td>
          <td>${a.data}</td><td>${a.turno}</td>
        </tr>`).join("")}
    </tbody>
  </table>

  <script>window.print()</script>
  </body></html>`;

  let w = window.open("", "_blank");
  w.document.write(html);
  w.document.close();
}

/* --------- ENTREGUES --------- */
function imprimirEntregues(){
  if(!requireLogin()) return;

  let lista = ordenarItens(entregues);

  let html = `
  <html><head><title>Entregues</title>
  <style>
    body{font-family:Arial;padding:12px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #aaa;padding:6px}
  </style>
  </head><body>

  <h2>Entregues</h2>
  <table>
    <thead><tr><th>Nº</th><th>Nome</th><th>CPF</th><th>Data</th><th>Turno</th></tr></thead>
    <tbody>
      ${lista.map(a=>`
        <tr>
          <td>${a.numero}</td><td>${a.nome}</td><td>${a.cpf}</td>
          <td>${a.data}</td><td>${a.turno}</td>
        </tr>`).join("")}
    </tbody>
  </table>

  <script>window.print()</script>
  </body></html>`;

  let w = window.open("", "_blank");
  w.document.write(html);
  w.document.close();
}

/* ---------- APAGAR DADOS ---------- */
function apagarDadosDeTeste(){
  if(!requireLogin()) return;
  if(!confirm("Apagar todos os dados (exceto usuários)?")) return;

  agendamentos=[];
  encaminhados=[];
  recebidos=[];
  entregues=[];
  excluidos=[];
  actionLogs=[];

  salvarTudo();
  alert("Dados apagados.");
  showView("agenda");
}

/* ---------- start ---------- */
document.addEventListener("DOMContentLoaded", ()=>{
  hideAllViews();
  showView("login");
  $("sidebar").classList.add("hidden");
  document.querySelectorAll(".admin-only").forEach(b=>b.style.display="none");
  updateCurrentUserUI();
});

/* ---------- EXPORTS ---------- */
window.login=login;
window.logout=logout;
window.showView=showView;
window.adicionarAgendamento=adicionarAgendamento;

window.confirmEncaminhar=confirmEncaminhar;
window.confirmRecebido=confirmRecebido;
window.confirmEntregar=confirmEntregar;

window.filtrarPorData=()=>preencherLista();
window.limparFiltro=()=>{$("filtroData").value=""; preencherLista();};

window.imprimirAgendadosManha = imprimirAgendadosManha;
window.imprimirAgendadosTarde = imprimirAgendadosTarde;
window.imprimirEncaminhados   = imprimirEncaminhados;
window.imprimirRecebidos      = imprimirRecebidos;
window.imprimirEntregues      = imprimirEntregues;

window.addUsuario=addUsuario;
window.renderUsuariosAdmin=renderUsuariosAdmin;
window.apagarDadosDeTeste=apagarDadosDeTeste;




