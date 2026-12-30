using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("轻墨")]
[assembly: AssemblyProduct("轻墨 Markdown")]
[assembly: AssemblyDescription("轻墨 Markdown 编辑器")]
[assembly: AssemblyVersion("1.3.0.0")]

static class Bootstrap {
    internal static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "QingMo");
    internal static byte[] Resource(string name) {
        using (var source = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using (var zip = new GZipStream(source, CompressionMode.Decompress))
        using (var output = new MemoryStream()) {
            zip.CopyTo(output);
            return output.ToArray();
        }
    }

    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        AppDomain.CurrentDomain.AssemblyResolve += (sender, ev) => {
            var name = new AssemblyName(ev.Name).Name;
            if (name == "Microsoft.Web.WebView2.Core" || name == "Microsoft.Web.WebView2.WinForms")
                return Assembly.Load(Resource(name));
            return null;
        };
        try {
            var folder = Path.Combine(Home, "runtime-1.0.3537.50-x64");
            Directory.CreateDirectory(folder);
            var loader = Path.Combine(folder, "WebView2Loader.dll");
            var bytes = Resource("loader");
            using (var mutex = new System.Threading.Mutex(false, @"Local\QingMo.Loader.3537")) {
                try { mutex.WaitOne(); } catch (System.Threading.AbandonedMutexException) {}
                try {
                    if (!File.Exists(loader) || !File.ReadAllBytes(loader).SequenceEqual(bytes))
                        File.WriteAllBytes(loader, bytes);
                } finally { mutex.ReleaseMutex(); }
            }
            Run(folder, args.FirstOrDefault());
        } catch (Exception e) {
            MessageBox.Show(e.Message, "轻墨启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(string folder, string file) {
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
        using (var cache=new BrowserCache())
            Application.Run(new MainWindow(file,cache.DirectoryName));
    }
}

// Share the active runtime. On a rapid restart a browser can still be flushing
// its profile after the last window has exited. Only then try the bounded fallbacks.
sealed class BrowserCache : IDisposable {
    public readonly string DirectoryName;
    readonly System.Threading.EventWaitHandle active;
    public BrowserCache() {
        var root=Bootstrap.Home;
        if(!String.IsNullOrEmpty(Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER"))) {
            DirectoryName=Path.Combine(root,"WebView");
            return;
        }
        const string prefix=@"Local\QingMo.WebView.1_1.";
        const int count=4;
        var preferred=0;
        var oldest=DateTime.MaxValue;
        for(int i=0;i<count;i++) {
            string folder=Path.Combine(root,i==0?"WebView":"WebView-"+i);
            System.Threading.EventWaitHandle shared;
            if (System.Threading.EventWaitHandle.TryOpenExisting(prefix+i,out shared)) {
                active=shared;
                DirectoryName=folder;
                return;
            }
            string marker=Path.Combine(folder,"EBWebView","lockfile");
            DateTime last=File.Exists(marker)?File.GetLastWriteTimeUtc(marker):DateTime.MinValue;
            // An earlier version may still own the primary profile during an upgrade.
            if (last<oldest && (i!=0 || last==DateTime.MinValue)) { preferred=i; oldest=last; }
        }
        DirectoryName=Path.Combine(root,preferred==0?"WebView":"WebView-"+preferred);
        active=new System.Threading.EventWaitHandle(true,System.Threading.EventResetMode.ManualReset,prefix+preferred);
    }
    public void Dispose() { if (active!=null) active.Dispose(); }
}

class ExternalChange : IOException {
    public ExternalChange() : base("文件已被其他程序修改或删除。") {}
}

class Document : IDisposable {
    public string PathName, Content, Eol;
    public static string DraftFolder {
        get { return Environment.GetEnvironmentVariable("QINGMO_DRAFT_FOLDER") ?? Path.Combine(Bootstrap.Home,"Drafts"); }
    }
    public string DraftPath { get; private set; }
    System.Threading.EventWaitHandle draftLease;
    string BackingFile { get { return PathName ?? DraftPath; } }
    public Encoding Codec;
    public byte[] Original;
    public string Name { get { return PathName == null ? "未命名" : Path.GetFileName(PathName); } }
    public Document() {
        Codec = new UTF8Encoding(false, true);
        Content = "";
        Eol = "\r\n";
    }
    public static Document Load(string path) {
        var result = new Document { PathName = Path.GetFullPath(path) };
        if (!new [] { ".md", ".markdown", ".txt", ".mdown" }.Contains(Path.GetExtension(path), StringComparer.OrdinalIgnoreCase))
            throw new IOException("请选择 Markdown 或 TXT 文件。");
        var bytes = File.ReadAllBytes(result.PathName);
        result.Original = bytes;
        int skip = 0;
        foreach (var enc in new Encoding[] { new UTF32Encoding(false,true,true), new UTF32Encoding(true,true,true),
            new UTF8Encoding(true,true), new UnicodeEncoding(false,true,true), new UnicodeEncoding(true,true,true) }) {
            var mark = enc.GetPreamble();
            if (bytes.Take(mark.Length).SequenceEqual(mark)) {
                skip = mark.Length;
                result.Codec = enc;
                break;
            }
        }
        string raw;
        try { raw = result.Codec.GetString(bytes, skip, bytes.Length - skip); }
        catch (DecoderFallbackException) {
            if (skip != 0) throw;
            result.Codec = Encoding.GetEncoding(936, EncoderFallback.ExceptionFallback, DecoderFallback.ExceptionFallback);
            raw = result.Codec.GetString(bytes);
        }
        if (raw.Contains('\0')) throw new IOException("文件包含二进制数据，无法作为文本打开。");
        var br = raw.IndexOfAny(new [] { '\r', '\n' });
        if (br >= 0) result.Eol = raw[br] == '\n' ? "\n" : br+1 < raw.Length && raw[br+1]=='\n' ? "\r\n" : "\r";
        result.Content = raw.Replace("\r\n", "\n").Replace("\r", "\n");
        return result;
    }
    public bool ChangedOutside() {
        var file=BackingFile;
        if (file==null) return false;
        if (!File.Exists(file)) return true;
        using (var input=File.OpenRead(file)) {
            if (input.Length!=Original.Length) return true;
            var buffer=new byte[16384];
            int n,offset=0;
            while ((n=input.Read(buffer,0,buffer.Length))>0)
                for(int i=0;i<n;i++) if (buffer[i]!=Original[offset++]) return true;
            return offset!=Original.Length;
        }
    }
    // A kernel handle releases the claim even if the owning window crashes.
    static System.Threading.EventWaitHandle Claim(string path) {
        bool created;
        var handle=new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.ManualReset,
            @"Local\QingMo.Draft."+Path.GetFileNameWithoutExtension(path).ToLowerInvariant(),out created);
        if(created) return handle;
        handle.Dispose();
        return null;
    }
    public void Dispose() {
        if (draftLease!=null) draftLease.Dispose();
        draftLease=null;
        DraftPath=null;
    }
    public static Document Recover(string path) {
        path=Path.GetFullPath(path);
        if(!String.Equals(Path.GetDirectoryName(path),Path.GetFullPath(DraftFolder),StringComparison.OrdinalIgnoreCase) ||
            !System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(path),@"^草稿-\d{8}-\d{6}-[a-f0-9]{12}\.md$"))
            throw new IOException("请选择轻墨草稿文件。");
        var lease=Claim(path);
        if(lease==null) return null;
        try {
            var draft=Load(path);
            draft.DraftPath=path;
            draft.PathName=null;
            draft.draftLease=lease;
            return draft;
        } catch { lease.Dispose(); throw; }
    }
    public static Document ResumeDraft() {
        if (Directory.Exists(DraftFolder)) {
            foreach(var path in Directory.GetFiles(DraftFolder,"草稿-*.md").OrderByDescending(File.GetLastWriteTimeUtc)){
                try {
                    var result=Recover(path);
                    if (result!=null) return result;
                } catch(IOException) {} catch(UnauthorizedAccessException) {}
            }
        }
        return new Document();
    }
    public void AutoSave(string text) {
        if(text==Content) return;
        if(PathName!=null) { Write(PathName,text,Codec,true); return; }
        if(text.Length==0) {
            if (DraftPath!=null) {
                if (ChangedOutside()) throw new ExternalChange();
                File.Delete(DraftPath);
                Dispose();
            }
            Content="";
            Original=null;
            return;
        }
        if(DraftPath!=null) { Write(DraftPath,text,Codec,true,true); return; }
        Directory.CreateDirectory(DraftFolder);
        var file=Path.Combine(DraftFolder,"草稿-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,12)+".md");
        draftLease=Claim(file);
        if (draftLease==null) throw new IOException("无法创建草稿。");
        try { Write(file,text,Codec,false,true); }
        catch { Dispose(); throw; }
    }
    public string LocalPath(string encodedName) {
        if (PathName == null) throw new IOException("请先保存当前文档，再打开相对路径。");
        var name = Uri.UnescapeDataString(encodedName).Replace('/','\\');
        var dir = Path.GetDirectoryName(PathName);
        if (!Path.IsPathRooted(name) && !name.Contains(':')) {
            var path = Path.GetFullPath(Path.Combine(dir,name));
            if (path.StartsWith(dir.TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase)) return path;
        }
        throw new IOException("仅支持打开文档目录及其子目录内的文件。");
    }
    public void Write(string file, string content, Encoding codec, bool check=false, bool draft=false) {
        var raw=content.Replace("\n", Eol);
        var mark=codec.GetPreamble();
        var bytes=new byte[mark.Length+codec.GetByteCount(raw)];
        mark.CopyTo(bytes,0);
        codec.GetBytes(raw,0,raw.Length,bytes,mark.Length);
        var tmp = Path.Combine(Path.GetDirectoryName(file), ".qingmo-" + Guid.NewGuid().ToString("N") + ".tmp");
        try {
            File.WriteAllBytes(tmp, bytes);
            // Serialize the final comparison and replacement across editor windows.
            using (var gate=new System.Threading.Mutex(false,@"Local\QingMo.Commit")) {
                try {
                    if(!gate.WaitOne(3000)) throw new IOException("其他窗口正在保存，请稍后再试。");
                } catch(System.Threading.AbandonedMutexException) {}
                try {
                    if(check && ChangedOutside()) throw new ExternalChange();
                    if (check || (!draft && File.Exists(file))) File.Replace(tmp,file,null);
                    else File.Move(tmp,file);
                } finally { gate.ReleaseMutex(); }
            }
        } finally { if (File.Exists(tmp)) File.Delete(tmp); }
        if(draft) DraftPath=file;
        else {
            if(DraftPath!=null && !String.Equals(file,DraftPath,StringComparison.OrdinalIgnoreCase)) {
                try { if(!ChangedOutside()) File.Delete(DraftPath); }
                catch(IOException) {} catch(UnauthorizedAccessException) {}
            }
            Dispose();
            PathName=file;
        }
        Content = content;
        Codec = codec;
        Original = bytes;
    }
}

static class Association {
    [DllImport("shell32.dll")]
    static extern void SHChangeNotify(uint id, uint flags, IntPtr item1, IntPtr item2);
    static void SetValue(string key, string name, string value) {
        using (var k = Registry.CurrentUser.CreateSubKey(@"Software\" + key)) k.SetValue(name, value);
    }
    public static void Describe(string path, Action<string,string,string> Set) {
        var exe = "\"" + path + "\"";
        var app = @"Classes\Applications\" + Path.GetFileName(path);
        const string id = "QingMo.Markdown";
        const string caps = @"QingMo\Capabilities";
        Set(@"Classes\" + id, "", "Markdown 文档");
        Set(@"Classes\" + id + @"\DefaultIcon", "", exe + ",0");
        Set(@"Classes\" + id + @"\Application", "ApplicationName", "轻墨");
        Set(app, "FriendlyAppName", "轻墨");
        foreach (var key in new [] { app, @"Classes\" + id })
            Set(key + @"\shell\open\command", "", exe + " \"%1\"");
        Set(caps, "ApplicationName", "轻墨");
        Set(caps, "ApplicationDescription", "阅读和编辑 Markdown 文件");
        Set(caps, "ApplicationIcon", exe + ",0");
        Set(caps + @"\FileAssociations", ".md", id);
        Set(app + @"\SupportedTypes", ".md", "");
        Set(@"Classes\.md\OpenWithProgids", id, "");
        Set("RegisteredApplications", "QingMo", @"Software\" + caps);
    }
    public static void Register() {
        Describe(Application.ExecutablePath, SetValue);
        SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
        Process.Start(new ProcessStartInfo("ms-settings:defaultapps?registeredAppUser=QingMo") { UseShellExecute = true });
    }
}

class MainWindow : Form {
    const string Origin = "https://qingmo.invalid/";
    const string Filter = "Markdown 文档|*.md;*.markdown;*.mdown|文本文件|*.txt";
    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, AllowExternalDrop = false };
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = Int32.MaxValue };
    Document doc = new Document();
    bool ready, closing, waiting, busy;
    string initial;
    string exportPath;
    readonly string browserCache;
    int revision;

    public MainWindow(string path,string cache) {
        browserCache=cache;
        initial = path;
        Text = "轻墨";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96,96);
        ClientSize = new Size(1100, 760);
        MinimumSize = new Size(620, 410);
        Controls.Add(web);
        Shown += Initialize;
        FormClosed += (s,e) => doc.Dispose();
        FormClosing += (s,e) => {
            if (closing || !ready) return;
            e.Cancel = true;
            if (!waiting && !busy && exportPath==null) { waiting = true; Send(new { kind="closing" }); }
        };
    }
    async void Initialize(object sender, EventArgs args) {
        try {
            var options = new CoreWebView2EnvironmentOptions {
                AdditionalBrowserArguments = "--disable-gpu --js-flags=--optimize-for-size"
            };
            var env = await CoreWebView2Environment.CreateAsync(null,browserCache,options);
            await web.EnsureCoreWebView2Async(env);
            var core = web.CoreWebView2;
            Activated += (s,e) => { if (!closing) core.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal; };
            Deactivate += (s,e) => { if (!closing) core.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low; };
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.ContextMenuRequested += (s,e) => {
                var allowed = new [] { "cut", "copy", "paste", "selectAll", "copyImage", "copyLinkAddress" };
                for (int i=e.MenuItems.Count-1;i>=0;i--)
                    if (!allowed.Contains(e.MenuItems[i].Name)) e.MenuItems.RemoveAt(i);
                e.Handled = e.MenuItems.Count == 0;
            };
            core.Settings.IsZoomControlEnabled = false;
            core.NewWindowRequested += (s,e) => e.Handled = true;
            core.NavigationStarting += (s,e) => { if (ready || e.Uri != Origin) e.Cancel = true; };
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (s,e) => {
                string type = "text/plain";
                byte[] data = null;
                var uri = e.Request.Uri;
                if (uri == Origin) { data = Bootstrap.Resource("index.html"); type="text/html; charset=utf-8"; }
                if (uri == Origin+"app.js") { data = Bootstrap.Resource("app.js"); type="text/javascript; charset=utf-8"; }
                if (uri == Origin+"export.js") { data = Bootstrap.Resource("export.js"); type="text/javascript; charset=utf-8"; }
                if (uri == Origin+"style.css") { data = Bootstrap.Resource("style.css"); type="text/css; charset=utf-8"; }
                if (uri.StartsWith(Origin+"img?") && e.ResourceContext == CoreWebView2WebResourceContext.Image)
                    data = ImageBytes(new Uri(uri), out type);
                e.Response = env.CreateWebResourceResponse(data == null ? null : new MemoryStream(data),
                    data == null ? 404 : 200, data == null ? "Not Found" : "OK",
                    "Content-Type: " + type + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
            };
            core.WebMessageReceived += (s,e) => {
                if (e.Source != Origin) return;
                var message = e.WebMessageAsJson;
                BeginInvoke((Action)(() => ReceiveMessage(message)));
            };
            core.Navigate(Origin);
        } catch (Exception e) {
            MessageBox.Show("请检查 Microsoft Edge WebView2 运行时。\n" + e.Message,"轻墨");
            Close();
        }
    }

    byte[] ImageBytes(Uri uri, out string type) {
        type="text/plain";
        try {
            var path = doc.LocalPath(uri.Query.Substring(1));
            var ext = Path.GetExtension(path).ToLowerInvariant().TrimStart('.');
            if (!new [] { "jpg","jpeg","gif","png","webp","bmp","svg","avif" }.Contains(ext)) return null;
            type="image/"+(ext=="jpg"?"jpeg":ext=="svg"?"svg+xml":ext);
            return File.ReadAllBytes(path);
        } catch { return null; }
    }
    void Send(object obj) { web.CoreWebView2.PostWebMessageAsJson(json.Serialize(obj)); }
    void Title(bool dirty) { Text = (dirty ? "* " : "") + doc.Name + "  —  轻墨"; }
    void Display(bool saved, string fragment = null) {
        Title(false);
        Send(new { kind=saved ? "saved":"load", text=saved ? null:doc.Content, name=doc.Name,
            path=doc.PathName, draft=doc.DraftPath!=null, encoding=doc.Codec.WebName.ToUpperInvariant(), version=++revision, fragment=fragment });
    }
    bool Save(string text, bool copy) {
        var file = doc.PathName;
        if (copy || file == null) {
            using (var dlg = new SaveFileDialog { Filter=Filter, DefaultExt="md", FileName=file==null ? "未命名.md":doc.Name, FilterIndex=String.Equals(Path.GetExtension(file),".txt",StringComparison.OrdinalIgnoreCase)?2:1 }) {
                if (dlg.ShowDialog(this) != DialogResult.OK) return false;
                file=dlg.FileName;
            }
        }
        bool same=String.Equals(file,doc.PathName,StringComparison.OrdinalIgnoreCase);
        if (same && doc.Content==text && !doc.ChangedOutside()) { Display(true); return true; }
        var codec=doc.Codec;
        try { codec.GetByteCount(text); }
        catch (EncoderFallbackException) {
            if (MessageBox.Show(this, "原编码无法保存部分字符。改用 UTF-8 保存吗？", "轻墨", MessageBoxButtons.YesNo) != DialogResult.Yes) return false;
            codec=new UTF8Encoding(false,true);
        }
        try { doc.Write(file,text,codec,same); }
        catch (ExternalChange) {
            if (MessageBox.Show(this, "磁盘上的文件已被修改或删除，确定用当前内容覆盖吗？\n选择“否”将保留当前编辑，可按 Ctrl+Shift+S 另存为副本。", "轻墨", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return false;
            doc.Write(file,text,codec);
        }
        Display(true);
        return true;
    }
    bool CanLeave(string text) {
        if (doc.Content == text) return true;
        if(doc.PathName!=null) return Save(text,false);
        try { doc.AutoSave(text); Display(true); return true; }
        catch(IOException) { return Save(text,false); }
        catch(UnauthorizedAccessException) { return Save(text,false); }
    }
    void AutoSave(string text) {
        string error=null;
        try { doc.AutoSave(text); }
        catch(ExternalChange) { error="文件已被外部修改或删除，自动保存已暂停"; }
        catch(EncoderFallbackException) { error="原编码不支持部分字符，请按 Ctrl+S"; }
        catch(Exception) { error="自动保存失败，请按 Ctrl+Shift+S 另存"; }
        Send(new {kind="autoResult",version=revision,draft=doc.DraftPath!=null,error=error});
    }
    string ChooseExport(string format) {
        string label;
        switch (format) {
            case "html": label="HTML 网页"; break;
            case "pdf": label="PDF 文档"; break;
            case "docx": label="Word 文档"; break;
            default: throw new IOException("不支持的导出格式。");
        }
        using (var dlg = new SaveFileDialog {
            Title="导出为 " + label, DefaultExt=format, Filter=label+" (*."+format+")|*."+format,
            InitialDirectory=doc.PathName==null ? "" : Path.GetDirectoryName(doc.PathName),
            FileName=Path.GetFileNameWithoutExtension(doc.Name)+"."+format
        }) {
            if (dlg.ShowDialog(this)!=DialogResult.OK) return null;
            if (!String.Equals(Path.GetExtension(dlg.FileName),"."+format,StringComparison.OrdinalIgnoreCase))
                throw new IOException("请使用 ."+format+" 扩展名。");
            return dlg.FileName;
        }
    }

    static void WriteWord(string path, Dictionary<string,object> data) {
        using (var file=File.Open(path,FileMode.CreateNew,FileAccess.Write))
        using (var zip=new ZipArchive(file,ZipArchiveMode.Create)) {
            foreach (var entry in new [] {"[Content_Types].xml","_rels/.rels","word/document.xml",
                "word/styles.xml","word/numbering.xml","word/_rels/document.xml.rels"}) {
                using (var writer=new StreamWriter(zip.CreateEntry(entry).Open(),new UTF8Encoding(false)))
                    writer.Write((string)data[entry]);
            }
            int i=0;
            foreach (string image in (System.Collections.IEnumerable)data["images"]) {
                var bytes=Convert.FromBase64String(image);
                using (var stream=zip.CreateEntry("word/media/image"+(++i)+".png",CompressionLevel.NoCompression).Open())
                    stream.Write(bytes,0,bytes.Length);
            }
        }
    }

    async Task Export(string file, Dictionary<string,object> data) {
        if (data.ContainsKey("error")) throw new IOException("导出失败，"+data["error"]);
        string ext=Path.GetExtension(file).ToLowerInvariant();
        string tmp=Path.Combine(Path.GetDirectoryName(file),".qingmo-"+Guid.NewGuid().ToString("N")+ext);
        try {
            if (ext==".pdf") {
                var settings=web.CoreWebView2.Environment.CreatePrintSettings();
                settings.PageWidth=210/25.4;
                settings.PageHeight=297/25.4;
                settings.MarginTop=settings.MarginBottom=settings.MarginLeft=settings.MarginRight=18/25.4;
                settings.ShouldPrintBackgrounds=true;
                settings.ShouldPrintHeaderAndFooter=false;
                if (!await web.CoreWebView2.PrintToPdfAsync(tmp,settings))
                    throw new IOException("无法生成 PDF，请检查文件夹权限和 WebView2 运行时。");
            } else if (ext==".html") {
                File.WriteAllText(tmp,(string)data["html"],new UTF8Encoding(false));
            } else if (ext==".docx") {
                await Task.Run(()=>WriteWord(tmp,data));
            } else throw new IOException("不支持的导出格式。");
            if (File.Exists(file)) File.Replace(tmp,file,null);
            else File.Move(tmp,file);
        } finally { if (File.Exists(tmp)) File.Delete(tmp); }
    }

    async void ReceiveMessage(string message) {
        if (busy || closing) return;
        bool ack=exportPath!=null;
        busy = true;
        try {
            var obj = json.Deserialize<Dictionary<string,object>>(message);
            var action = (string)obj["action"];
            if (exportPath!=null && action!="output") { ack=false; return; }
            ack=action=="close" || action=="new" || action=="open" || action=="recover" || action=="relative" || action=="save" || action=="saveAs" || action=="export" || action=="output";
            if (action == "ready") {
                if (ready) return;
                ready = true;
                try { doc = initial!=null ? Document.Load(initial) : Document.ResumeDraft(); }
                finally { Display(false); }
                web.Focus();
                return;
            }
            if (!ready || (int)obj["version"] != revision) return;
            if (action=="export") {
                var format=(string)obj["format"];
                exportPath=ChooseExport(format);
                if (exportPath!=null) {
                    Send(new {kind="prepareExport", format=format});
                    ack=false;
                }
                return;
            }
            if (action=="output") {
                if (exportPath!=null) await Export(exportPath,obj);
                return;
            }
            if (action == "dirty") { Title((bool)obj["dirty"]); return; }
            if (action == "associate") { Association.Register(); return; }
            if (action == "link") {
                Uri uri;
                if (Uri.TryCreate((string)obj["url"],UriKind.Absolute,out uri) && (uri.Scheme=="http" || uri.Scheme=="https"))
                    Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute=true });
                return;
            }
            var text=(string)obj["text"];
            if (action=="auto") AutoSave(text);
            else if (action == "save" || action == "saveAs") Save(text,action=="saveAs");
            else if (action == "open" || action=="recover" || action == "relative" || action == "new" || action == "close") {
                string path=null, fragment=null;
                if (action=="recover") {
                    Directory.CreateDirectory(Document.DraftFolder);
                    using(var dlg=new OpenFileDialog { Title="恢复草稿", Filter="轻墨草稿|草稿-*.md", InitialDirectory=Document.DraftFolder }) {
                        if (dlg.ShowDialog(this)!=DialogResult.OK) return;
                        path=dlg.FileName;
                    }
                } else if (action == "open") {
                    using (var dlg = new OpenFileDialog { Filter=Filter }) {
                        if (dlg.ShowDialog(this) != DialogResult.OK) return;
                        path=dlg.FileName;
                    }
                } else if (action == "relative") {
                    string url=(string)obj["url"];
                    path=doc.LocalPath(url.Split('?','#')[0]);
                    if (url.IndexOf('#')>=0) fragment=url.Substring(url.IndexOf('#'));
                }
                if (!CanLeave(text)) return;
                if (action == "close") { closing=true; Close(); return; }
                var next=path==null ? new Document() : action=="recover" ? Document.Recover(path) : Document.Load(path);
                if(next==null) throw new IOException("该草稿已在轻墨中打开。");
                doc.Dispose();
                doc=next;
                Display(false,fragment);
            }
        } catch (Exception ex) {
            MessageBox.Show(this, ex.Message,"轻墨",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        } finally {
            busy = false;
            if (ack) { waiting = false; exportPath=null; }
            if (ack && ready && !closing && !IsDisposed) Send(new { kind="done" });
        }
    }
}
