package app.lifeflow.mobile;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * Casca Android do LifeFlow. Sem SERVER_URL, serve o próprio site embutido em assets/www (modo demonstração)
 * num endereço interno; com SERVER_URL, abre o site publicado naquele endereço.
 */
public class MainActivity extends Activity {
  private static final String LOCAL_HOST = "appassets.androidplatform.net";
  private WebView web;
  private String startUrl;
  private String appHost;
  private static final int PICK_FILE = 2;
  private ValueCallback<Uri[]> fileCallback;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    String server = BuildConfig.SERVER_URL;
    startUrl = server.length() == 0 ? "https://" + LOCAL_HOST + "/" : server;
    appHost = Uri.parse(startUrl).getHost();

    web = new WebView(this);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    web.setBackgroundColor(0xFF4B3FD4);
    web.addJavascriptInterface(new Bridge(), "LifeFlowNative");
    web.setWebChromeClient(new WebChromeClient() {
      // Sem isto o <input type="file"> (importar extrato) não abre nada dentro do app.
      @Override
      public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = callback;
        // tipo livre: o Android não conhece a extensão .ofx e esconderia o arquivo
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        try {
          startActivityForResult(Intent.createChooser(pick, "Escolher extrato"), PICK_FILE);
        } catch (RuntimeException e) {
          fileCallback = null;
          return false;
        }
        return true;
      }
    });
    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView view, String url) {
        Uri uri = Uri.parse(url);
        if ("https".equals(uri.getScheme()) && appHost.equals(uri.getHost())) return false;
        // qualquer outro endereço abre fora do app, sem acesso à ponte nativa
        try {
          startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (RuntimeException ignored) {
          // nenhum aplicativo abre esse endereço
        }
        return true;
      }

      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!LOCAL_HOST.equals(uri.getHost())) return null;
        return asset(uri.getPath());
      }
    });
    web.setFitsSystemWindows(true);
    setContentView(web);
    if (state == null || web.restoreState(state) == null) web.loadUrl(startUrl);
  }

  /** Rotas do app (sem extensão) devolvem o index.html, como o servidor do site faz. */
  private WebResourceResponse asset(String path) {
    String name = path == null || path.equals("/") || path.lastIndexOf('.') < path.lastIndexOf('/') ? "/index.html" : path;
    try {
      InputStream in = getAssets().open("www" + name);
      return new WebResourceResponse(mime(name), "utf-8", in);
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
    }
  }

  private static String mime(String name) {
    if (name.endsWith(".html")) return "text/html";
    if (name.endsWith(".js")) return "text/javascript";
    if (name.endsWith(".css")) return "text/css";
    if (name.endsWith(".svg")) return "image/svg+xml";
    if (name.endsWith(".png")) return "image/png";
    if (name.endsWith(".woff2")) return "font/woff2";
    if (name.endsWith(".webmanifest") || name.endsWith(".json")) return "application/json";
    return "application/octet-stream";
  }

  @Override
  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (request != PICK_FILE || fileCallback == null) return;
    Uri file = result == RESULT_OK && data != null ? data.getData() : null;
    fileCallback.onReceiveValue(file == null ? null : new Uri[] {file});
    fileCallback = null;
  }

  @Override
  public void onBackPressed() {
    if (web.canGoBack()) web.goBack();
    else super.onBackPressed();
  }

  @Override
  protected void onSaveInstanceState(Bundle state) {
    super.onSaveInstanceState(state);
    web.saveState(state);
  }

  /** Métodos chamados pelo JavaScript do app (src/mobile/native.ts). */
  private class Bridge {
    @JavascriptInterface
    public void scheduleReminders(final String json) {
      Reminders.save(MainActivity.this, json);
      final int count = Reminders.schedule(MainActivity.this);
      if (count > 0 && Build.VERSION.SDK_INT >= 33) {
        runOnUiThread(new Runnable() {
          @Override
          public void run() {
            String permission = "android.permission.POST_NOTIFICATIONS";
            if (checkSelfPermission(permission) != 0) requestPermissions(new String[] {permission}, 1);
          }
        });
      }
    }

    @JavascriptInterface
    public void shareText(final String fileName, final String text) {
      Intent send = new Intent(Intent.ACTION_SEND);
      send.setType("text/csv");
      send.putExtra(Intent.EXTRA_SUBJECT, fileName);
      send.putExtra(Intent.EXTRA_TEXT, text);
      startActivity(Intent.createChooser(send, fileName));
    }
  }
}
