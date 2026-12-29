"use strict";
const $ = id => document.getElementById(id);
let payload, board, filtered = [], selected = new Set(), limit=10;
const unique = values => [...new Set(values)].sort();
const acronym={ai:"AI",api:"API",it:"IT",ocr:"OCR",html:"HTML",sql:"SQL",rag:"RAG",gpu:"GPU",llm:"LLM",mteb:"MTEB",bfcl:"BFCL","3d":"3D"};
const names={
    text_style_control:"Text (Style Controlled)",text:"Text (Standard)",text_factuality:"Text Factuality",
    agent:"Agents (Standard)",agent_capability:"Agent Capability",agent_bash_recovery_steps:"Agent Recovery Steps (Bash)",
    agent_bash_reliability:"Agent Reliability (Bash)",agent_praise_complaint:"Agent Feedback",
    agent_steerability:"Agent Steerability",agent_task_outcome:"Agent Task Outcome",
    agent_task_outcome_explicit:"Agent Explicit Task Outcome",agent_tool_efficiency:"Agent Tool Efficiency",
    agent_tool_hallucination:"Agent Tool Hallucination",search:"Search (Standard)",search_style_control:"Search (Style Controlled)",
    search_factuality:"Search Factuality",document:"Documents (Standard)",document_style_control:"Documents (Style Controlled)",
    vision:"Vision (Standard)",vision_style_control:"Vision (Style Controlled)",webdev:"Web Development",
    text_to_image:"Image Generation",image_edit:"Image Editing",text_to_video:"Video Generation",
    image_to_video:"Image-to-Video",video_edit:"Video Editing",
    overall:"All Tasks",exclude_ties:"Excluding Ties",expert:"Expert Tasks",hard_prompts:"Difficult Prompts",
    hard_prompts_english:"Difficult Prompts (English)",longer_query:"Longer Queries",multi_turn:"Multi-turn Conversations",
    non_english:"Non-English",chat:"Chat",code:"Code",work:"Work",math:"Mathematics",
    industry_business_and_management_and_financial_operations:"Business, Management & Finance",
    industry_entertainment_and_sports_and_media:"Entertainment, Sports & Media",
    industry_legal_and_government:"Legal & Government",industry_life_and_physical_and_social_science:"Life, Physical & Social Sciences",
    industry_mathematical:"Mathematical Sciences",industry_medicine_and_healthcare:"Medicine & Healthcare",
    industry_software_and_it_services:"Software & IT Services",industry_writing_and_literature_and_language:"Writing, Literature & Language",
    image_to_webdev:"Image-to-Web Development","webdev-html":"Web Development (HTML)","webdev-react":"Web Development (React)",
    creative_writing_vision:"Visual Creative Writing",agentic:"Agentic",
    multi_image_edit:"Multi-image Editing",multi_image_edit_agentic:"Agentic Multi-image Editing",
    rating:"Rating",index_score:"Index Score",raw_score:"Raw Score"
};
const brands={openai:"OpenAI",google:"Google",anthropic:"Anthropic",deepseek:"DeepSeek",xai:"xAI","x-ai":"xAI",zai:"Z.ai","z-ai":"Z.ai",alibaba:"Alibaba",qwen:"Qwen",moonshot:"Moonshot AI",moonshotai:"Moonshot AI",meta:"Meta","meta-llama":"Meta",xiaomi:"Xiaomi",minimax:"MiniMax",mistral:"Mistral AI",mistralai:"Mistral AI",nvidia:"NVIDIA",ibm:"IBM",ai21:"AI21",baidu:"Baidu",tencent:"Tencent",bytedance:"ByteDance",meituan:"Meituan",allenai:"Allen Institute for AI",huggingface:"Hugging Face",stepfun:"StepFun",microsoft:"Microsoft",amazon:"Amazon",cohere:"Cohere","arcee-ai":"Arcee AI","prime-intellect":"Prime Intellect",unknown:"Unknown"};
function titleCase(value){
    return String(value).replace(/[_-]+/g," ").trim().split(/\s+/).map(word=>acronym[word.toLowerCase()]||word.charAt(0).toUpperCase()+word.slice(1).toLowerCase()).join(" ");
}
const label = value => names[value] || titleCase(value);
const providerLabel = value => brands[String(value).toLowerCase()] || titleCase(value);
function licenseLabel(value){
    const normalized=String(value).trim().toLowerCase().replace(/[ _-]+/g,"");
    if(normalized==="apache2.0"||normalized==="apache20"||normalized==="apache2")return "Apache 2.0";
    if(normalized==="mit")return "MIT";
    if(normalized==="modifiedmit")return "Modified MIT";
    if(normalized==="proprietary")return "Proprietary";
    if(normalized==="unknown")return "Unknown";
    return String(value).trim();
}
const benchmarkGroups=[
    ["Text & Reasoning",["text_style_control","text","text_factuality"]],
    ["Agents & Tools",["agent_capability","agent","agent_task_outcome","agent_task_outcome_explicit","agent_tool_efficiency","agent_tool_hallucination","agent_steerability","agent_bash_reliability","agent_bash_recovery_steps","agent_praise_complaint"]],
    ["Search & Documents",["search_style_control","search","search_factuality","document_style_control","document"]],
    ["Coding",["webdev"]],
    ["Vision & Media",["vision_style_control","vision","text_to_image","image_edit","text_to_video","image_to_video","video_edit"]]
];
const taskGroup = value => value==="overall"?"Summary":value.startsWith("industry_")?"Industries":
    ["chinese","english","french","german","japanese","korean","non_english","polish","russian","spanish"].includes(value)?"Languages":"Capabilities";
