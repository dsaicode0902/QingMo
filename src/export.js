// Loaded only after a destination is selected. Work on a detached reading view.
const escape=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const slug=s=>s.trim().toLowerCase().replace(/\s+/g,'-')

function anchors(paper){
  const targets=new Map()
  let n=0
  for(const h of paper.querySelectorAll('h1,h2,h3,h4,h5,h6')){
    h.id='qm'+(++n)
    const key=slug(h.textContent)
    if(!targets.has(key))targets.set(key,h.id)
  }
  for(const a of paper.querySelectorAll('a')){
    const href=a.getAttribute('href')||''
    if(href.startsWith('#')){
      let label=href.slice(1)
      try{label=decodeURIComponent(label)}catch{}
      const id=targets.get(slug(label))
      if(id){a.setAttribute('href','#'+id);continue}
    }
    // Never point an exported link back at the editor's virtual origin.
    if(!/^(https?:\/\/|mailto:)/i.test(href))a.replaceWith(...a.childNodes)
  }
}

async function embed(img,format){
  try{await img.decode()}catch{
    img.replaceWith('〔'+(img.alt||'图片无法显示')+'〕')
    return
  }
  if(format==='pdf')return
  // Draw decoded pixels, so local paths and active SVG content cannot leak into files.
  const w=img.naturalWidth,h=img.naturalHeight
  const scale=Math.min(1,2560/Math.max(w,h))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(w*scale))
  canvas.height=Math.max(1,Math.round(h*scale))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  const src=canvas.toDataURL('image/png')
  canvas.width=canvas.height=0
  if(!src.startsWith('data:image/png;base64,'))throw Error('无法嵌入图片')
  img.width=w
  img.height=h
  if(format==='docx')img.dataset.png=src.slice(src.indexOf(',')+1)
  else img.src=src
}

const css=`
body{max-width:790px;padding:4vw 6vw;margin:auto;color:#252c30;font:16px/1.85 "Segoe UI","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
h1,h2,h3,h4,h5,h6{line-height:1.45;margin:1.4em 0 .55em;color:#212927;break-after:avoid}
article>:first-child{margin-top:0}
a,li::marker{color:#177462}a{text-underline-offset:3px}
blockquote{margin:1em 0;background:#f6f9f7;border-left:3px solid #7fb5a2;padding:1px 16px;color:#51665e}
pre,code{font: .92em/1.7 Consolas,monospace;background:#edf3f0;border-radius:5px;padding:2px 4px}
pre{padding:14px 18px;white-space:pre-wrap;tab-size:4}pre code{padding:0;font-size:inherit}
hr{border:0;border-top:1px solid #dce3df;margin:1.75em 0}
img{max-width:100%;height:auto;border-radius:5px}
table{border-collapse:collapse;width:100%;font-size:.94em;text-align:left}
td,th{border:1px solid #dce3df;padding:6px 12px}th{background:#f3f7f5}
li:has(>input){list-style:none}input:disabled{opacity:1}
@media print{body{padding:0}tr,img,pre,blockquote{break-inside:avoid}}
`

export async function prepare(paper,format,name){
  anchors(paper)
  for(const input of paper.querySelectorAll('input')){
    input.defaultChecked=input.checked
    input.disabled=true
  }
  for(const img of paper.querySelectorAll('img'))await embed(img,format)
  if(format==='pdf'){
    paper.id='paper'
    document.body.append(paper)
    await document.fonts.ready
    return {}
  }
  if(format==='docx')return word(paper)
  const title=paper.querySelector('h1')?.textContent||name
  return {html:`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>${escape(title)}</title><style>${css}</style></head>
<body>${paper.outerHTML}</body></html>`}
}

