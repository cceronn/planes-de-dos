package com.cceronn.planesdedos;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import androidx.browser.trusted.Token;
import androidx.browser.trusted.TokenStore;
import androidx.browser.trusted.TrustedWebActivityService;

// Only the browser selected for this TWA session may post on our behalf.
public final class PushService extends TrustedWebActivityService {
    static TokenStore tokens(Context context) {
        final SharedPreferences prefs=context.getSharedPreferences("trusted", MODE_PRIVATE);
        return new TokenStore() {
            public void store(Token token) {
                prefs.edit().putString("provider", token == null ? null :
                    Base64.encodeToString(token.serialize(), Base64.NO_WRAP)).apply();
            }
            public Token load() {
                String value=prefs.getString("provider", null);
                if (value == null) return null;
                try { return Token.deserialize(Base64.decode(value, Base64.NO_WRAP)); }
                catch (RuntimeException invalid) { return null; }
            }
        };
    }
    @Override public TokenStore getTokenStore() { return tokens(this); }
}
