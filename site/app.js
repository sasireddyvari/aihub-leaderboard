"use strict";
const $ = id => document.getElementById(id);
let payload, board, filtered = [], selected = new Set();
const unique = values => [...new Set(values)].sort();
const label = text => text.replaceAll("_", " ");
function options(id, items, preferred, all=false) {
    const el=$(id); el.replaceChildren();
    if (all) el.add(new Option("All", ""));
    for (const item of items) el.add(new Option(label(item), item));
    if (items.includes(preferred)) el.value=preferred;
}
function renderPicks() {
    const root=$("picks");root.replaceChildren();
    for(const pick of payload.recommendations || []) {
        const article=document.createElement("article");article.className="pick";
        const title=document.createElement("h3");title.textContent=pick.title;
        const name=document.createElement("strong");name.className="pick-model";
        name.textContent=pick.model?pick.model.model_name:"No verified pick";
        article.append(title,name);
        if(pick.model){
            const meta=document.createElement("span");meta.className="pick-meta";
            meta.textContent=pick.model.organization+" · "+pick.model.license;
            const rank=document.createElement("p");rank.className="pick-rank";
            rank.textContent="Published rank #"+pick.model.rank+(pick.tied>1?" (tie)":"")+" · "+pick.model.score.toFixed(2)+" "+label(pick.score_type);
            article.append(meta,rank);
        }
        const reason=document.createElement("p");reason.className="pick-reason";reason.textContent=pick.reason;article.append(reason);
        if(pick.model){
            const date=document.createElement("small");date.textContent="Source: "+label(pick.arena)+" / "+pick.category+" · "+pick.model.published;
            const button=document.createElement("button");button.type="button";button.textContent="See rankings";
            button.addEventListener("click",()=>{
                $("arena").value=pick.arena;loadCategories();
                $("category").value=pick.category;loadBoard();
                $("search").value="";render();
                document.querySelector(".explore").scrollIntoView({behavior:"smooth"});
            });article.append(date,button);
        }
        root.append(article);
    }
}
function loadCategories() {
    options("category", unique(payload.boards.filter(b=>b.arena===$("arena").value).map(b=>b.category)), "overall");
    loadBoard();
}
function loadBoard() {
    board=payload.boards.find(b=>b.arena===$("arena").value && b.category===$("category").value);
    selected.clear();
    options("org", unique(board.rows.map(r=>r.organization)), "", true);
    options("license", unique(board.rows.map(r=>r.license)), "", true);
    const first=board.rows[0];
    $("winner").textContent=first.model_name;
    $("winnerScore").textContent="Rank "+first.rank+" · "+first.score.toFixed(2);
    $("count").textContent=board.rows.length;
    $("date").textContent=first.published;
    $("scoreType").textContent="Published "+label(board.score_type);
    render();
}
function render() {
    const org=$("org").value, lic=$("license").value, q=$("search").value.toLowerCase();
    filtered=board.rows.filter(r=>(!org||r.organization===org)&&(!lic||r.license===lic)&&r.model_name.toLowerCase().includes(q));
    $("summary").textContent=filtered.length+" of "+board.rows.length+" models · "+label(board.arena)+" / "+label(board.category);
    $("rows").replaceChildren();
    $("empty").hidden=filtered.length!==0;
    for(const row of filtered) {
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
            if(input.checked && selected.size>=5){input.checked=false;return;}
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
for(const id of ["org","license","search"])$(id).addEventListener(id==="search"?"input":"change",render);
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
(async()=>{
    try{
        const res=await fetch("rankings.json",{cache:"no-cache"});if(!res.ok)throw new Error("Snapshot unavailable");
        payload=await res.json();
        const arenas=unique(payload.boards.map(b=>b.arena));
        if(!arenas.length)throw new Error("Empty snapshot");
        options("arena",arenas,"text_style_control");
        const age=Date.now()-Date.parse(payload.retrieved_at);
        $("freshness").textContent="Retrieved "+payload.retrieved_at+" · Daily refresh · "+arenas.length+" arenas"+(age>86400000?" · Snapshot is over 24 hours old":"");
        renderPicks();loadCategories();$("dashboard").hidden=false;
    }catch(e){$("freshness").textContent="Unable to load snapshot.";$("error").hidden=false;}
})();