function word(paper){
  const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
  const drawing='http://schemas.openxmlformats.org/drawingml/2006'
  const ns=`xmlns:w="${w}" xmlns:r="${office}" xmlns:wp="${drawing}/wordprocessingDrawing" xmlns:a="${drawing}/main" xmlns:pic="${drawing}/picture"`
  const images=[],rels=[],lists=[]
  const relationship=(id,type,target,external=false)=>
    `<Relationship Id="${id}" Type="${office}/${type}" Target="${escape(target)}"${external?' TargetMode="External"':''}/>`
  const link=(type,target,external=false)=>{
    const id='rId'+(rels.length+1)
    rels.push(relationship(id,type,target,external))
    return id
  }
  link('styles','styles.xml')
  link('numbering','numbering.xml')
  function image(el,maxWidth){
    const n=images.push(el.dataset.png)
    const id=link('image',`media/image${n}.png`)
    const scale=9525*Math.min(1,maxWidth/el.width,860/el.height)
    const size=`cx="${Math.round(el.width*scale)}" cy="${Math.round(el.height*scale)}"`
    return `<w:r><w:drawing><wp:inline>
      <wp:extent ${size}/><wp:docPr id="${n}" name="Image ${n}" descr="${escape(el.alt)}"/>
      <a:graphic><a:graphicData uri="${drawing}/picture"><pic:pic>
        <pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}.png"/><pic:cNvPicPr/></pic:nvPicPr>
        <pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
      </pic:pic></a:graphicData></a:graphic>
    </wp:inline></w:drawing></w:r>`
  }
  const mono='<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:eastAsia="Microsoft YaHei"/><w:sz w:val="20"/>'
  const formats={STRONG:'<w:b/>',EM:'<w:i/>',S:'<w:strike/>',CODE:mono+'<w:shd w:fill="EDF3F0"/>',A:'<w:color w:val="177462"/><w:u w:val="single"/>'}
  function run(text,props){
    if(!text)return ''
    const value=escape(text).replace(/\n/g,'</w:t><w:br/><w:t xml:space="preserve">')
      .replace(/\t/g,'</w:t><w:tab/><w:t xml:space="preserve">')
    return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${value}</w:t></w:r>`
  }
  function inline(el,props='',width=640){
    const tag=el.tagName
    // markdown-it emits a layout newline after <br>. Word already has the break.
    if(!tag)return run(el.previousSibling?.nodeName==='BR'?el.data.replace(/^\n/,''):el.data,props)
    if(tag==='IMG')return image(el,width)
    if(tag==='BR')return '<w:r><w:br/></w:r>'
    if(tag==='INPUT')return run(el.checked?'☑ ':'☐ ',props)
    const content=Array.from(el.childNodes,node=>inline(node,props+(formats[tag]||''),width)).join('')
    if(tag!=='A')return content
    const href=el.getAttribute('href')
    const ref=href.startsWith('#')?`w:anchor="${href.slice(1)}"`:`r:id="${link('hyperlink',href,true)}"`
    return `<w:hyperlink ${ref}>${content}</w:hyperlink>`
  }

  const border='w:val="single" w:sz="5" w:color="CEDCD6"'
  function table(el){
    const cols=el.rows[0].cells.length
    const size=Math.floor(9638/cols)
    const borders=['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} ${border}/>`).join('')
    const rows=Array.from(el.rows,row=>{
      const header=row.cells[0].tagName==='TH'
      const cells=Array.from(row.cells,cell=>{
        const align=cell.style.textAlign||'left'
        const body=inline(cell,header?'<w:b/>':'',Math.max(1,size/15-18))
        return `<w:tc><w:tcPr><w:tcW w:w="${size}" w:type="dxa"/>${header?'<w:shd w:fill="EAF3EF"/>':''}</w:tcPr><w:p><w:pPr><w:spacing w:before="70" w:after="70"/><w:jc w:val="${align}"/></w:pPr>${body}</w:p></w:tc>`
      }).join('')
      return `<w:tr><w:trPr><w:cantSplit/>${header?'<w:tblHeader/>':''}</w:trPr>${cells}</w:tr>`
    }).join('')
    return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${size}"/>`.repeat(cols)}</w:tblGrid>${rows}</w:tbl>`
  }

  function blocks(parent,depth=0,quote=0,list=0){
    let out='',line=''
    function paragraph(content,props=''){
      const indent=depth*360+quote*300
      if(list)props+=`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${list}"/></w:numPr>`
      if(quote)props+='<w:pBdr><w:left w:val="single" w:sz="16" w:space="6" w:color="7FB5A2"/></w:pBdr>'
      if(indent)props+=`<w:ind w:left="${indent}"${list?' w:hanging="320"':''}/>`
      list=0
      out+=`<w:p><w:pPr>${props}</w:pPr>${content}</w:p>`
    }
    function flush(){if(line){paragraph(line);line=''}}
    for(const el of parent.childNodes){
      const tag=el.tagName
      if(!tag&&el.data.trim()==='')continue
      if(!/^(P|H[1-6]|PRE|TABLE|BLOCKQUOTE|OL|UL|HR)$/.test(tag)){
        line+=inline(el)
        continue
      }
      flush()
      if(tag==='P')paragraph(inline(el))
      else if(/^H[1-6]$/.test(tag)){
        const id=el.id.slice(2)
        paragraph(`<w:bookmarkStart w:id="${id}" w:name="${el.id}"/>${inline(el)}<w:bookmarkEnd w:id="${id}"/>`,`<w:pStyle w:val="Heading${tag[1]}"/>`)
      }else if(tag==='PRE'){
        paragraph(run(el.textContent.replace(/\n$/,''),mono),'<w:keepLines/><w:shd w:fill="F4F6F5"/>')
      }else if(tag==='HR')paragraph('',`<w:pBdr><w:bottom ${border}/></w:pBdr>`)
      else if(tag==='TABLE')out+=table(el)
      else if(tag==='BLOCKQUOTE')out+=blocks(el,depth,quote+1)
      else {
        const id=lists.push({ordered:tag==='OL',start:tag==='OL'?el.start:1})
        for(const item of el.children){
          const task=item.querySelector(':scope > input:first-child,:scope > p:first-child > input:first-child')
          out+=blocks(item,depth+1,quote,task?0:id)
        }
      }
    }
    flush()
    return out
  }
  const body=blocks(paper)
  const headings=[34,30,27,24,22,20].map((size,i)=>
    `<w:style w:type="paragraph" w:styleId="Heading${i+1}"><w:name w:val="heading ${i+1}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
    <w:pPr><w:keepNext/><w:spacing w:before="240" w:after="140"/><w:outlineLvl w:val="${i}"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="212927"/><w:sz w:val="${size}"/></w:rPr></w:style>`).join('')
  const abstract=lists.map(({ordered,start},i)=>`<w:abstractNum w:abstractNumId="${i}"><w:lvl w:ilvl="0"><w:start w:val="${start}"/><w:numFmt w:val="${ordered?'decimal':'bullet'}"/><w:lvlText w:val="${ordered?'%1.':'•'}"/><w:lvlJc w:val="left"/></w:lvl></w:abstractNum>`).join('')
  const nums=lists.map((_,i)=>`<w:num w:numId="${i+1}"><w:abstractNumId w:val="${i}"/></w:num>`).join('')
  const relationships=items=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`
  const overrides=['document','styles','numbering'].map(k=>`<Override PartName="/word/${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${k==='document'?'document.main':k}+xml"/>`).join('')
  return {
    '[Content_Types].xml':`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/>${overrides}</Types>`,
    '_rels/.rels':relationships(relationship('rId1','officeDocument','word/document.xml')),
    'word/_rels/document.xml.rels':relationships(rels.join('')),
    'word/styles.xml':`<w:styles ${ns}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>
      <w:pPr><w:spacing w:after="140" w:line="340" w:lineRule="auto"/></w:pPr>
      <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei"/><w:color w:val="252C30"/><w:sz w:val="22"/></w:rPr></w:style>${headings}</w:styles>`,
    'word/numbering.xml':`<w:numbering ${ns}>${abstract}${nums}</w:numbering>`,
    'word/document.xml':`<w:document ${ns}><w:body>${body||'<w:p/>'}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="540" w:footer="540" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    images
  }
}
