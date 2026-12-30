using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;

class NativeTest {
    static void Check(bool ok) {
        if (!ok) throw new Exception("Validation failed.");
    }
    static void Main(){
        Environment.SetEnvironmentVariable("QINGMO_DRAFT_FOLDER",Path.GetFullPath(@"build\draft-"+Guid.NewGuid().ToString("N")));
        var items=new Dictionary<string,string>();
        string path=Path.GetFullPath(@"build\编辑 器\QingMo.exe");
        Association.Describe(path,(key,name,value)=>items[key+"|"+name]=value);
        string command="\""+path+"\" \"%1\"";
        Check(items[@"Classes\QingMo.Markdown\shell\open\command|"]==command);
        Check(items[@"Classes\Applications\QingMo.exe\shell\open\command|"]==command);
        Check(items[@"QingMo\Capabilities\FileAssociations|.md"]=="QingMo.Markdown");
        Check(items[@"RegisteredApplications|QingMo"]==@"Software\QingMo\Capabilities");
        Check(!items.Keys.Any(k=>k.Contains("UserChoice")));
        Console.WriteLine("Association commands verified without registry changes");
        string testPath=Path.GetFullPath(@"build\encoding.md");
        foreach(var enc in new [] { new UTF8Encoding(false),new UTF8Encoding(true),Encoding.Unicode,Encoding.BigEndianUnicode,Encoding.GetEncoding(936) }) {
            foreach(string eol in new [] {"\n","\r\n"}) {
                string text="# 中文"+eol+"编辑器"+eol;
                File.WriteAllText(testPath,text,enc);
                var d=Document.Load(testPath);
                Check(d.Content=="# 中文\n编辑器\n" && !d.ChangedOutside());
                d.AutoSave(d.Content+"修改\n");
                Check(File.ReadAllBytes(testPath).SequenceEqual(enc.GetPreamble().Concat(enc.GetBytes(text+"修改"+eol))));
                File.AppendAllText(testPath,"new");
                Check(d.ChangedOutside());
                try { d.AutoSave("覆盖"); Check(false); } catch (ExternalChange) {}
                Check(File.ReadAllBytes(testPath).Last()=='w');
                File.Delete(testPath);
                try { d.AutoSave("重建"); Check(false); } catch (ExternalChange) {}
                Check(!File.Exists(testPath));
            }
        }
        Console.WriteLine("10 encoding/EOL round trips and change detection OK");
        var a=new Document();
        a.AutoSave("草稿一");
        var b=Document.ResumeDraft();
        Check(b.Content=="" && b.DraftPath==null);
        b.AutoSave("草稿二");
        Check(a.DraftPath!=b.DraftPath);
        string first=a.DraftPath;
        a.Dispose();
        using(var c=Document.ResumeDraft()) {
            Check(c.DraftPath==first && c.Content=="草稿一" && c.PathName==null);
            c.Write(testPath,c.Content,c.Codec);
            Check(!File.Exists(first) && File.ReadAllText(testPath)=="草稿一");
        }
        b.AutoSave("");
        Check(Directory.GetFiles(Document.DraftFolder).Length==0);
        b.Dispose();
        Console.WriteLine("Separate draft ownership, restore, empty and save cleanup OK");
    }
}
