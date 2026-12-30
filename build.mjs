import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

const result=await build({entryPoints:['src/editor.js'],external:['./export.js'],bundle:true,metafile:true,minify:true,legalComments:'none',outfile:'build/app.js',target:'chrome109'})
await build({entryPoints:['src/export.js'],bundle:true,format:'esm',minify:true,outfile:'build/export.js',target:'chrome109'})
const notices=new Set()
for(const f of Object.keys(result.metafile.inputs)){
  const dir=f.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]
  if(!dir)continue
  const file=readdirSync(dir).find(n=>/^licen[sc]e(?:-MIT)?(?:\.md|\.txt)?$/i.test(n))
  if(file)notices.add(dir.slice(13)+'\n'+readFileSync(dir+'/'+file,'utf8'))
  else console.warn('Missing notice',dir)
}
for(const f of ['LICENSE.txt','NOTICE.txt'])notices.add('Microsoft WebView2\n'+readFileSync('build/webview/'+f,'utf8'))
writeFileSync('build/licenses.txt',[...notices].join('\n\n'))
for(const [name,file] of Object.entries({
  'index.html':'src/index.html','style.css':'src/style.css','app.js':'build/app.js','export.js':'build/export.js',
  loader:'build/webview/runtimes/win-x64/native/WebView2Loader.dll',
  ...Object.fromEntries(['Core','WinForms'].map(t=>['Microsoft.Web.WebView2.'+t,'build/webview/lib/net462/Microsoft.Web.WebView2.'+t+'.dll']))
}))writeFileSync('build/'+name+'.gz',gzipSync(readFileSync(file),{level:9}))

