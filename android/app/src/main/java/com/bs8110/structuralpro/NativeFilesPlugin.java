package com.bs8110.structuralpro;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** The two things a WebView cannot do by itself: print, and "save as" through the system picker. */
@CapacitorPlugin(name = "NativeFiles")
public class NativeFilesPlugin extends Plugin {

    @PluginMethod
    public void print(final PluginCall call) {
        final String name = call.getString("name", "BS8110 Pro");
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = getBridge().getWebView().createPrintDocumentAdapter(name);
                PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build();
                manager.print(name, adapter, attributes);
                call.resolve();
            } catch (Exception e) {
                call.reject("Printing is not available", e);
            }
        });
    }

    @PluginMethod
    public void save(PluginCall call) {
        if (cachedExport(call.getString("uri")) == null) {
            call.reject("Unknown export file");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("mime", "application/octet-stream"));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "export"));
        try {
            startActivityForResult(call, intent, "saved");
        } catch (Exception e) {
            call.reject("No file picker is available", e);
        }
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject answer = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            answer.put("saved", false);
            call.resolve(answer);
            return;
        }
        File source = cachedExport(call.getString("uri"));
        Uri target = data.getData();
        try (InputStream in = new FileInputStream(source);
             OutputStream out = getContext().getContentResolver().openOutputStream(target, "wt")) {
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            answer.put("saved", true);
            call.resolve(answer);
        } catch (Exception e) {
            call.reject("Could not write the file", e);
        }
    }

    /** Only files this app put in its own cache/exports folder may be copied out. */
    private File cachedExport(String uri) {
        try {
            File file = new File(Uri.parse(uri).getPath()).getCanonicalFile();
            File root = new File(getContext().getCacheDir(), "exports").getCanonicalFile();
            return file.isFile() && root.equals(file.getParentFile()) ? file : null;
        } catch (Exception e) {
            return null;
        }
    }
}
