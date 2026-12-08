package com.basemon.game;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView view;
    private static final String HOME="file:///android_asset/index.html";
    private AtomicFile save;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        save=new AtomicFile(new File(getFilesDir(),"collection-v1.json"));
        view=new WebView(this);
        view.setBackgroundColor(0xff152c33);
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
    @Override protected void onDestroy(){if(view!=null){view.destroy();view=null;}super.onDestroy();}
}