function filterLabel(id,value){return id==="org"||id==="price-provider"?providerLabel(value):id==="license"?licenseLabel(value):label(value);}
function filterKey(id,value){return filterLabel(id,value).toLowerCase();}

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
    const el=$(id);el.replaceChildren();
    if(all)el.add(new Option("All",""));
    const seen=new Set();
    const sorted=items.slice().sort((a,b)=>filterLabel(id,a).localeCompare(filterLabel(id,b),"en",{sensitivity:"base",numeric:true}));
    const append=(parent,item)=>{
        // Keep distinct benchmark identifiers; consolidate equivalent display labels only for providers/licenses.
        const key=id==="org"||id==="license"?filterKey(id,item):item;
        if(seen.has(key))return;
        seen.add(key);parent.append(new Option(filterLabel(id,item),item));
    };
    if(id==="arena"){
        for(const [title,keys] of benchmarkGroups){
            const group=document.createElement("optgroup");group.label=title;
            for(const item of keys.filter(k=>items.includes(k)))append(group,item);
            if(group.children.length)el.append(group);
        }
        const other=document.createElement("optgroup");other.label="Other Benchmarks";
        for(const item of sorted.filter(k=>!seen.has(k)))append(other,item);
        if(other.children.length)el.append(other);
    }else if(id==="category"){
        for(const title of ["Summary","Capabilities","Languages","Industries"]){
            const group=document.createElement("optgroup");group.label=title;
            for(const item of sorted.filter(k=>taskGroup(k)===title))append(group,item);
            if(group.children.length)el.append(group);
        }
    }else{
        for(const item of sorted)append(el,item);
    }
    if([...el.options].some(o=>o.value===preferred))el.value=preferred;
}
function position(rank,count) {
    return "#"+rank+" of "+count;
}
function scoreDetails(score,type) {
    const d=document.createElement("details");d.className="score-details";
    d.append(element("summary","Benchmark details"),element("small",label(type)+" "+Number(score).toFixed(2)+" · comparative score, not accuracy"));
    return d;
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
            meta.textContent=providerLabel(pick.model.organization)+" · "+licenseLabel(pick.model.license);
            const rank=document.createElement("p");rank.className="pick-rank";
            rank.textContent=position(pick.model.rank,pick.board_count)+(pick.tied>1?" (tie)":"");
            article.append(meta,rank,scoreDetails(pick.model.score,pick.score_type));if(pick.id.endsWith("_open"))article.append(modelLinks(pick.model));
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
    $("winnerScore").textContent=position(first.rank,board.rows.length);
    $("count").textContent=board.rows.length;
    $("date").textContent=first.published;
    $("scoreType").textContent="Published "+label(board.score_type);
    render();
}
function render() {
    const org=$("org").value, lic=$("license").value, group=$("group").value, q=$("search").value.toLowerCase();
    filtered=board.rows.filter(r=>(!org||filterKey("org",r.organization)===filterKey("org",org))&&(!lic||filterKey("license",r.license)===filterKey("license",lic))&&(!group||(group==="downloadable"?Object.keys(r.availability||{}).length>0:group==="unverified"?["permissive","custom"].includes(r.license_group)&&!Object.keys(r.availability||{}).length:r.license_group===group))&&r.model_name.toLowerCase().includes(q));
    $("summary").textContent=filtered.length+" of "+board.rows.length+" models · "+label(board.arena)+" / "+label(board.category);
    $("rows").replaceChildren();
    $("empty").hidden=filtered.length!==0;
    $("more").hidden=filtered.length<=limit;
    for(const row of filtered.slice(0,limit)) {
        const tr=document.createElement("tr");tr.setAttribute("role","row");
        const cells=[["Rank",row.rank],["Model",row.model_name],["Provider",providerLabel(row.organization)],["License",licenseLabel(row.license)],["Position",position(row.rank,board.rows.length)]];
        for(const [label,value] of cells) {
            const td=document.createElement("td");td.dataset.label=label;td.setAttribute("role","cell");td.textContent=value;if(label==="Position")td.append(scoreDetails(row.score,board.score_type));tr.append(td);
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
        const score=document.createElement("span");score.textContent=position(row.rank,board.rows.length);
        div.append(name,score);$("compare").append(div);
    }
}
$("arena").addEventListener("change",loadCategories);
$("category").addEventListener("change",loadBoard);
$("reset-filters").addEventListener("click",()=>{$("arena").value=[...$("arena").options].some(o=>o.value==="text_style_control")?"text_style_control":$("arena").options[0].value;$("search").value="";loadCategories();});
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
            item.append(element("strong",r.model_name),element("small",position(r.rank,b.rows.length)+" · "+licenseLabel(r.license)),modelLinks(r));col.append(item);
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
    setupTools();
    renderRetrieval();
    $("retrieval-kind").addEventListener("change",renderRetrieval);
    $("retrieval-group").addEventListener("change",renderRetrieval);
}


