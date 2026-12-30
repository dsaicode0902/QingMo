import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import http from 'node:http'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'

// Run against the packaged WebView, using real keystrokes. Only scratch files are saved.
export async function testFormats({page,open,editable,key,click,example,headless=false}){
  const rows=[]
  const record=(name,result='通过',notes='编辑及阅读两种模式均已验证')=>{
    rows.push([name,result,notes])
  }
  const goto=async label=>{
    await page.locator('nav .target').getByText(label,{exact:true}).click()
    await delay(120)
  }
  const ctrl=async locator=>locator.click({modifiers:['Control']})
  const requireImage=async(selector,w)=>{
    const dims=await page.locator(selector).first().evaluate(async img=>{
      await img.decode()
      return [img.naturalWidth,img.naturalHeight,img.clientWidth,img.clientHeight]
    })
    console.log(selector,dims)
    assert.ok(dims[0]>0&&dims[1]>0&&dims[2]>0&&dims[3]>0)
    if(w===960)assert.ok(Math.abs(dims[0]/dims[1]-960/294)<0.02)
    else assert.equal(dims[0],w)
  }
  const nameIs=async name=>page.waitForFunction(name=>document.querySelector('#name').textContent===name&&!document.querySelector('#workspace').inert,name)
  const active=async selector=>page.waitForFunction(s=>document.activeElement.matches(s),selector)
  const original=fs.readFileSync(example,'utf8')
  const sampleHeadings=original.split(/\r?\n/).filter(t=>/^#{1,6} /.test(t)&&!t.includes('第一条观测记录')).length
  assert.equal(await page.locator('nav .target').count(),sampleHeadings)
  await requireImage('#editor img[src]',960)
  await page.screenshot({path:'build/编辑-图文.png'})
  await ctrl(page.locator('#editor img[src]').first())
  await page.waitForFunction(()=>document.querySelector('nav .active .target')?.textContent==='气温曲线')
  await requireImage('#editor img[src^="data:"]',680)
  await page.screenshot({path:'build/编辑-图表.png'})
  await goto('照片与链接')
  await ctrl(page.locator('#editor table a').getByText('跳到观测记录表'))
  await page.waitForFunction(()=>document.querySelector('nav .active .target')?.textContent==='观测记录表')
  await goto('任务清单')
  assert.equal(await page.locator('#editor input[type=checkbox]').count(),4)
  await goto('Java 代码块')
  await page.screenshot({path:'build/编辑-代码.png'})
  await click('read')
  assert.equal(await page.locator('article table').count(),3)
  assert.equal(await page.locator('article pre code').count(),9)
  assert.equal(await page.locator('article h1,h2,h3,h4,h5,h6').count(),sampleHeadings)
  await requireImage('article img',960)
  await requireImage('article img[src^="data:"]',680)
  await page.locator('article table a').getByText('跳到温度计').click()
  await page.waitForFunction(()=>document.querySelector('article h6').getBoundingClientRect().top<340)
  await page.locator('article a').getByText('回到开头').click()
  assert.ok(await page.locator('#reader').evaluate(el=>el.scrollTop<60))
  await page.locator('article a img').click()
  assert.ok(await page.locator('#reader').evaluate(el=>el.scrollTop>100))
  assert.equal(fs.readFileSync(example,'utf8'),original)
  record('随附示例文档','通过',sampleHeadings+' 个标题、9 个代码块、3 张表格和 4 个任务框，打开后原文未变')
  record('图片链接、表格内链接、文内锚点','通过','编辑时 Ctrl 单击，阅读时单击。已检查跳转目标和滚动位置')
  console.log('Sample, linked SVG, embedded PNG, anchors and table links OK')

  const dir=path.resolve('build/格式测试')
  const media=path.join(dir,'本地 图片')
  fs.mkdirSync(media,{recursive:true})
  const scratch=path.join(dir,'格式 测试.md')
  fs.writeFileSync(scratch,'# 正文\n')
  const pixels=JSON.parse(fs.readFileSync('tests/pixels.json','utf8'))
  for(const [ext,data] of Object.entries(pixels))fs.writeFileSync(path.join(media,'天气 图.'+ext),Buffer.from(data,'base64'))
  fs.copyFileSync('dist/示例图片/青松岭 晨光.svg',path.join(media,'天气 图.svg'))
  await open(scratch)
  await editable()
  const editor=page.locator('.cm-content')
  const setDoc=async text=>{
    await active('.cm-content')
    await key('Control+a')
    await page.keyboard.insertText(text+'\n\n文档末尾')
    await page.waitForFunction(()=>document.querySelector('.cm-content').textContent.includes('文档末尾'))
  }
  const save=async()=>{
    await key('Control+s')
    await page.waitForFunction(()=>!document.querySelector('#workspace').inert&&!document.querySelector('#state').textContent)
  }
  const roundtrip=[]
  // A check is [name, editor selector, reader selector, optional text or count].
  // Locators are taken in the live editing pane first, then from the read-only view.
  async function group(prefix,text,checks){
    await setDoc(text)
    roundtrip.push(text)
    for(const mode of [0,1]){
      const failed=await page.evaluate(({mode,checks})=>{
        const root=document.querySelector(mode?'article':'.cm-content')
        const failures=[]
        for(const [name,edit,read,expect] of checks){
          const selector=mode?read:edit
          const elements=selector?[...root.querySelectorAll(selector)]:[root]
          if(!elements.length||typeof expect==='string'&&!elements.some(e=>e.textContent.includes(expect))||
            typeof expect==='number'&&elements.length!==expect)
            failures.push({name,selector,expect,count:elements.length,actual:elements[0]?.textContent.slice(0,100)})
        }
        return failures
      },{mode,checks})
      assert.deepEqual(failed,[],prefix+(mode?' reading':' editing'))
      await key('Control+/')
    }
    for(const [name] of checks)record(prefix+' · '+name)
    console.log(prefix,checks.length,'OK')
  }
  await group('标题',Array.from({length:6},(_,i)=>'#'.repeat(i+1)+' 标题'+(i+1)).join('\n\n')+
    '\n\n下划线一级\n===\n\n下划线二级\n---\n\n## **加粗标题** ##',[
    ...Array.from({length:6},(_,i)=>['H'+(i+1),'.h'+(i+1),'h'+(i+1),'标题'+(i+1)]),
    ['Setext 一级','.h1','h1','下划线一级'],['Setext 二级','.h2','h2','下划线二级'],['带格式的标题','.h2 .strong','h2 strong','加粗标题']
  ])
  assert.equal(await page.locator('nav .target').last().innerText(),'加粗标题')
  await group('行内排版','**粗体** __粗体二__ *斜体* _斜体二_ ***粗斜体*** ~~删除~~ `x < y` `` a`b ``\n\n'+
    '\\*转义\\* A &amp; B &#169; 🏕️ 中文\n\n第一行  \n第二行\\\n第三行\n第四行\n\n另一段',[
    ['双星号','.strong','strong','粗体'],['双下划线','.strong','strong','粗体二'],['单星号','.em','em','斜体'],['单下划线','.em','em','斜体二'],
    ['粗斜体','.em .strong,.strong .em','strong em,em strong','粗斜体'],['删除线','.strike','s','删除'],
    ['行内代码','.inline-code','code','x < y'],['包含反引号的代码','.inline-code','code','a`b'],
    ['转义星号','.cm-line','p','*转义*'],['实体符号','.cm-line','p','A & B ©'],['中文和 Emoji','.cm-line','p','🏕️ 中文'],
    ['普通段落','.cm-line','p','另一段'],['软换行、双空格和反斜杠换行','.cm-line','p','第三行']
  ])
  await click('read')
  assert.equal(await page.locator('article br').count(),3)
  await click('edit')
  await group('段落结构','> 第一层\n> > 第二层\n\n---\n\n***\n\n___\n\n- 短线\n  - 二层\n    - 三层\n\n+ 加号\n\n* 星号\n\n1. 一\n2. 二\n\n5) 括号\n\n- [ ] 未选\n- [x] 已选\n- [X] 大写',[
    ['块引用','.quoted','blockquote','第一层'],['嵌套引用','.quoted','blockquote blockquote','第二层'],
    ['三种水平分隔线','.rule','hr',3],['无序列表的三种标记','.bullet','ul:not(:has(input)) > li',5],
    ['三级嵌套列表','.cm-line','ul ul ul li','三层'],['序号列表','.cm-line','ol li','一'],['括号编号与起始序号','.cm-line','ol[start="5"]','括号'],
    ['任务未勾选','input[type=checkbox]:not(:checked)','input[type=checkbox]:not(:checked)',1],['任务已勾选 x 和 X','input:checked','input:checked',2]
  ])
  await group('表格','| 左 | 中 | 右 |\n| :-- | :-: | --: |\n| a\\|b | **粗体** | `42` |\n| [目标](#标题) |  | 7 |\n\n甲 | 乙\n---|---\n1|2',[
    ['有无外侧竖线','table','table',2],['左对齐','th[style*="left"]','th[style*="left"]','左'],
    ['居中','th[style*="center"]','th[style*="center"]','中'],['右对齐','th[style*="right"]','th[style*="right"]','右'],
    ['转义竖线','td','td','a|b'],['单元格内粗体','td strong','td strong','粗体'],['单元格内代码','td code','td code','42'],
    ['单元格内链接','td a','td a','目标'],['空单元格','td:empty','td:empty',1]
  ])
  await group('代码','```java\nint a = 1;\n```\n\n~~~sql\nSELECT 1;\n~~~\n\n    四空格缩进\n\n````markdown\n```js\n# 不是标题\n```\n````\n\n```\n目录树\n```',[
    ['反引号围栏','.fence','code.language-java','int a = 1;'],['波浪线围栏','.fence','code.language-sql','SELECT 1;'],
    ['缩进式','.fence','pre code','四空格缩进'],['嵌套围栏','.fence','code.language-markdown','# 不是标题'],['无语言标记','.fence','pre code','目录树']
  ])
  assert.equal(await page.locator('nav .target').count(),0)
  await group('链接','[内联链接](https://example.org/a?q=2&b=3 "说明")\n\n[引用][key] [完整][] [简写]\n\n<https://example.org/angle> https://example.org/bare www.example.org\n\n[带空格](<说明 文档.md>) [中文锚点](#观测点)\n\n[key]: https://example.org/ref\n[完整]: https://example.org/full\n[简写]: https://example.org/short',[
    ['带说明和参数的链接','[data-url*="q=2&b=3"]','a[href*="q=2&b=3"]','内联链接'],
    ['引用式','[data-url$="/ref"]','a[href$="/ref"]','引用'],['折叠式引用','[data-url$="/full"]','a[href$="/full"]','完整'],
    ['简写式引用','[data-url$="/short"]','a[href$="/short"]','简写'],['尖括号自动链接','[data-url$="/angle"]','a[href$="/angle"]','https://'],
    ['裸网址','[data-url$="/bare"]','a[href$="/bare"]','/bare'],['www 地址','[data-url*="www."]','a[href*="www."]','www.'],
    ['中文和空格','[data-url*="%20"]','a[href*="%20"]','带空格'],['中文锚点','[data-url^="#"]','a[href^="#"]','中文锚点']
  ])
  const urls=[]
  await page.exposeFunction('testLinkTarget',url=>urls.push(url))
  // No public network requests: intercept external dispatch in this automation session only.
  await page.evaluate(()=>{
    const webview=window.chrome.webview
    const send=webview.postMessage.bind(webview)
    webview.postMessage=m=>{
      if(m.action==='link'&&!m.url.startsWith('http://127.0.0.1:'))window.testLinkTarget(m.url)
      else send(m)
    }
  })
  await ctrl(page.locator('[data-url$="/ref"]'))
  await click('read')
  await page.locator('article a[href$="/ref"]').click()
  await click('edit')
  assert.deepEqual(urls,['https://example.org/ref','https://example.org/ref'])
  record('HTTPS 点击','目标正确','验证编辑和阅读两种模式发给宿主的 URL，未访问外部网站')
  const formats=[...Object.keys(pixels),'svg']
  const embedded=['png','jpeg','gif','webp']
  const sources=[
    ...formats.map(ext=>'![本地'+ext+'](<本地 图片/天气 图.'+ext+'>)'),
    ...embedded.map(ext=>'![内嵌'+ext+'](data:image/'+ext+';base64,'+pixels[ext]+')'),
    '![引用式图片][img]','![编码路径](本地%20图片/天气%20图.png "天气")','[img]: <本地 图片/天气 图.png>'
  ].join('\n\n')
  await setDoc(sources)
  roundtrip.push(sources)
  for(const root of ['#editor','article']){
    const sizes=await page.locator(root+' img[src]').evaluateAll(async imgs=>Promise.all(imgs.map(async i=>{
      try{await i.decode()}catch{}
      return [i.alt,i.naturalWidth,i.naturalHeight]
    })))
    assert.deepEqual(sizes,[...formats.map(ext=>['本地'+ext,ext==='svg'?960:6,ext==='svg'?294:4]),
      ...embedded.map(ext=>['内嵌'+ext,6,4]),['引用式图片',6,4],['编码路径',6,4]])
    await key('Control+/')
  }
  for(const ext of formats)record('本地图片 · '+ext.toUpperCase(),'通过','中英文路径含空格，检查两种模式的图片解码及像素尺寸')
  for(const ext of embedded)record('内嵌图片 · '+ext.toUpperCase())
  record('引用式图片和带 %20 的路径')
  console.log('Image decoding and dimensions OK')
  await setDoc('![失效图片](missing.png)\n\n![远端图片](https://example.org/test.png)\n\n![父目录](../local.png)')
  for(const root of ['#editor','article']){
    await page.waitForFunction(root=>Array.from(document.querySelectorAll(root+' img[src]')).every(i=>i.complete),root)
    assert.deepEqual(await page.locator(root+' img[src]').evaluateAll(imgs=>imgs.map(i=>i.naturalWidth)),[0,0])
    assert.ok((await page.locator(root).innerText()).includes('远端图片'))
    await key('Control+/')
  }
  record('图片边界','按设计降级','失效、上级目录图片不加载，远程图片不自动联网')
  const extras=[
    ['HTML 原文','<b>标签</b>'],['公式','$x^2+y^2$'],['脚注','脚注[^1]\n\n[^1]: 说明文字'],
    ['高亮','==高亮文字=='],['下标','H~2~O'],['上标','X^2^'],['表情短码',':smile:'],['目录指令','[TOC]'],['定义列表','术语\n: 说明']
  ]
  await setDoc(extras.map(x=>x[1]).join('\n\n')+'\n\n```mermaid\ngraph LR\nA-->B\n```')
  await click('read')
  assert.equal(await page.locator('article b,article script,article svg,article math,article sup,article sub,article mark,article dl').count(),0)
  const raw=await page.locator('article').innerText()
  assert.ok(raw.includes('[^1]: 说明文字'))
  for(const [name,src] of extras){
    assert.ok(raw.includes(src.split('\n')[0]),name)
    record('扩展 · '+name,'原文显示','未启用专用渲染')
  }
  assert.match(await page.locator('article pre code.language-mermaid').innerText(),/A-->B/)
  record('扩展 · Mermaid','代码显示','未渲染成图')
  await click('edit')
  // Exercise the UI independently from parsing literal Markdown samples.
  for(const [action,label,expected] of [
    ['bold','粗体','**样式**'],['italic','斜体','*样式*'],['code','行内代码','`样式`'],
    ['link','链接','[样式](https://)'],['list','无序列表','- 样式'],
    ['task','任务清单','- [ ] 样式'],['quote','引用','> 样式']
  ]){
    await setDoc('样式')
    await key('Control+Home')
    await key('Shift+End')
    await click(action)
    assert.equal(await page.locator('.cm-line').first().textContent(),expected,label)
    record('工具栏 · '+label,'通过','选中正文并点击工具栏按钮，核对插入的 Markdown')
  }
  await setDoc('测试标题')
  await key('Control+Home')
  for(let i=1;i<=6;i++){
    await click('heading')
    await click('h'+i)
    assert.equal(await page.locator('.cm-line').first().textContent(),'#'.repeat(i)+' 测试标题')
    assert.equal(await page.locator('nav .target').first().textContent(),'测试标题')
  }
  await key('Control+0')
  assert.equal(await page.locator('.cm-line').first().textContent(),'测试标题')
  assert.equal(await page.locator('nav .target').count(),0)
  record('工具栏 · H1 至 H6','通过','逐级切换，检查大纲联动，恢复正文后标题从大纲消失')
  await setDoc(roundtrip.join('\n\n')+'\n\n# 保存检查')
  await save()
  const expected=roundtrip.join('\n\n')+'\n\n# 保存检查\n\n文档末尾'
  assert.equal(fs.readFileSync(scratch,'utf8'),expected)
  await key('Control+n')
  await nameIs('未命名')
  await open(scratch)
  await editable()
  await key('Control+End')
  await page.keyboard.insertText('！')
  await save()
  assert.equal(fs.readFileSync(scratch,'utf8'),expected+'！')
  record('跨格式保存与重开','通过','全部组合在同一文件中，保存、重开、末尾追加后逐字比较')
  const target=path.join(dir,'第二 页.md')
  fs.writeFileSync(target,'# 第二页\n\n'+'内容\n\n'.repeat(25)+'## 目标\n\n'+'文字\n'.repeat(20))
  await setDoc('[跨文档](<第二 页.md#目标>)')
  await save()
  await ctrl(page.locator('[data-url]').first())
  await nameIs('第二 页.md')
  await active('.cm-content')
  await page.waitForFunction(()=>document.querySelector('nav .active .target')?.textContent==='目标')
  record('跨文档链接','通过','相对路径包含中文和空格，打开后定位指定锚点并保持编辑模式')
  if(!headless&&process.env.QINGMO_CHECK_LINK==='1'){
    const server=http.createServer((req,res)=>{res.writeHead(204);res.end()})
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    try{
      const url='http://127.0.0.1:'+server.address().port+'/test?mode=edit'
      await setDoc('[本机链接]('+url+')')
      const event=once(server,'request',{signal:AbortSignal.timeout(12000)})
      await ctrl(page.locator('[data-url]').first())
      const [req]=await event
      assert.equal(req.url,'/test?mode=edit')
      record('系统浏览器打开 HTTP 链接','通过','Ctrl 单击后，测试用本地 HTTP 服务实际收到带参数的 GET 请求')
    }finally{server.close()}
    await save()
  }
  const report=['# 轻墨格式实测','','使用 dist/QingMo.exe，在独立的 WebView2 测试目录中输入并检查正文。编辑模式按住 Ctrl 单击链接，阅读模式直接单击。','','| 项目 | 结果 | 检查内容 |','| --- | --- | --- |',...rows.map(r=>'| '+r.join(' | ')+' |'),'']
  if(headless){
    report[2]='直接读取 EXE 内嵌的前端资源，在无界面的 Edge 中测试。文件和系统链接使用模拟宿主。'
  }
  fs.writeFileSync(path.resolve(headless?'build/前端格式复测.md':'build/Markdown 格式实测.md'),report.join('\n'))
  console.log('Format test results:',rows.length,'rows')
}
