"use strict";
const $ = id => document.getElementById(id);
let payload, board, filtered = [], selected = new Set(), limit=10;
const unique = values => [...new Set(values)].sort();
const names={text_style_control:"Text",text:"Text",agent_capability:"Agent capability",search_factuality:"Search factuality",document_style_control:"Document understanding",vision_style_control:"Vision",webdev:"Web coding",overall:"All tasks"};
const label = text => names[text] || text.replaceAll("_", " ");
function showTab(id) {
    for(const panel of document.querySelectorAll(".panel"))panel.hidden=panel.id!==id;
    for(const button of document.querySelectorAll(".quick-nav button"))button.setAttribute("aria-pressed",String(button.dataset.tab===id));
}
document.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>showTab(button.dataset.tab)));
function modelLinks(row) {
    const el=document.createElement("div");el.className="model-links";
    const a=row.availability||{};
    for(const [key,title] of [["hf",a.gated?"Hugging Face · access required":"Hugging Face"],["ollama","Ollama · local"]]){
        if(!a[key])continue;
        const link=element("a",title);link.href=a[key];link.target="_blank";link.rel="noopener noreferrer";el.append(link);
    }
    return el;
}

function options(id, items, preferred, all=false) {
    const el=$(id); el.replaceChildren();
    if (all) el.add(new Option("All", ""));
    for (const item of items) el.add(new Option(label(item), item));
    if (items.includes(preferred)) el.value=preferred;
}
function renderPicks() {
    const root=$("picks");root.replaceChildren();
    let currentGroup="", groupRoot;
    for(const pick of payload.recommendations || []) {
        if(pick.group!==currentGroup){currentGroup=pick.group;const section=document.createElement("section");section.className="task-group";section.append(element("h3",currentGroup,"pick-group"));groupRoot=document.createElement("div");groupRoot.className="picks";section.append(groupRoot);root.append(section); }
        const article=document.createElement("article");article.className="pick";
        const title=document.createElement("h3");title.textContent=pick.id.endsWith("_open")?"Downloadable":"Hosted API";
        const name=document.createElement("strong");name.className="pick-model";
        name.textContent=pick.model?pick.model.model_name:"No verified pick";
        article.append(title,name);
        if(pick.model){
            const meta=document.createElement("span");meta.className="pick-meta";
            meta.textContent=pick.model.organization+" · "+pick.model.license;
            const rank=document.createElement("p");rank.className="pick-rank";
            rank.textContent="#"+pick.model.rank+(pick.tied>1?" (tie)":"")+" · "+pick.model.score.toFixed(2);
            article.append(meta,rank);if(pick.id.endsWith("_open"))article.append(modelLinks(pick.model));
        }
        const reason=document.createElement("p");reason.className="pick-reason";reason.textContent=pick.reason;article.append(reason);
        if(pick.model){
            const date=document.createElement("small");date.textContent=label(pick.arena)+" · "+pick.model.published;
            const button=document.createElement("button");button.type="button";button.textContent="Rankings";
            button.addEventListener("click",()=>{
                showTab("rank-panel");$("arena").value=pick.arena;loadCategories();
                $("category").value=pick.category;loadBoard();
                $("search").value="";render();
                document.querySelector(".explore").scrollIntoView({behavior:"auto"});
            });article.append(date,button);
        }
        groupRoot.append(article);
    }
}
function loadCategories() {
    options("category", unique(payload.boards.filter(b=>b.arena===$("arena").value).map(b=>b.category)), "overall");
    loadBoard();
}
function loadBoard() {
    board=payload.boards.find(b=>b.arena===$("arena").value && b.category===$("category").value);
    selected.clear();limit=10;
    options("org", unique(board.rows.map(r=>r.organization)), "", true);
    options("license", unique(board.rows.map(r=>r.license)), "", true);
    $("group").value="";
    const first=board.rows[0];
    $("winner").textContent=first.model_name;
    $("winnerScore").textContent="Rank "+first.rank+" · "+first.score.toFixed(2);
    $("count").textContent=board.rows.length;
    $("date").textContent=first.published;
    $("scoreType").textContent="Published "+label(board.score_type);
    render();
}
function render() {
    const org=$("org").value, lic=$("license").value, group=$("group").value, q=$("search").value.toLowerCase();
    filtered=board.rows.filter(r=>(!org||r.organization===org)&&(!lic||r.license===lic)&&(!group||(group==="downloadable"?Object.keys(r.availability||{}).length>0:group==="unverified"?["permissive","custom"].includes(r.license_group)&&!Object.keys(r.availability||{}).length:r.license_group===group))&&r.model_name.toLowerCase().includes(q));
    $("summary").textContent=filtered.length+" of "+board.rows.length+" models · "+label(board.arena)+" / "+label(board.category);
    $("rows").replaceChildren();
    $("empty").hidden=filtered.length!==0;
    $("more").hidden=filtered.length<=limit;
    for(const row of filtered.slice(0,limit)) {
        const tr=document.createElement("tr");tr.setAttribute("role","row");
        const cells=[["Rank",row.rank],["Model",row.model_name],["Organization",row.organization],["License",row.license],["Score",row.score.toFixed(2)]];
        for(const [label,value] of cells) {
            const td=document.createElement("td");td.dataset.label=label;td.setAttribute("role","cell");td.textContent=value;tr.append(td);
        }
        const td=document.createElement("td"), input=document.createElement("input");
        td.dataset.label="Compare";td.setAttribute("role","cell");
        input.type="checkbox";input.checked=selected.has(row.model_name);
        input.setAttribute("aria-label","Compare "+row.model_name);
        input.addEventListener("change",()=>{
            if(input.checked && selected.size>=4){input.checked=false;return;}
            if(input.checked)selected.add(row.model_name);else selected.delete(row.model_name);
            compare();
        });const control=document.createElement("label");control.className="compare-control";
        const caption=document.createElement("span");caption.className="mobile-compare-label";caption.textContent="Compare this model";
        control.append(input,caption);td.append(control);tr.append(td);$("rows").append(tr);
    }
    compare();
}
function compare() {
    $("compare").replaceChildren();
    for(const row of board.rows.filter(r=>selected.has(r.model_name))) {
        const div=document.createElement("div");div.className="comparison";
        const name=document.createElement("strong");name.textContent=row.model_name;
        const score=document.createElement("span");score.textContent="Rank "+row.rank+" · "+row.score.toFixed(2);
        div.append(name,score);$("compare").append(div);
    }
}
$("arena").addEventListener("change",loadCategories);
$("category").addEventListener("change",loadBoard);
for(const id of ["org","license","group","search"])$(id).addEventListener(id==="search"?"input":"change",()=>{limit=10;render();});
$("more").addEventListener("click",()=>{limit+=25;render();});
$("theme").addEventListener("click",()=>{
    const current=document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
    document.documentElement.dataset.theme=current==="dark"?"light":"dark";
});
$("csv").addEventListener("click",()=>{
    const fields=["rank","model_name","organization","license","score","published"];
    const safe=v=>{let s=String(v);if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    const csv=[fields.join(","),...filtered.map(r=>fields.map(k=>safe(r[k])).join(","))].join("\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    const a=document.createElement("a");a.href=url;a.download="arena-rankings.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

function element(tag, text, cls) {
    const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;
}
function renderShortlists(){
    const aliases={text:["text_style_control","text"],agent:["agent_capability","agent"],rag:["search_factuality"],document:["document_style_control","document"]};
    const b=aliases[$("shortlist-board").value].map(a=>payload.boards.find(b=>b.arena===a&&b.category==="overall")).find(Boolean);
    const root=$("shortlists");root.replaceChildren();
    const groups=[
        ["Downloadable weights",r=>Object.keys(r.availability||{}).length>0],
        ["Open candidates · not verified",r=>["permissive","custom"].includes(r.license_group)&&!Object.keys(r.availability||{}).length]
    ];
    for(const [title,filter] of groups){
        const col=document.createElement("article");col.append(element("h3",title));
        const rows=b?b.rows.filter(filter).slice(0,10):[];
        if(!rows.length)col.append(element("p","No matching models in the checked data.","muted"));
        for(const r of rows){
            const item=document.createElement("div");item.className="short-row";
            item.append(element("strong",r.model_name),element("small","#"+r.rank+" · "+r.score.toFixed(2)+" · "+r.license),modelLinks(r));col.append(item);
        }
        if(b)col.append(element("small",label(b.arena)+" · "+b.rows[0].published));root.append(col);
    }
}
function renderPrices(){
    const source=payload.prices||{rows:[]};
    $("price-status").textContent=source.retrieved_at?"Prices: "+source.retrieved_at.slice(0,10):"Price catalog unavailable; no estimates generated.";
    const provider=$("price-provider").value, input=Number($("input-tokens").value), output=Number($("output-tokens").value), budget=Number($("budget").value);
    const root=$("price-picks");root.replaceChildren();
    if(![input,output,budget].every(v=>Number.isFinite(v)&&v>=0&&v<=1000000)){root.append(element("p","Enter values from 0 to 1,000,000."));return;}
    let rows=source.rows.filter(r=>(!provider||r.provider===provider)&&(!$("tool-only").checked||r.tools))
        .map(r=>({...r,cost:(r.input*input+r.output*output)/1000}))
        .filter(r=>r.cost<=budget && (!r.context||input+output<=r.context));
    if($("price-sort").value==="quality")rows=rows.filter(r=>r.rank!==null).sort((a,b)=>a.rank-b.rank||a.cost-b.cost);
    else rows.sort((a,b)=>a.cost-b.cost||a.id.localeCompare(b.id));
    if(!rows.length){root.append(element("p","No eligible priced model with the selected filters. Try cost sorting, another provider or a larger budget."));return;}
    for(const r of rows.slice(0,6)){
        const col=document.createElement("article");
        col.append(element("h3",r.id),element("strong","$"+r.cost.toFixed(3)+" / 1,000 calls"),
            element("p","Input $"+r.input.toFixed(3)+" · output $"+r.output.toFixed(3)+" / 1M tokens","muted"),
            element("small",r.rank===null?"No exact Arena match":"Arena text rank #"+r.rank+" · "+r.published));
        if(r.context)col.append(element("small","Context "+Number(r.context).toLocaleString()+" tokens"));
        root.append(col);
    }
}
function setupIntelligence(){
    renderShortlists();
    $("shortlist-board").addEventListener("change",renderShortlists);
    options("price-provider",unique((payload.prices?.rows||[]).map(r=>r.provider)),"",true);
    for(const id of ["price-provider","input-tokens","output-tokens","budget","price-sort","tool-only"])$(id).addEventListener("input",renderPrices);
    renderPrices();
    for(const info of payload.inventory||[]){
        $("inventory").append(element("p",label(info.arena)+" / "+info.category+" · "+info.rows+" rows · "+Object.entries(info.licenses).map(([k,v])=>k+": "+v).join(", ")));
    }
}

(async()=>{
    try{
        const res=await fetch("rankings.json",{cache:"no-cache"});if(!res.ok)throw new Error("Snapshot unavailable");
        payload=await res.json();
        const arenas=unique(payload.boards.map(b=>b.arena));
        if(!arenas.length)throw new Error("Empty snapshot");
        options("arena",arenas,"text_style_control");
        $("freshness").textContent="Refresh date: "+payload.retrieved_at.slice(0,10);
        renderPicks();setupIntelligence();loadCategories();$("dashboard").hidden=false;
    }catch(e){$("freshness").textContent="Unable to load snapshot.";$("error").hidden=false;}
})();
