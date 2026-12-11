package com.basemon.game;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;
import org.json.JSONObject;
import android.webkit.*;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView view;
    private static final String HOME="file:///android_asset/index.html";
    private AtomicFile save;
    private static final int EXPORT=41, IMPORT=42;
    private String pendingExport;
    private static final String APPEARANCE="appearance";
    private String savedTheme(){String t=getSharedPreferences(APPEARANCE,MODE_PRIVATE).getString("theme","green");return "light".equals(t)||"dark".equals(t)?t:"green";}
    private void applyNativeTheme(String t){
        boolean light="light".equals(t);
        int bg=light?0xfff0e8d7:"dark".equals(t)?0xff101619:0xff082d26;
        if(view!=null)view.setBackgroundColor(bg);
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(light&&android.os.Build.VERSION.SDK_INT<26?0xff20242a:bg);
        int flags=getWindow().getDecorView().getSystemUiVisibility();
        flags&=~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if(android.os.Build.VERSION.SDK_INT>=26)flags&=~android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        if(light){flags|=android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;if(android.os.Build.VERSION.SDK_INT>=26)flags|=android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;}
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        save=new AtomicFile(new File(getFilesDir(),"collection-v1.json"));
        view=new WebView(this);
        applyNativeTheme(savedTheme());
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        view.addJavascriptInterface(new Storage(),"BaseMonStorage");
        view.setWebChromeClient(new WebChromeClient());
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){ return !HOME.equals(r.getUrl().toString()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if(r.getUrl().toString().startsWith("file:///android_asset/"))return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        setContentView(view);view.loadUrl(HOME);
    }
    private class Storage {
        @JavascriptInterface public String loadTheme(){return savedTheme();}
        @JavascriptInterface public void saveTheme(String t){
            if(!"green".equals(t)&&!"dark".equals(t)&&!"light".equals(t))return;
            getSharedPreferences(APPEARANCE,MODE_PRIVATE).edit().putString("theme",t).apply();
            runOnUiThread(()->applyNativeTheme(t));
        }
        @JavascriptInterface public void exportSave(String value){
            if(value==null||value.length()>16000000)return;
            runOnUiThread(()->{
                pendingExport=value;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE,"BaseMon-save.json");
                try{startActivityForResult(i,EXPORT);}catch(Exception e){pendingExport=null;message("Cannot open save picker");}
            });
        }
        @JavascriptInterface public void importSave(){
            runOnUiThread(()->{
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");
                try{startActivityForResult(i,IMPORT);}catch(Exception e){message("Cannot open save picker");}
            });
        }
        @JavascriptInterface public synchronized String load(){
            if(!save.getBaseFile().exists())return "";
            try{return new String(save.readFully(),StandardCharsets.UTF_8);}
            catch(IOException e){return "!READ_ERROR";}
        }
        @JavascriptInterface public synchronized boolean write(String value){
            if(value==null||value.length()>16000000)return false;
            FileOutputStream out=null;
            try{out=save.startWrite();out.write(value.getBytes(StandardCharsets.UTF_8));save.finishWrite(out);return true;}
            catch(IOException e){if(out!=null)save.failWrite(out);return false;}
        }
    }
    private void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=EXPORT&&requestCode!=IMPORT)return;
        if(resultCode!=RESULT_OK||data==null||data.getData()==null){pendingExport=null;return;}
        Uri uri=data.getData();
        try{
            if(requestCode==EXPORT){
                if(pendingExport==null)throw new IOException("Export interrupted");
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException("No output stream");
                    out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                }
                message("BaseMon save exported");
            }else{
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                try(InputStream in=getContentResolver().openInputStream(uri)){
                    if(in==null)throw new IOException("No input stream");
                    byte[] buffer=new byte[8192];int count;
                    while((count=in.read(buffer))!=-1){if(bytes.size()+count>64000000)throw new IOException("Save file too large");bytes.write(buffer,0,count);}
                }
                String raw=new String(bytes.toByteArray(),StandardCharsets.UTF_8);
                if(raw.length()>16000000)throw new IOException("Save file too large");
                if(view!=null)view.evaluateJavascript("window.BaseMonImport("+JSONObject.quote(raw)+");",null);
            }
        }catch(Exception e){message("Save operation failed: "+e.getMessage());}
        finally{pendingExport=null;}
    }
    @Override protected void onDestroy(){if(view!=null){view.destroy();view=null;}super.onDestroy();}
}
