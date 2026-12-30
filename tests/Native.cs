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
                d.Write(testPath,d.Content+"修改\n",d.Codec);
                Check(File.ReadAllBytes(testPath).SequenceEqual(enc.GetPreamble().Concat(enc.GetBytes(text+"修改"+eol))));
                File.AppendAllText(testPath,"new");
                Check(d.ChangedOutside());
            }
        }
        Console.WriteLine("10 encoding/EOL round trips and change detection OK");
    }
}
