package de.lorenz.ernaehrungstagebuch;

import static org.junit.Assert.*;
import org.junit.Test;
import java.io.IOException;

public class UpdatePolicyTest {
    @Test public void dueAfterTwentyFourHoursNotAtMidnight() {
        long t=1711929599000L;
        assertEquals(86400000L,UpdatePolicy.delay(t,t));
        assertEquals(86399000L,UpdatePolicy.delay(t,t+1000L));
        assertEquals(1,UpdatePolicy.delay(t,t+86399999L));
        assertEquals(0,UpdatePolicy.delay(t,t+86400000L));
        assertEquals(0,UpdatePolicy.delay(t,t+172800000L));
        assertEquals(0,UpdatePolicy.delay(0,t));
        assertEquals(0,UpdatePolicy.delay(t,t-1));
    }

    @Test public void laterSnoozesOnlyThisVersion() {
        long t=1711929599000L;
        assertFalse(UpdatePolicy.offer("1.4.0","1.4.0",t,t+86399999L));
        assertTrue(UpdatePolicy.offer("1.4.0","1.4.0",t,t+86400000L));
        assertTrue(UpdatePolicy.offer("1.4.1","1.4.0",t,t+1));
    }

    @Test public void compactReleaseIsRevalidated() throws Exception {
        String digest="sha256:"+"a".repeat(64);
        Release release=Release.parse("{\"tag_name\":\"v1.4.0\",\"body\":\"Neu\",\"assets\":[{"+
            "\"size\":120,\"digest\":\""+digest+"\",\"name\":\"Ernaehrungstagebuch.apk\","+
            "\"browser_download_url\":\"https://github.com/"+Release.REPO+
            "/releases/download/v1.4.0/Ernaehrungstagebuch.apk\"}]}");
        Release cached=Release.parse(release.cache());
        assertEquals(release.url,cached.url);
        assertEquals("Neu",cached.notes);
        assertEquals(digest,cached.digest);
        assertThrows(IOException.class,()->Release.parse(release.cache().replace("github.com","example.org")));
    }
}
