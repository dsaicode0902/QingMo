import {EditorState} from '@codemirror/state'
import {EditorView,keymap,placeholder,drawSelection} from '@codemirror/view'
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands'
import {model,editing,refresh,renderReading,setBase} from './markdown'
import {createElement,PanelLeft,ChevronDown,ChevronRight,ChevronsDownUp,ChevronsUpDown,Save,Heading,Bold,Italic,List,ListChecks,TextQuote,Code,Link,Search,ChevronUp,X,FilePlus2,FolderOpen,FilePenLine,AppWindow,FileText,FileCode,FileDown} from 'lucide'

const $=s=>document.querySelector(s)
const button=act=>$('[data-act="'+act+'"]')
const icons={outline:PanelLeft,file:ChevronDown,save:Save,heading:Heading,bold:Bold,italic:Italic,list:List,task:ListChecks,quote:TextQuote,code:Code,link:Link,find:Search,prev:ChevronUp,next:ChevronDown,dismiss:X,new:FilePlus2,open:FolderOpen,saveAs:FilePenLine,associate:AppWindow}
const host=window.chrome?.webview
Object.assign(icons,{pdf:FileDown,docx:FileText,html:FileCode,recover:FileText})
const reader=$('#reader'),article=$('article'),editor=$('#editor'),nav=$('nav'),search=$('#find input')
let version=0,saved,characters=0,dirty=false,reading=false,locked=false,activeMenu=null,pendingFragment=null
let headings=[],folded=new Set(),current=-1,view,frame,readMatch=-1
let saveTimer,inFlight=null,saveError='',savedLabel=''
const send=(action,data={})=>host?.postMessage({action,version,...data})
const stateFor=doc=>EditorState.create({doc,extensions:[
  history(),model,drawSelection(),EditorView.lineWrapping,placeholder('开始写作，或按 Ctrl + O 打开文档'),
  EditorView.contentAttributes.of({'aria-label':'Markdown 编辑器',spellcheck:'false'}),
  EditorView.focusChangeEffect.of((_,focus)=>editing.of(focus)),
  keymap.of([{key:'Enter',run:continueList},indentWithTab,...defaultKeymap,...historyKeymap]),
  EditorView.updateListener.of(update=>{
    if(update.docChanged){
      update.changes.iterChanges((a,b,c,d,insert)=>{
        characters+=count(insert.toString())-count(update.startState.doc.sliceString(a,b))
      })
      status(update.state.doc)
      scheduleSave()
      const next=update.state.field(model).headings
      if(next.length!==headings.length||next.some((h,i)=>h.label!==headings[i].label||h.level!==headings[i].level)){
        headings=next
        outline()
      }else headings=next
    }
    if(update.selectionSet&&update.view.hasFocus)highlight(update.state.selection.main.head)
  }),
  EditorView.domEventHandlers({scroll:()=>{if(!reading)track()}})
]})

function continueList(v){
  const {doc,selection:{main:r}}=v.state,l=doc.lineAt(r.head)
  if(!r.empty||r.head!==l.to)return false
  const m=/^(\s*)([-+*>]|\d+[.)])\s+(\[[xX ]\]\s+)?/.exec(l.text)
  if(!m)return false
  const node=v.state.field(model).tree.resolveInner(l.from+m[1].length,1)
  if(!['QuoteMark','ListMark'].includes(node.name))return false
  if(l.text===m[0])v.dispatch({changes:{from:l.from,to:l.to},userEvent:'delete'})
  else{
    const prefix=m[1]+m[2].replace(/^\d+/,n=>String(+n+1))+' '+(m[3]?'[ ] ':'')
    v.dispatch(v.state.replaceSelection('\n'+prefix),{scrollIntoView:true,userEvent:'input'})
  }
  return true
}

