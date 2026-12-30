package de.lorenz.ernaehrungstagebuch;

import static org.junit.Assert.*;
import org.junit.Test;
import java.io.IOException;
import java.net.URL;

public class ReleaseTest {
    private static final String VALID = "{\"tag_name\":\"v1.1.0\",\"assets\":[{\"size\":123,\"name\":\"Ernaehrungstagebuch.apk\","
        + "\"browser_download_url\":\"https://github.com/Schnielz87/Ern-hrungstagebuch/releases/download/v1.1.0/Ernaehrungstagebuch.apk\"}]}";

    @Test public void stableRelease() throws Exception {
        assertEquals(10100, Release.code(Release.parse(VALID).version));
        assertEquals(10000, Release.code("1.0.0"));
        assertTrue(Release.code("2.0.0") > Release.code("1.99.99"));
        assertThrows(IOException.class, () -> Release.code("v1.1.0"));
        assertThrows(IOException.class, () -> Release.code("0.0.100"));
    }

    @Test public void rejectWrongSourceAndPreview() {
        for (String invalid : new String[]{VALID.replace("https:", "http:"),
                VALID.replace("Schnielz87", "other"), VALID.replace("123", "999999999"),
                VALID.replace("1.1.0","1.1.0-beta"), VALID.replace("123","0"),
                VALID.replace("\"assets\"", "\"prerelease\":true,\"assets\""),
                VALID.replace("\"size\"", "\"digest\":\"bad\",\"size\"")})
            assertThrows(IOException.class, () -> Release.parse(invalid));
    }

    @Test public void redirects() throws Exception {
        assertTrue(Release.trusted(new URL("https://release-assets.githubusercontent.com/file")));
        for (String bad : new String[]{"http://github.com/a","https://user@github.com","https://github.com.example.com",
                "https://github.com:444/foo", "https://example.com/github.com"})
            assertFalse(Release.trusted(new URL(bad)));
    }
}
