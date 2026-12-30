using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Automation;

static class Dialog {
    delegate bool Each(IntPtr h, IntPtr param);
    [DllImport("user32")] static extern bool EnumWindows(Each callback,IntPtr p);
    [DllImport("user32")] static extern int GetWindowThreadProcessId(IntPtr h, out int id);
    [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int n);
    [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
    [DllImport("user32")] static extern IntPtr GetDlgItem(IntPtr h,int id);
    [DllImport("user32")] static extern bool PostMessage(IntPtr h,int msg,IntPtr w,IntPtr l);
    static int ChooseFile(IntPtr handle, string path) {
        // Only interact with the file-name field of this instance's own Open dialog.
        var dialog = AutomationElement.FromHandle(handle);
        var edit = dialog.FindFirst(TreeScope.Descendants, new AndCondition(
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Edit),
            new OrCondition(new PropertyCondition(AutomationElement.AutomationIdProperty,"1148"),
                new PropertyCondition(AutomationElement.AutomationIdProperty,"1001"))));
        if (edit == null) return 2;
        var field = (ValuePattern)edit.GetCurrentPattern(ValuePattern.Pattern);
        field.SetValue(path);
        if (field.Current.Value!=path) return 3;
        var ok = dialog.FindFirst(TreeScope.Descendants,new AndCondition(
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button),
            new PropertyCondition(AutomationElement.AutomationIdProperty,"1")));
        if(ok==null)return 2;
        ((InvokePattern)ok.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
        return 0;
    }
    static int Main(string[] args) {
        int pid=int.Parse(args[0]);
        bool close=args[1]=="close";
        bool check=args[1]=="title";
        bool open=args[1]=="open";
        bool cancel=args[1]=="cancelExport";
        for (int i=0;i<(check?200:60);i++) {
            IntPtr found=IntPtr.Zero;
            EnumWindows((h,unused)=>{
                int owner;
                GetWindowThreadProcessId(h,out owner);
                if(owner!=pid)return true;
                var cls=new StringBuilder(128);
                var title=new StringBuilder(256);
                GetClassName(h,cls,128);
                GetWindowText(h,title,256);
                if(cancel ? cls.ToString()=="#32770" && title.ToString().StartsWith("导出为 ")
                    : open ? cls.ToString()=="#32770"
                    : check ? title.ToString()==args[2]+"  —  轻墨" : close ? (cls.ToString().StartsWith("WindowsForms10.") && title.ToString().EndsWith("轻墨"))
                    : (cls.ToString()=="#32770" && title.ToString()=="轻墨" && GetDlgItem(h,6)!=IntPtr.Zero && GetDlgItem(h,7)!=IntPtr.Zero)) {
                    found=h;
                    return false;
                }
                return true;
            },IntPtr.Zero);
            if(found!=IntPtr.Zero){
                if(check) return 0;
                if(cancel) return PostMessage(found,0x10,IntPtr.Zero,IntPtr.Zero)?0:1;
                if(open){
                    int result=ChooseFile(found,args[2]);
                    if(result==2){Thread.Sleep(80);continue;}
                    return result;
                }
                if(close) return PostMessage(found,0x10,IntPtr.Zero,IntPtr.Zero)?0:1;
                int id=int.Parse(args[1]);
                var button=GetDlgItem(found,id);
                return button!=IntPtr.Zero && PostMessage(button,0xf5,IntPtr.Zero,IntPtr.Zero)?0:1;
            }
            Thread.Sleep(50);
        }
        return 2;
    }
}
