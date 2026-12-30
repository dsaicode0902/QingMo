import {StateField,StateEffect} from '@codemirror/state'
import {Decoration,EditorView,WidgetType} from '@codemirror/view'
import {parser,GFM} from '@lezer/markdown'
import {TreeFragment} from '@lezer/common'
import MarkdownIt from 'markdown-it'

const grammar=parser.configure(GFM)
const md=new MarkdownIt({html:false,breaks:true,linkify:true})
md.linkify.set({fuzzyLink:true})
// Otherwise a one-word footnote can be consumed as a link definition
// and silently disappear in the reader.
md.block.ruler.before('reference','footnoteSource',(state,start,end,silent)=>{
  const line=state.src.slice(state.bMarks[start]+state.tShift[start],state.eMarks[start])
  if(!/^\[\^[^\]]+\]:/.test(line))return false
  if(silent)return true
  state.push('paragraph_open','p',1).map=[start,start+1]
  const token=state.push('inline','',0)
  token.content=line
  token.children=[]
  state.push('paragraph_close','p',-1)
  state.line=start+1
  return true
})
export let base=0
export function setBase(value){base=value}
const renderImage=md.renderer.rules.image
md.renderer.rules.image=(tokens,i,...rest)=>{
  const item=tokens[i], src=item.attrGet('src')||''
  if(!/^data:image\/(?:png|gif|jpeg|webp);base64,/i.test(src)){
    if(/^(?:[a-z][a-z0-9+.-]*:|[\\/])/i.test(src))
      return '<span title="仅显示文档目录内的图片">〔'+md.utils.escapeHtml(item.content||'外部图片')+'〕</span>'
    let path=src.split(/[?#]/)[0]
    try{path=decodeURIComponent(path)}catch{}
    item.attrSet('src','/img?'+encodeURIComponent(path)+'#'+base)
  }
  return renderImage(tokens,i,...rest)
}

export function renderReading(target,text){
  target.innerHTML=md.render(text)
  target.querySelectorAll('li').forEach(li=>{
    const first=(li.querySelector(':scope > p')||li).firstChild
    if(first?.nodeType!==3 || !/^\[[ xX]\]\s/.test(first.data))return
    const box=document.createElement('input')
    box.type='checkbox';box.checked=first.data[1]!==' ';box.tabIndex=-1
    first.data=first.data.slice(4);first.before(box)
  })
}

class Marker extends WidgetType{
  constructor(kind,value='',url=''){super();this.kind=kind;this.value=value;this.url=url;this.base=base}
  eq(w){return this.kind===w.kind&&this.value===w.value&&this.base===w.base&&this.url===w.url}
  toDOM(view){
    if(this.kind==='task'){
      const box=document.createElement('input')
      box.type='checkbox';box.checked=this.value!==' ';box.tabIndex=-1
      box.ariaLabel='切换任务状态'
      box.onmousedown=e=>e.preventDefault()
      box.onclick=()=>{
        const pos=view.posAtDOM(box)+1
        view.dispatch({changes:{from:pos,to:pos+1,insert:box.checked?'x':' '},userEvent:'input'})
      }
      return box
    }
    const dom=document.createElement('span')
    dom.className=this.kind
    if(this.url){dom.dataset.url=this.url;dom.title='Ctrl + 单击打开链接'}
    if(this.kind==='bullet')dom.textContent='•'
    if(this.kind==='literal')dom.textContent=this.value
    if(this.kind==='rendered'||this.kind==='image'){
      dom.innerHTML=this.value
      dom.onmousedown=e=>{
        e.preventDefault()
        const pos=view.posAtDOM(dom)
        view.dispatch({selection:{anchor:pos},effects:editing.of(true)})
        view.focus()
      }
    }
    return dom
  }
  ignoreEvent(){return !['bullet','rule','literal'].includes(this.kind)}
}

function parse(doc,previous,changes){
  const edits=[]
  changes?.iterChangedRanges((fromA,toA,fromB,toB)=>edits.push({fromA,toA,fromB,toB}))
  const fragments=previous?TreeFragment.applyChanges(TreeFragment.addTree(previous.tree),edits):[]
  const tree=grammar.parse(doc.toString(),fragments)
  const headings=[],definitions=[]
  tree.iterate({enter(n){
    if(n.name==='LinkReference')definitions.push(doc.sliceString(n.from,n.to))
    if(n.name.includes('Heading')){
      let label=doc.sliceString(n.from,n.to)
      label=n.name.startsWith('ATX')?label.replace(/^#+(?:\s+|$)/,'').replace(/\s+#+\s*$/,''):label.replace(/\n[=-]+\s*$/,'')
      headings.push({pos:n.from,level:Number(n.name.at(-1)),label:label.trim()})
    }
    return n.name==='Document'||n.name==='Blockquote'||n.name.endsWith('List')||n.name==='ListItem'
  }})
  const references=definitions.join('\n\n')
  const env=references===previous?.references?previous.env:{}
  if(references&&!env.references)md.parse(references,env)
  for(const h of headings){
    if(/[*_~\x60\[\\&\n<]/.test(h.label))h.label=md.parseInline(h.label,env)[0].children.map(t=>t.type==='softbreak'?' ':t.content).join('').trim()
    if(!h.label)h.label='无标题'
  }
  return {tree,headings,env,references}
}

// A Markdown edit can affect neighbouring blocks (for instance, an unclosed fence).
// Skip only blocks the parser actually reused, and repaint both caret lines.
function damage(tree,old,tr,here){
  let from=0,to=tr.newDoc.length
  const previous=tr.changes.mapPos(old.current)
  const first=Math.min(here.from,previous),last=Math.max(here.to,tr.newDoc.lineAt(previous).to)
  const before=old.tree.topNode,after=tree.topNode
  let a=before.firstChild,b=after.firstChild
  while(a&&b&&b.to<first&&a.from===b.from&&a.tree&&a.tree===b.tree){
    from=b.to+1
    a=a.nextSibling;b=b.nextSibling
  }
  a=before.lastChild;b=after.lastChild
  while(a&&b&&b.from>last&&before.to-a.to===after.to-b.to&&a.tree&&a.tree===b.tree){
    to=b.from-1
    a=a.prevSibling;b=b.prevSibling
  }
  return {from,to}
}
export const editing=StateEffect.define()
export const refresh=StateEffect.define()
export const model=StateField.define({
  create:state=>build(state,parse(state.doc),false),
  update(old,tr){
    let active=old.active||tr.docChanged&&!!tr.selection,force=false
    for(const effect of tr.effects){
      if(effect.is(editing))active=effect.value
      if(effect.is(refresh))force=true
    }
    if(!tr.docChanged&&!tr.selection&&old.active===active&&!force)return old
    const state=tr.state
    if(!tr.docChanged&&old.active===active&&!force&&state.doc.lineAt(state.selection.main.head).from===old.current)return old
    const parsed=tr.docChanged?parse(state.doc,old,tr.changes):old
    if(force||parsed.references!==old.references||state.doc.lines<100)return build(state,parsed,active)
    const region=damage(parsed.tree,old,tr,state.doc.lineAt(state.selection.main.head))
    return build(state,parsed,active,old.decorations.map(tr.changes),region)
  },
  provide:f=>EditorView.decorations.from(f,m=>m.decorations)
})

function build(state,{tree,headings,env,references},active,existing,region={}){
  const {doc}=state
  const here=doc.lineAt(state.selection.main.head)
  const linkTarget=source=>md.parseInline(source,env)[0].children.find(t=>t.type==='link_open')?.attrGet('href')
  const ranges=[]
  function mark(from,to,cls,attributes){
    if(to>from)ranges.push(Decoration.mark({class:cls,attributes}).range(from,to))
  }
  function line(pos,cls){ranges.push(Decoration.line({class:cls}).range(doc.lineAt(pos).from))}
  function replace(from,to,widget,block=false){
    if(to>from)ranges.push(Decoration.replace({widget,block,inclusive:false}).range(from,to))
  }
  tree.iterate({...region,enter(node){
    const {name,from,to}=node
    const editingHere=active&&here.from<=to&&here.to>=from
    const text=()=>doc.sliceString(from,to)
    if(/^(ATX|Setext)Heading/.test(name))line(from,'title h'+name.slice(-1))
    switch(name){
      case 'QuoteMark':line(from,'quoted')
      case 'HeaderMark':
      case 'EmphasisMark':
      case 'CodeMark':
      case 'StrikethroughMark':
        if(editingHere)mark(from,to,'syntax')
        else replace(from,to+Number((name==='HeaderMark'||name==='QuoteMark')&&doc.sliceString(to,to+1)===' '))
        break
      case 'StrongEmphasis':mark(from,to,'strong');break
      case 'Emphasis':mark(from,to,'em');break
      case 'Strikethrough':mark(from,to,'strike');break
      case 'InlineCode':mark(from,to,'inline-code');break
      case 'Escape':
        if(!editingHere)replace(from,from+1)
        break
      case 'Entity':
        if(!editingHere)replace(from,to,new Marker('literal',md.utils.unescapeAll(text())))
        break
      case 'HardBreak':
        if(!editingHere&&text().startsWith('\\'))replace(from,from+1)
        break
      case 'HorizontalRule':
        if(!editingHere)replace(from,to,new Marker('rule'))
        break
      case 'ListMark':
        if(editingHere)mark(from,to,'syntax')
        else if(/^[-*+]$/.test(text())){
          if(/^\s+\[[ xX]\]\s/.test(doc.sliceString(to,to+8)))replace(from,to+1)
          else replace(from,to,new Marker('bullet'))
        }
        break
      case 'TaskMarker':
        if(!editingHere)replace(from,to,new Marker('task',text()[1]))
        if(text()[1]!==' ')mark(to,doc.lineAt(to).to,'checked')
        break
      case 'LinkReference':
        mark(from,to,'reference')
        return false
      case 'Autolink':
      case 'URL':
      case 'Link':{
        if(name==='URL'&&['Link','Autolink'].includes(node.node.parent?.name))break
        const url=linkTarget(text())
        if(!url)break
        const end=node.node.getChildren('LinkMark')[1]
        if(end&&!editingHere){
          replace(from,from+1)
          replace(end.from,to)
        }
        mark(end?from+1:from,end?end.from:to,'url',{'data-url':url,title:'Ctrl + 单击打开链接'})
        break
      }
      case 'Table':
      case 'Image':
        if(!editingHere){
          const table=name==='Table'
          const html=table?md.render(text(),env):md.renderInline(text(),env)
          const parent=node.node.parent
          const target=parent?.name==='Link'?linkTarget(doc.sliceString(parent.from,parent.to)):''
          replace(from,to,new Marker(table?'rendered':'image',html,target),table)
        }
        return false
      case 'CodeBlock':
      case 'FencedCode':{
        const first=doc.lineAt(from).number,last=doc.lineAt(to).number
        for(let i=first;i<=last;i++){
          const l=doc.line(i)
          line(l.from,'fence'+(i===first?' start':'')+(i===last?' end':''))
          if(name==='FencedCode'&&(i===first||i===last)&&/^\s*(\x60{3,}|~{3,})/.test(l.text))mark(l.from,l.to,'syntax')
        }
        return false
      }
    }
  }})
  const decorations=existing?existing.update({
    filterFrom:region.from,filterTo:region.to,
    filter:(a,b)=>b<region.from||a>region.to,add:ranges,sort:true
  }):Decoration.set(ranges,true)
  return {tree,headings,env,references,active,current:here.from,decorations}
}
