import {chromium} from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {testFormats} from './formats.mjs'

const cwd=process.cwd()
const application=path.resolve(process.env.QINGMO_TEST_EXE||'dist/QingMo.exe')
const framework=path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319')
execFileSync(path.join(framework,'csc.exe'),['/nologo','/codepage:65001','/out:build/Dialog.exe',
  ...['UIAutomationClient','UIAutomationTypes','WindowsBase'].map(name=>'/r:'+path.join(framework,'WPF',name+'.dll')),
  path.resolve('tests/Dialog.cs')],{windowsHide:true})
const file=path.resolve('build/中文 测试.md')
const content=fs.readFileSync('tests/sample.md','utf8').replace(/\r?\n/g,'\r\n')+'\r\n![示例](local.png)\r\n'
fs.writeFileSync('build/local.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'))
fs.writeFileSync(file,'\uFEFF'+content)
const profile=fs.mkdtempSync(path.resolve('build/profile-'))
process.env.QINGMO_DRAFT_FOLDER=path.join(profile,'drafts')
const portable=path.resolve('build/单文件 运行')
fs.mkdirSync(portable,{recursive:true})
const copy=path.join(portable,'QingMo.exe')
fs.copyFileSync(application,copy)
for(const args of [[],[file]]){
  const standalone=spawn(copy,args,{cwd:portable,windowsHide:true})
  try{
    execFileSync(path.resolve('build/Dialog.exe'),[String(standalone.pid),'title',args.length?path.basename(file):'未命名'],{windowsHide:true})
    execFileSync(path.resolve('build/Dialog.exe'),[String(standalone.pid),'close'],{windowsHide:true})
    for(let i=0;i<50&&standalone.exitCode===null;i++)await wait(100)
    assert.equal(standalone.exitCode,0)
  }finally{if(standalone.exitCode===null)standalone.kill()}
}
assert.deepEqual(fs.readdirSync(portable),['QingMo.exe'])
console.log('Standalone launch with and without file arguments OK')
const proc=spawn(application,[file],{cwd,windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0'}})
console.log('process',proc.pid)
const errors=[]
const dialog=(...args)=>execFileSync(path.resolve('build/Dialog.exe'),[String(proc.pid),...args],{windowsHide:true,timeout:10000})
let browser,page
try{
  const portfile=path.join(profile,'EBWebView','DevToolsActivePort')
  for(let i=0;i<100&&!fs.existsSync(portfile)&&proc.exitCode===null;i++)await wait(100)
  if(!fs.existsSync(portfile))throw Error('No WebView2 debugging endpoint '+proc.exitCode)
  const port=fs.readFileSync(portfile,'utf8').split('\n')[0].trim()
  browser=await chromium.connectOverCDP('http://127.0.0.1:'+port)
  const context=browser.contexts()[0]
  page=context.pages()[0]||await context.waitForEvent('page',{timeout:5000})
  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text())})
  await page.waitForSelector('#name:not(:empty)')
  console.log('title',await page.locator('#name').innerText())
  assert.equal(await page.locator('#name').innerText(),path.basename(file))
  assert.equal(await page.locator('.entry').count(),6)
  assert.equal(await page.locator('#editor table').count(),1)
  await page.screenshot({path:'build/edit.png'})
  const click=key=>page.locator('[data-act="'+key+'"]:visible').first().click()
  const key=k=>page.keyboard.press(k)
  const editable=async()=>{
    await page.waitForFunction(()=>document.activeElement.matches('.cm-content[contenteditable=true]')&&
      document.querySelector('[data-act=edit]').ariaPressed==='true'&&document.querySelector('#reader').hidden)
    await page.keyboard.insertText('试写')
    await page.waitForSelector('#state:not(:empty)')
    await key('Control+z')
    await page.waitForSelector('#state:empty',{state:'attached'})
  }
  await editable()
  console.log('Startup with an existing file: type immediately and undo OK')
  await click('read')
  await page.screenshot({path:'build/read.png'})
  assert.equal(await page.locator('article h2').count(),3)
  await page.waitForFunction(()=>document.querySelector('article img')?.naturalWidth===1)
  await key('Control+f')
  await page.locator('#find input').fill('补充说明')
  assert.equal(await page.evaluate(()=>CSS.highlights.get('found')?.size),1)
  await key('Escape')
  await page.locator('nav .target').last().click()
  assert.ok(await page.locator('#reader').evaluate(el=>el.scrollTop)>0)
  await click('edit')
  await page.locator('nav .target').first().click()
  await page.locator('#editor input[type=checkbox]').nth(1).click()
  await page.waitForSelector('#state:not(:empty)')
  await key('Control+s')
  await page.waitForSelector('#state:empty',{state:'attached'})
  assert.equal(fs.readFileSync(file,'utf8'),'\uFEFF'+content.replace('- [ ] 核对','- [x] 核对'))
  await page.locator('.cm-content').focus()
  await key('Control+End')
  await key('Enter')
  await page.keyboard.insertText('编辑成功')
  await key('Shift+Home')
  await key('Control+b')
  await key('Control+s')
  await page.waitForSelector('#state:empty',{state:'attached'})
  assert.match(fs.readFileSync(file,'utf8'),/\*\*编辑成功\*\*/)
  await key('Control+f')
  await page.locator('#find input').fill('整理思路')
  await key('Escape')
  await click('collapse')
  assert.equal(await page.locator('.entry').count(),1)
  await click('collapse')
  assert.equal(await page.locator('.entry').count(),6)
  await click('file')
  assert.equal(await buttonText('associate'),'设为 .md 默认应用…')
  async function buttonText(action){return (await page.locator('[data-act="'+action+'"]').innerText()).trim()}
  await key('Escape')
  await page.locator('#editor table th').first().click()
  await page.waitForSelector('#editor table',{state:'hidden'})
  assert.match(await page.locator('.cm-content').innerText(),/\| 操作 \|/)
  await key('Control+Home')
  await page.waitForSelector('#editor table')
  await click('read')
  const open=async src=>{
    await click('file')
    await click('open')
    dialog('open',src)
    await page.waitForFunction(name=>document.querySelector('#name').textContent===name&&!document.querySelector('#workspace').inert,path.basename(src))
  }
  const sampleDir=path.resolve('build/示例验证')
  const example=path.join(sampleDir,'Markdown 格式示例.md')
  fs.mkdirSync(path.join(sampleDir,'示例图片'),{recursive:true})
  for(const relative of ['Markdown 格式示例.md','示例图片/青松岭 晨光.svg'])
    fs.copyFileSync(path.join('dist',relative),path.join(sampleDir,relative))
  await open(example)
  await editable()
  console.log('Menu open from read mode: type immediately and undo OK')
  await testFormats({page,dialog,open,editable,key,click,example})
  await click('read')
  await key('Control+n')
  await page.waitForFunction(()=>document.querySelector('#name').textContent==='未命名'&&!document.querySelector('#workspace').inert)
  await page.screenshot({path:'build/empty.png'})
  await editable()
  await page.keyboard.insertText('# 新标题')
  await key('Enter')
  await page.keyboard.insertText('- 第一项')
  await key('Enter')
  await page.keyboard.insertText('第二项')
  assert.equal(await page.locator('nav .target').innerText(),'新标题')
  assert.match(await page.locator('.cm-content').innerText(),/- 第二项/)
  assert.deepEqual(errors,[])
  dialog('close')
  for(let i=0;i<50&&proc.exitCode===null;i++)await wait(100)
  assert.equal(proc.exitCode,0)
  const drafts=fs.readdirSync(process.env.QINGMO_DRAFT_FOLDER)
  assert.equal(drafts.length,1)
  assert.match(fs.readFileSync(path.join(process.env.QINGMO_DRAFT_FOLDER,drafts[0]),'utf8'),/- 第二项/)
  console.log('OK')
} catch(e) {
  if(page&&!page.isClosed()){
    console.log(page.url(),(await page.locator('body').innerText({timeout:2000})).slice(0,500))
    await page.screenshot({path:'build/fail.png',timeout:3000}).catch(()=>{})
  }
  throw e
}finally{
  if(browser)await browser.close()
  if(proc.exitCode===null)proc.kill()
}