function count(text){return text.replace(/\s/g,'').length}
function showSaveState(){
  const label=$('#state')
  label.textContent=dirty?(saveError||'未保存'):savedLabel
  label.classList.toggle('warning',!!saveError&&dirty)
  label.title=saveError?'按 Ctrl+S 处理保存，或 Ctrl+Shift+S 另存为副本':''
}
function scheduleSave(){
  clearTimeout(saveTimer)
  if(!host||!dirty||saveError||locked)return
  saveTimer=setTimeout(()=>{
    if(locked||inFlight||!dirty||saveError)return
    if(view.composing){scheduleSave();return}
    // Keep the immutable CodeMirror snapshot. Typing can continue during disk I/O.
    inFlight=view.state.doc
    send('auto',{text:inFlight.toString()})
  },3000)
}
function status(doc,force=false){
  const changed=!doc.eq(saved)
  if(changed!==dirty||force){
    dirty=changed
    if(!dirty)saveError=''
    showSaveState()
    if(!force)send('dirty',{dirty})
  }
  $('#count').textContent=characters.toLocaleString()+' 字符'
}
function showMode(readOnly){
  reading=readOnly
  reader.hidden=!reading
  editor.hidden=reading
  button('edit').setAttribute('aria-pressed',!reading)
  button('read').setAttribute('aria-pressed',reading)
  $('.formats').style.visibility=reading?'hidden':''
}
function toggleMode(){
  closeFind()
  const prev=reading?reader:view.scrollDOM
  const ratio=prev.scrollTop/Math.max(1,prev.scrollHeight-prev.clientHeight)
  showMode(!reading)
  if(reading){
    renderReading(article,view.state.doc.toString())
    reader.focus()
  }else{
    article.replaceChildren()
    view.requestMeasure()
    focusEditor()
  }
  const next=reading?reader:view.scrollDOM
  next.scrollTop=ratio*(next.scrollHeight-next.clientHeight)
  track()
}
function outline(){
  const list=document.createDocumentFragment(),stack=[]
  const top=headings.reduce((min,h)=>Math.min(min,h.level),6)
  $('#empty').hidden=headings.length!==0
  button('collapse').hidden=!headings.length
  button('collapse').replaceChildren(createElement(folded.size?ChevronsUpDown:ChevronsDownUp))
  headings.forEach(({level,label},i)=>{
    while(stack.length&&stack.at(-1).level>=level)stack.pop()
    const nested=level<headings[i+1]?.level
    if(!stack.some(h=>h.closed)){
      const row=document.createElement('div')
      row.className='entry'+(level===top?' top':'')+(i===current?' active':'')
      row.dataset.i=i
      row.style.setProperty('--depth',stack.length)
      const toggle=document.createElement(nested?'button':'span')
      toggle.className='expander'
      if(nested){
        toggle.replaceChildren(createElement(folded.has(i)?ChevronRight:ChevronDown))
        toggle.title=folded.has(i)?'展开':'折叠'
        toggle.onclick=()=>{if(folded.has(i))folded.delete(i);else folded.add(i);outline()}
      }
      const target=document.createElement('button')
      target.className='target';target.textContent=target.title=label
      target.onclick=()=>jump(i)
      row.append(toggle,target)
      list.append(row)
    }
    stack.push({level,closed:folded.has(i)})
  })
  nav.replaceChildren(list)
}
function jump(i){
  if(reading){
    const h=article.querySelectorAll('h1,h2,h3,h4,h5,h6')[i]
    if(h)reader.scrollTop+=h.getBoundingClientRect().top-reader.getBoundingClientRect().top-24
  }else{
    const pos=headings[i].pos
    focusEditor()
    view.dispatch({selection:{anchor:pos},effects:EditorView.scrollIntoView(pos,{y:'start',yMargin:24})})
  }
  select(i)
}
function select(i){
  if(i===current)return
  current=i
  nav.querySelector('.active')?.classList.remove('active')
  const entry=nav.querySelector('[data-i="'+i+'"]')
  entry?.classList.add('active')
  entry?.scrollIntoView({block:'nearest'})
}
function highlight(pos){select(headings.findLastIndex(h=>h.pos<=pos))}
function track(){
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(()=>{
    if(!headings.length)return
    if(reading){
      const y=reader.getBoundingClientRect().top+75
      select([...article.querySelectorAll('h1,h2,h3,h4,h5,h6')].findLastIndex(el=>el.getBoundingClientRect().top<=y))
    }else{
      const rect=view.contentDOM.getBoundingClientRect()
      const pos=view.posAtCoords({x:rect.left+1,y:editor.getBoundingClientRect().top+70},false)
      highlight(pos??0)
    }
  })
}
function openLink(url){
  if(locked||!url)return
  if(url.startsWith('#')){
    let label=url.slice(1)
    try{label=decodeURIComponent(label)}catch{}
    const normalize=value=>value.trim().toLowerCase().replace(/\s+/g,'-')
    const i=headings.findIndex(h=>normalize(h.label)===normalize(label))
    if(i!==-1)jump(i)
  }else if(/^https?:\/\//i.test(url))send('link',{url})
  else if(!/^(?:[a-z][a-z\d+.-]*:|[\\/])/i.test(url)&&/\.(md|markdown|mdown|txt)$/i.test(url.split(/[?#]/)[0])){
    fileAction('relative',url)
  }
}

function format(act){
  if(reading)return
  const {doc,selection:{main:{from,to}}}=view.state
  const wrap={bold:'**',italic:'*',code:'\x60',link:'['}[act]
  if(wrap){
    const end=act==='link'?'](https://)':wrap
    const value=doc.sliceString(from,to)
    const undo=act!=='link'&&from>=wrap.length&&doc.sliceString(from-wrap.length,from)===wrap&&doc.sliceString(to,to+wrap.length)===wrap
    const start=undo?from-wrap.length:from
    const anchor=undo?start:from+wrap.length
    const range=act==='link'&&value?{anchor:to+3,head:to+11}:{anchor,head:anchor+value.length}
    view.dispatch({changes:{from:start,to:undo?to+wrap.length:to,insert:undo?value:wrap+value+end},selection:range,userEvent:'input',scrollIntoView:true})
  }else{
    const prefix={list:'- ',task:'- [ ] ',quote:'> '}[act]??('#'.repeat(+act.slice(1))+(act==='h0'?'':' '))
    const first=doc.lineAt(from).number,last=doc.lineAt(to).number
    const changes=[]
    for(let i=first;i<=last;i++){
      const l=doc.line(i)
      const match=(act.startsWith('h')?/^#{1,6}\s+/:act==='quote'?/^>\s+/:/^[-*+]\s+(?:\[[xX ]\]\s+)?/).exec(l.text)
      changes.push({from:l.from,to:l.from+(match?.[0].length||0),insert:match?.[0]===prefix?'':prefix})
    }
    const set=view.state.changes(changes)
    view.dispatch({changes:set,selection:{anchor:set.mapPos(from,1),head:set.mapPos(to,1)},userEvent:'input',scrollIntoView:true})
  }
  view.focus()
}

function closeFind(){
  $('#find').hidden=true
  $('#match').textContent=''
  if(reading)CSS.highlights.delete('found')
}
function find(back=false,reset=false){
  const q=search.value.toLowerCase()
  if(reading)CSS.highlights.delete('found')
  if(!q){$('#match').textContent='';return}
  let found
  if(reading){
    const walker=document.createTreeWalker(article,NodeFilter.SHOW_TEXT)
    const spans=[]
    for(let node;node=walker.nextNode();){
      const text=node.data.toLowerCase()
      for(let i=text.indexOf(q);i!==-1;i=text.indexOf(q,i+q.length))spans.push({node,i})
    }
    found=spans.length>0
    if(found){
      readMatch=reset?0:(readMatch+(back?-1:1)+spans.length)%spans.length
      const {node,i}=spans[readMatch],range=new Range()
      range.setStart(node,i)
      range.setEnd(node,Math.min(node.length,i+q.length))
      CSS.highlights.set('found',new Highlight(range))
      reader.scrollTop+=range.getBoundingClientRect().top-reader.getBoundingClientRect().top-reader.clientHeight/3
    }
  }else{
    const {doc,selection:{main:r}}=view.state
    const text=doc.toString().toLowerCase()
    let i=back?text.lastIndexOf(q,r.from-1):text.indexOf(q,reset?0:r.to)
    if(i===-1||(back&&r.from===0))i=back?text.lastIndexOf(q):text.indexOf(q)
    found=i!==-1
    if(found)view.dispatch({selection:{anchor:i,head:i+q.length},effects:EditorView.scrollIntoView(i,{y:'center'})})
  }
  $('#match').textContent=found?'':'无结果'
}
function hideMenu(){if(activeMenu)activeMenu.hidden=true;activeMenu=null}
function fileAction(action,url){
  if(!host)return
  locked=true
  $('#workspace').inert=true
  send(action,{text:view.state.doc.toString(),url})
}
function run(act){
  if(locked)return
  const was=activeMenu
  hideMenu()
  switch(act){
    case 'file':case 'heading':{
      const menu=$('#'+act)
      if(was===menu)return
      activeMenu=menu
      menu.hidden=false
      menu.style.left=button(act).getBoundingClientRect().left+'px'
      menu.style.top='44px'
      break
    }
    case 'new':case 'open':case 'recover':case 'save':case 'saveAs':case 'close':
      fileAction(act)
      break
    case 'pdf':case 'html':case 'docx':
      if(host){
        locked=true
        $('#workspace').inert=true
        send('export',{format:act})
      }
      break
    case 'associate':send(act);break
    case 'outline':
      $('aside').hidden=!$('aside').hidden
      button('outline').setAttribute('aria-pressed',!$('aside').hidden)
      break
    case 'collapse':
      folded=folded.size?new Set():new Set(headings.map((_,i)=>i).filter(i=>headings[i].level<headings[i+1]?.level))
      outline();break
    case 'edit':if(reading)toggleMode();else focusEditor();break
    case 'read':if(!reading)toggleMode();else reader.focus();break
    case 'mode':toggleMode();break
    case 'find':$('#find').hidden=false;search.focus();search.select();break
    case 'prev':case 'next':find(act==='prev');break
    case 'dismiss':closeFind();if(reading)reader.focus();else view.focus();break
    default:format(act)
  }
}

function focusEditor(){
  view.focus()
  if(!view.state.field(model).active)view.dispatch({effects:editing.of(true)})
}
async function receive({data:m}){
  if(m.kind==='autoResult'){
    if(m.version!==version||!inFlight)return
    saveError=m.error||''
    if(!saveError){
      saved=inFlight
      savedLabel=m.draft?'草稿已保存 · Ctrl+S 另存':'已自动保存'
    }
    inFlight=null
    status(view.state.doc,true)
    send('dirty',{dirty})
    scheduleSave()
    return
  }
  if(m.kind==='prepareExport'){
    $('#state').textContent='正在导出…'
    try{
      const {prepare}=await import('./export.js')
      const paper=document.createElement('article')
      renderReading(paper,view.state.doc.toString())
      send('output',await prepare(paper,m.format,$('#name').textContent))
    }catch(e){
      send('output',{error:e.message||'无法生成文档'})
    }
    return
  }
  if(m.kind==='done'){
    document.getElementById('paper')?.remove()
    showSaveState()
    if(locked){$('#workspace').inert=false;locked=false;if(reading)reader.focus();else focusEditor()}
    scheduleSave()
    if(pendingFragment){openLink(pendingFragment);pendingFragment=null}
    return
  }
  if(m.kind==='closing'){run('close');return}
  if(m.kind!=='load'&&m.kind!=='saved')return
  clearTimeout(saveTimer)
  inFlight=null
  saveError=''
  savedLabel=m.draft?'草稿已保存 · Ctrl+S 另存':''
  version=m.version
  const pathChanged=$('#name').title!==(m.path||m.name)
  $('#name').textContent=m.name
  $('#name').title=m.path||m.name
  $('#encoding').textContent=m.encoding
  if(m.kind==='load'){
    closeFind()
    setBase(version)
    characters=count(m.text)
    showMode(false)
    article.replaceChildren()
    view.setState(stateFor(m.text))
    view.scrollDOM.scrollTop=0
    headings=view.state.field(model).headings
    folded.clear()
    current=headings[0]?.pos===0?0:-1;outline();nav.scrollTop=0
    if(!locked)focusEditor()
    pendingFragment=m.fragment
  }else if(pathChanged){
    setBase(version)
    view.dispatch({effects:refresh.of(null)})
    if(reading)renderReading(article,view.state.doc.toString())
  }
  saved=view.state.doc
  status(saved,true)
}
for(const el of document.querySelectorAll('[data-act]')){
  const id=el.dataset.act
  if(icons[id])el[id==='file'?'append':'prepend'](createElement(icons[id]))
}
for(let i=0;i<=6;i++){
  const b=document.createElement('button')
  b.dataset.act='h'+i
  b.textContent=i?'标题 '+i:'正文'
  const k=document.createElement('kbd');k.textContent='Ctrl+'+i;b.append(k)
  $('#heading').append(b)
}
// Table and image widgets handle mousedown themselves. Follow links before they switch to source.
editor.addEventListener('mousedown',e=>{
  const link=e.target.closest('[data-url], a[href]')
  if(e.button!==0||!e.ctrlKey||!link)return
  e.preventDefault()
  e.stopPropagation()
  openLink(link.dataset.url||link.getAttribute('href'))
},true)
document.addEventListener('mousedown',e=>{
  if(e.target.closest('header,.menu,#find button'))e.preventDefault()
  else hideMenu()
})
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(b){run(b.dataset.act);return}
  const a=e.target.closest('a')
  if(a){e.preventDefault();if(reader.contains(a))openLink(a.getAttribute('href'))}
})
document.addEventListener('keydown',e=>{
  if(locked){e.preventDefault();e.stopPropagation();return}
  if(e.isComposing)return
  if(e.key==='Escape'){
    if(activeMenu)hideMenu()
    else if(!$('#find').hidden)run('dismiss')
    else if(reading)run('mode')
    return
  }
  if(!e.ctrlKey||e.altKey)return
  const key=e.key.toLowerCase()
  const act=e.shiftKey?{s:'saveAs',l:'outline'}[key]:
    ({n:'new',o:'open',s:'save',f:'find','/':'mode',b:'bold',i:'italic',k:'link',e:'code'}[key]||(/^[0-6]$/.test(key)?'h'+key:null))
  if(act){e.preventDefault();e.stopPropagation();run(act)}
},true)
search.oninput=()=>find(false,true)
search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)find(e.shiftKey)}
reader.addEventListener('scroll',track)
view=new EditorView({parent:editor,state:stateFor('')})
host?.addEventListener('message',receive)
send('ready')
