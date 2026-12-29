package ir.poolomkoo.alerts;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

final class Sender {
    private static final String ALIAS = "poolomkoo-phone";
    static final ExecutorService IO = Executors.newSingleThreadExecutor();
    static SharedPreferences preferences(Context ctx) { return ctx.getSharedPreferences("blu", Context.MODE_PRIVATE); }

    static boolean valid(String url, String key) {
        return url.matches("https://[a-zA-Z0-9.-]+(?::[0-9]+)?/api/blu/alerts") && key.matches("[A-Za-z0-9_-]{43}");
    }
    private static SecretKey key(boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!create || store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    static boolean connect(SharedPreferences prefs, String url, String token) throws Exception {
        if (!valid(url,token) || !send(url, token, new JSONObject().put("test", "ping"))) return false;
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key(true));
        cipher.updateAAD(url.getBytes(StandardCharsets.UTF_8));
        byte[] encrypted = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
        return prefs.edit().clear().putString("url",url).putString("wrapped",Base64.encodeToString(encrypted,Base64.NO_WRAP))
                .putString("iv",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)).commit();
    }
    static void deliver(SharedPreferences prefs, BluAlert event) {
        String address = prefs.getString("url", "");
        boolean ok = false;
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, Base64.decode(prefs.getString("iv",""), Base64.NO_WRAP)));
            cipher.updateAAD(address.getBytes(StandardCharsets.UTF_8));
            String token = new String(cipher.doFinal(Base64.decode(prefs.getString("wrapped",""),Base64.NO_WRAP)), StandardCharsets.UTF_8);
            JSONObject fields = new JSONObject().put("id",event.id).put("direction",event.direction).put("date",event.date)
                    .put("time",event.time).put("amount",event.amount).put("unit",event.unit);
            if (!prefs.getBoolean("enabled",false) || !valid(address,token)) return;
            ok = send(address, token, fields);
        } catch (Exception ignored) { /* Never log notification data or device keys. */ }
        if (address.equals(prefs.getString("url",null))) {
            SharedPreferences.Editor edit = prefs.edit().putLong("last",System.currentTimeMillis()).putBoolean("ok",ok);
            if (!ok) edit.putInt("missed",prefs.getInt("missed",0)+1);
            edit.apply();
        }
    }
    private static boolean send(String address, String token, JSONObject payload) throws Exception {
        HttpsURLConnection conn = (HttpsURLConnection) new URL(address).openConnection();
        try {
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(10000);
            conn.setUseCaches(false);
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type","application/json");
            conn.setRequestProperty("Authorization","Bearer " + token);
            conn.setDoOutput(true);
            byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
            conn.setFixedLengthStreamingMode(bytes.length);
            try (OutputStream body = conn.getOutputStream()) { body.write(bytes); }
            if (conn.getResponseCode()!=200) return false;
            try (java.io.InputStream in = conn.getInputStream()) {
                java.io.ByteArrayOutputStream data = new java.io.ByteArrayOutputStream();
                int b;
                while ((b=in.read())!=-1 && data.size()<512) data.write(b);
                return new JSONObject(data.toString("UTF-8")).optBoolean("ok",false);
            }
        } finally { conn.disconnect(); }
    }
}