function renderRetrieval(){
    const data=payload.retrieval||{results:{}};
    const kind=$("retrieval-kind").value, group=$("retrieval-group").value;
    const result=data.results[kind], root=$("retrieval-picks");root.replaceChildren();
    $("retrieval-source").textContent=data.date?data.benchmark+" · Retrieved "+data.date:"";
    const rows=result?.groups?.[group]||[];
    if(!rows.length){root.append(element("p","No comparable results retrieved. Explore the source leaderboard."));return;}
    for(const r of rows){
        const card=document.createElement("article");
        card.append(element("h3",r.name),element("strong",position(r.rank,result.count)),
            element("small",r.open?"Open weights · "+(r.license||"Check license"):"Other access model"),
            element("p",r.tasks+" benchmark tasks · "+r.trained_tasks+" reported training overlaps","muted"));
        if(r.parameters!=null)card.append(element("small",r.parameters+"B parameters"));
        if(r.dimensions!=null)card.append(element("small",r.dimensions+" dimensions"));
        const d=document.createElement("details");d.append(element("summary","Benchmark details"),element("small","Published task-type mean: "+r.score.toFixed(4)));card.append(d);
        if(r.open&&/^[\w.-]+\/[\w.-]+$/.test(r.name)){
            const a=element("a","Model card");a.href="https://huggingface.co/"+r.name;a.target="_blank";a.rel="noopener noreferrer";card.append(a);
        }
        root.append(card);
    }
}
const stacks={
    rag:[["Ingest","Docling / PyMuPDF"],["Retrieve","Embedding + pgvector or Qdrant"],["Rerank","Cross-encoder reranker"],["Answer","LLM with citations"],["Evaluate","Ragas / DeepEval"]],
    agent:[["Route","Deterministic rules first"],["Orchestrate","LangGraph or plain Python"],["Tools","Typed APIs / MCP"],["State","PostgreSQL"],["Evaluate","Tool assertions + DeepEval"]],
    document:[["Extract","PyMuPDF / Docling"],["OCR","Tesseract / PaddleOCR"],["Interpret","Vision model on demand"],["Validate","Schema + page evidence"],["Review","Human approval for uncertainty"]],
    forecast:[["Prepare","Pandas / Spark"],["Select","PyCaret / rolling backtests"],["Predict","Statistical + ML models"],["Schedule","Airflow"],["Track","MLflow"]]
};
function renderStack(){
    const use=$("stack-use").value, mode=$("stack-mode").value;
    const root=$("stack-result");root.replaceChildren();
    const serving=mode==="private"?"vLLM / Ollama where compatible":mode==="api"?"Approved model API":"Private serving + policy-controlled API fallback";
    for(const [i,[name,tool]] of [...stacks[use],["Serve",use==="forecast"?"Batch jobs / FastAPI":serving],["Monitor","Prometheus + Grafana"]].entries()){
        const row=document.createElement("div");row.className="stack-step";row.append(element("span",String(i+1),"step-number"),element("strong",name),element("span",tool));root.append(row);
    }
}
function renderCalculators(){
    const n=id=>Number($(id).value);
    const p=n("param-b"), bits=n("bits"), gpu=n("gpu-count"), mem=n("gpu-memory");
    $("gpu-result").textContent=[p,bits,gpu,mem].every(v=>Number.isFinite(v)&&v>0)&&p<=5000&&gpu<=1024&&mem<=1024&&Number.isInteger(gpu)
        ?(p*bits/8).toFixed(2)+" GB weights · "+(gpu*mem).toFixed(0)+" GB total nominal capacity":"Enter valid positive GPU and model values.";
    const vectors=n("vectors"),dim=n("dimensions"),bytes=n("vector-bytes");
    $("vector-result").textContent=[vectors,dim,bytes].every(v=>Number.isFinite(v)&&v>0)&&vectors<=1e11&&dim<=1e5
        ?(vectors*dim*bytes/1e9).toFixed(2)+" GB raw vector storage":"Enter valid positive storage values.";
}
function setupTools(){
    for(const id of ["stack-use","stack-mode"])$(id).addEventListener("change",renderStack);
    for(const id of ["param-b","bits","gpu-count","gpu-memory","vectors","dimensions","vector-bytes"])$(id).addEventListener("input",renderCalculators);
    renderStack();renderCalculators();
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
    }catch(e){console.error("Dashboard initialization failed",e);$("freshness").textContent="Unable to load snapshot.";$("error").hidden=false;}
})();
